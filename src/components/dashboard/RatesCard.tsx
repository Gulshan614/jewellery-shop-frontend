import { useQueries } from '@tanstack/react-query'
import { Pencil } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { metalRatesApi } from '../../api/catalog'
import { useAuth } from '../../auth/AuthContext'
import { IS_DEMO } from '../../demo/flag'
import { PURITY_METAL, type Purity } from '../../types/enums'
import { friendlyDateTime, isFuture } from '../../utils/format'
import { useAction, useCurrentRates } from '../../utils/hooks'
import { change } from '../../utils/insights'
import { EmptyState, ErrorState, Field, FormActions, Modal, Spinner } from '../ui'
import { Card, Change, Sparkline } from './bits'

const METALS: { purity: Purity; name: string; sheen: string }[] = [
  { purity: 'K24', name: '24K gold', sheen: 'linear-gradient(135deg,#f7e7b8,#d4a23f 55%,#a67518)' },
  { purity: 'K22', name: '22K gold', sheen: 'linear-gradient(135deg,#f1ddb0,#c9973f 55%,#96691b)' },
  { purity: 'K18', name: '18K gold', sheen: 'linear-gradient(135deg,#f0dcc0,#c99a62 55%,#94683a)' },
  { purity: 'SILVER_925', name: 'Silver', sheen: 'linear-gradient(135deg,#fbfbfc,#bfc4ca 55%,#868d96)' },
  { purity: 'PLATINUM_950', name: 'Platinum', sheen: 'linear-gradient(135deg,#f4f7f9,#a9b5bd 55%,#6c7a84)' },
]
const rupee = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 })

export function RatesCard({ className }: { className?: string }) {
  const { isAdmin } = useAuth()
  const rates = useCurrentRates()
  const [editing, setEditing] = useState<Purity | null>(null)
  const history = useQueries({
    queries: METALS.map(({ purity }) => ({
      queryKey: ['metal-rates', 'history', 'spark', purity],
      queryFn: () => metalRatesApi.history({ metalType: PURITY_METAL[purity], purity, page: 0, size: 15 }),
      staleTime: 60_000,
    })),
  })

  return (
    <Card
      className={className}
      title="Gold and silver rates"
      note={
        <>
          {IS_DEMO && 'Demonstration rates. '}
          {rates.latest ? `Per gram. Updated ${friendlyDateTime(rates.latest)}` : 'Per gram'}
        </>
      }
      action={
        <Link to="/metal-rates" className="btn btn-ghost btn-sm">
          History
        </Link>
      }
    >
      {rates.isLoading ? (
        <Spinner />
      ) : rates.error ? (
        <ErrorState error={rates.error} onRetry={rates.refetch} />
      ) : rates.byPurity.size === 0 && !isAdmin ? (
        <EmptyState title="No rates yet">Ask an admin to set today's rates.</EmptyState>
      ) : (
        <div className="@container flex-1 px-5 pb-3 sm:px-6">
          {/* The rows share the card's height, so it ends level with the card beside it. */}
          <ul className="flex h-full flex-col divide-y divide-line/70">
            {METALS.map(({ purity, name, sheen }, i) => {
              const now = rates.byPurity.get(purity)
              const past = (history[i].data?.items ?? []).filter((r) => !isFuture(r.effectiveFrom)).sort((a, b) => (a.effectiveFrom < b.effectiveFrom ? -1 : 1))
              const before = past.at(-2)
              return (
                <li key={purity} className="flex flex-1 items-center gap-3 py-3">
                  <span className="h-8 w-8 shrink-0 rounded-full shadow-[inset_0_1px_2px_rgba(255,255,255,0.7),0_2px_6px_rgba(var(--shade-rgb),0.25)]" style={{ background: sheen }} aria-hidden="true" />
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm whitespace-nowrap">{name}</span>
                    {now && before && <Change value={change(now.ratePerGram, before.ratePerGram)} />}
                  </span>
                  <Sparkline values={past.map((r) => r.ratePerGram)} className="hidden h-7 w-16 @min-[23rem]:block @min-[36rem]:h-9 @min-[36rem]:w-[48%]" color="var(--chart-2)" />
                  <span className="text-right font-display text-xl font-semibold whitespace-nowrap text-brand @min-[36rem]:w-24">{now ? `₹${rupee.format(now.ratePerGram)}` : '—'}</span>
                  {isAdmin && (
                    <button type="button" className="btn btn-ghost p-2" onClick={() => setEditing(purity)} aria-label={`${now ? 'Update' : 'Set'} ${name} rate`} title={`${now ? 'Update' : 'Set'} rate`}>
                      <Pencil className="h-3.5 w-3.5" />
                    </button>
                  )}
                </li>
              )
            })}
          </ul>
        </div>
      )}
      <Modal open={!!editing} title={`Update ${METALS.find((m) => m.purity === editing)?.name ?? 'rate'}`} onClose={() => setEditing(null)}>
        {editing && <RateForm key={editing} purity={editing} current={rates.byPurity.get(editing)?.ratePerGram} onDone={() => setEditing(null)} />}
      </Modal>
    </Card>
  )
}

function RateForm({ purity, current, onDone }: { purity: Purity; current?: number; onDone: () => void }) {
  const [value, setValue] = useState(current ? String(current) : '')
  const [error, setError] = useState('')
  const save = useAction(metalRatesApi.create, { success: 'Rate updated', invalidate: [['metal-rates']], onSuccess: onDone })
  return (
    <form
      noValidate
      onSubmit={(e) => {
        e.preventDefault()
        const n = Number(value)
        if (!(n > 0)) return setError('Enter a rate above 0.')
        save.mutate({ metalType: PURITY_METAL[purity], purity, ratePerGram: n })
      }}
    >
      <Field label="Rate per gram (₹)" error={error} hint="Applies to new orders from now on.">
        {(id) => (
          <input
            id={id}
            type="number"
            min="0"
            step="0.01"
            inputMode="decimal"
            className="input"
            autoFocus
            value={value}
            aria-invalid={!!error}
            onChange={(e) => {
              setValue(e.target.value)
              setError('')
            }}
          />
        )}
      </Field>
      <FormActions onCancel={onDone} submitLabel="Update rate" busy={save.isPending} />
    </form>
  )
}
