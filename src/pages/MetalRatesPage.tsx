import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { metalRatesApi } from '../api/catalog'
import { AdminOnly } from '../auth/guards'
import { RateBoard } from '../components/RateBoard'
import {
  ConfirmDialog,
  EmptyState,
  EnumOptions,
  ErrorState,
  Field,
  FormActions,
  Modal,
  PageHeader,
  Pagination,
  Section,
  Spinner,
} from '../components/ui'
import type { MetalRate, MetalValueResponse } from '../types/api'
import { METAL_TYPES, PURITIES, PURITY_METAL, label, type MetalType, type Purity } from '../types/enums'
import { dateTime, isFuture, money, toLocalDateTime } from '../utils/format'
import { applyServerErrors } from '../utils/forms'
import { useAction } from '../utils/hooks'

const purityFor = (metal: MetalType | '') => PURITIES.filter((p) => !metal || PURITY_METAL[p] === metal)

/** "Gold · 22K", or just "Silver 925" when the purity label already names the metal. */
function metalAndPurity(r: Pick<MetalRate, 'metalType' | 'purity'>) {
  const metal = label(r.metalType)
  const purity = label(r.purity)
  return purity.toLowerCase().startsWith(metal.toLowerCase()) ? purity : `${metal} · ${purity}`
}

export function MetalRatesPage() {
  const [filters, setFilters] = useState<{ metalType: MetalType | ''; purity: Purity | ''; from: string; to: string }>(
    { metalType: '', purity: '', from: '', to: '' },
  )
  const [page, setPage] = useState(0)
  const [adding, setAdding] = useState(false)
  const [deleting, setDeleting] = useState<MetalRate | null>(null)

  const history = useQuery({
    queryKey: ['metal-rates', 'history', filters, page],
    queryFn: () =>
      metalRatesApi.history({
        metalType: filters.metalType,
        purity: filters.purity,
        from: filters.from ? `${filters.from}T00:00:00` : undefined,
        to: filters.to ? `${filters.to}T23:59:59` : undefined,
        page,
        size: 20,
      }),
  })

  const remove = useAction((id: number) => metalRatesApi.remove(id), {
    success: 'Scheduled rate deleted',
    invalidate: [['metal-rates']],
    onSuccess: () => setDeleting(null),
  })

  const filtered = Boolean(filters.metalType || filters.purity || filters.from || filters.to)

  const setFilter = (patch: Partial<typeof filters>) => {
    setPage(0)
    setFilters((f) => ({ ...f, ...patch }))
  }

  return (
    <>
      <PageHeader
        title="Metal rates"
        description="Order prices use the rate in effect when the order is created. Add a new rate whenever the market moves."
        actions={
          <AdminOnly>
            <button className="btn btn-primary" onClick={() => setAdding(true)}>
              Add rate
            </button>
          </AdminOnly>
        }
      />

      <RateBoard />

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <Section title="Rate history">
          <div className="border-b border-line p-4">
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              <div>
                <label className="label" htmlFor="rh-metal">
                  Metal
                </label>
                <select
                  id="rh-metal"
                  className="input"
                  value={filters.metalType}
                  onChange={(e) => setFilter({ metalType: e.target.value as MetalType | '', purity: '' })}
                >
                  <EnumOptions values={METAL_TYPES} any="All metals" />
                </select>
              </div>
              <div>
                <label className="label" htmlFor="rh-purity">
                  Purity
                </label>
                <select
                  id="rh-purity"
                  className="input"
                  value={filters.purity}
                  onChange={(e) => setFilter({ purity: e.target.value as Purity | '' })}
                >
                  <EnumOptions values={purityFor(filters.metalType)} any="All purities" />
                </select>
              </div>
              <div>
                <label className="label" htmlFor="rh-from">
                  From
                </label>
                <input
                  id="rh-from"
                  type="date"
                  className={`input ${filters.from ? '' : 'text-ink-soft'}`}
                  value={filters.from}
                  max={filters.to || undefined}
                  onChange={(e) => setFilter({ from: e.target.value })}
                />
              </div>
              <div>
                <label className="label" htmlFor="rh-to">
                  To
                </label>
                <input
                  id="rh-to"
                  type="date"
                  className={`input ${filters.to ? '' : 'text-ink-soft'}`}
                  value={filters.to}
                  min={filters.from || undefined}
                  onChange={(e) => setFilter({ to: e.target.value })}
                />
              </div>
            </div>
            {filtered && (
              <div className="mt-2 flex justify-end">
                <button
                  type="button"
                  className="text-sm font-medium text-maroon underline-offset-2 hover:underline"
                  onClick={() => setFilter({ metalType: '', purity: '', from: '', to: '' })}
                >
                  Clear filters
                </button>
              </div>
            )}
          </div>
          {history.isLoading ? (
            <Spinner />
          ) : history.error ? (
            <ErrorState error={history.error} onRetry={history.refetch} />
          ) : history.data && history.data.items.length > 0 ? (
            <>
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Effective from</th>
                      <th>Metal · purity</th>
                      <th className="num">Rate per gram</th>
                      <th>Remarks</th>
                      <th>Set by</th>
                      <th className="relative">
                        <span className="sr-only">Actions</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {history.data.items.map((r) => (
                      <tr key={r.id}>
                        <td className="whitespace-nowrap">
                          {dateTime(r.effectiveFrom)}
                          {isFuture(r.effectiveFrom) && (
                            <span className="ml-2 text-xs text-amber">scheduled</span>
                          )}
                        </td>
                        <td className="whitespace-nowrap">{metalAndPurity(r)}</td>
                        <td className="num whitespace-nowrap font-medium">{money(r.ratePerGram)}</td>
                        <td className="max-w-[14rem] truncate text-ink-soft" title={r.remarks ?? ''}>
                          {r.remarks || '—'}
                        </td>
                        <td className="whitespace-nowrap text-ink-soft" title={r.createdBy ?? undefined}>
                          {r.createdBy ? r.createdBy.split('@')[0] : '—'}
                        </td>
                        <td className="text-right">
                          {isFuture(r.effectiveFrom) && (
                            <AdminOnly>
                              <button className="btn btn-ghost btn-sm text-ruby" onClick={() => setDeleting(r)}>
                                Delete
                              </button>
                            </AdminOnly>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination {...history.data} onChange={setPage} />
            </>
          ) : (
            <EmptyState title="No rates match these filters">Clear a filter or add the first rate.</EmptyState>
          )}
        </Section>

        <MetalValueCalculator />
      </div>

      <Modal open={adding} title="Add metal rate" onClose={() => setAdding(false)}>
        <RateForm onDone={() => setAdding(false)} />
      </Modal>

      <ConfirmDialog
        open={!!deleting}
        title="Delete scheduled rate?"
        message={
          deleting && (
            <>
              The {label(deleting.purity)} rate of {money(deleting.ratePerGram)} set to start on{' '}
              {dateTime(deleting.effectiveFrom)} will be removed. Only rates that have not started yet can be
              deleted.
            </>
          )
        }
        confirmLabel="Delete rate"
        danger
        busy={remove.isPending}
        onConfirm={() => deleting && remove.mutate(deleting.id)}
        onClose={() => setDeleting(null)}
      />
    </>
  )
}

const rateSchema = z.object({
  metalType: z.enum(METAL_TYPES),
  purity: z.enum(PURITIES),
  ratePerGram: z.number({ error: 'Enter the rate per gram' }).positive('Rate must be more than zero'),
  effectiveFrom: z.string().optional(),
  remarks: z.string().max(255).optional(),
})
type RateValues = z.infer<typeof rateSchema>

function RateForm({ onDone }: { onDone: () => void }) {
  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    formState: { errors },
  } = useForm<RateValues>({
    resolver: zodResolver(rateSchema),
    defaultValues: { metalType: 'GOLD', purity: 'K22' },
  })
  const metal = useWatch({ control, name: 'metalType' })
  const save = useAction(metalRatesApi.create, {
    success: (r) => `${label(r.purity)} rate set to ${money(r.ratePerGram)}`,
    invalidate: [['metal-rates']],
    onSuccess: onDone,
  })

  const onSubmit = (v: RateValues) =>
    save.mutate(
      {
        metalType: v.metalType,
        purity: v.purity,
        ratePerGram: v.ratePerGram,
        effectiveFrom: toLocalDateTime(v.effectiveFrom),
        remarks: v.remarks || undefined,
      },
      { onError: (err) => applyServerErrors(err, setError) },
    )

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="grid gap-4 sm:grid-cols-2">
      <Field label="Metal" error={errors.metalType?.message}>
        {(id) => (
          <select
            id={id}
            className="input"
            {...register('metalType', {
              onChange: (e) => setValue('purity', purityFor(e.target.value as MetalType)[0]),
            })}
          >
            <EnumOptions values={METAL_TYPES} />
          </select>
        )}
      </Field>
      <Field label="Purity" error={errors.purity?.message}>
        {(id) => (
          <select id={id} className="input" {...register('purity')}>
            <EnumOptions values={purityFor(metal)} />
          </select>
        )}
      </Field>
      <Field label="Rate per gram (₹)" error={errors.ratePerGram?.message}>
        {(id) => (
          <input
            id={id}
            type="number"
            step="0.01"
            min="0"
            className="input"
            aria-invalid={!!errors.ratePerGram}
            {...register('ratePerGram', { valueAsNumber: true })}
          />
        )}
      </Field>
      <Field label="Starts from" hint="Leave empty to start now" error={errors.effectiveFrom?.message}>
        {(id) => <input id={id} type="datetime-local" className="input" {...register('effectiveFrom')} />}
      </Field>
      <Field label="Remarks" className="sm:col-span-2" error={errors.remarks?.message}>
        {(id) => <input id={id} className="input" placeholder="Optional" {...register('remarks')} />}
      </Field>
      <div className="sm:col-span-2">
        <FormActions onCancel={onDone} submitLabel="Save rate" busy={save.isPending} />
      </div>
    </form>
  )
}

function MetalValueCalculator() {
  const [metal, setMetal] = useState<MetalType>('GOLD')
  const [purity, setPurity] = useState<Purity>('K22')
  const [netWeight, setNetWeight] = useState('')
  const [result, setResult] = useState<MetalValueResponse | null>(null)
  const calc = useAction(metalRatesApi.metalValue, { onSuccess: setResult })

  return (
    <Section title="Metal value">
      <form
        className="space-y-3 p-4"
        onSubmit={(e) => {
          e.preventDefault()
          if (Number(netWeight) > 0) calc.mutate({ metalType: metal, purity, netWeight: Number(netWeight) })
        }}
      >
        <p className="text-sm text-ink-soft">What is this much metal worth at today's rate, before making charges?</p>
        <div className="grid grid-cols-2 gap-3">
          <select
            className="input"
            aria-label="Metal"
            value={metal}
            onChange={(e) => {
              const m = e.target.value as MetalType
              setMetal(m)
              setPurity(purityFor(m)[0])
              setResult(null)
            }}
          >
            <EnumOptions values={METAL_TYPES} />
          </select>
          <select
            className="input"
            aria-label="Purity"
            value={purity}
            onChange={(e) => {
              setPurity(e.target.value as Purity)
              setResult(null)
            }}
          >
            <EnumOptions values={purityFor(metal)} />
          </select>
        </div>
        <div>
          <label className="label" htmlFor="mv-weight">
            Net weight (grams)
          </label>
          <input
            id="mv-weight"
            type="number"
            step="0.001"
            min="0"
            className="input"
            value={netWeight}
            onChange={(e) => {
              setNetWeight(e.target.value)
              setResult(null)
            }}
          />
        </div>
        <button className="btn btn-secondary w-full" disabled={!(Number(netWeight) > 0) || calc.isPending}>
          Work out value
        </button>
        {result && (
          <div className="rounded-md bg-gold-wash px-4 py-3">
            <p className="text-sm text-ink-soft">
              {result.netWeight} g × {money(result.ratePerGram)}
            </p>
            <p className="font-display text-2xl text-maroon">{money(result.metalValue)}</p>
          </div>
        )}
      </form>
    </Section>
  )
}
