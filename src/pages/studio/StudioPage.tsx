import { Download, Pencil, Plus, Trash2 } from 'lucide-react'
import { useMemo, useState, type ReactNode } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import toast from 'react-hot-toast'
import { useSearchParams } from 'react-router-dom'
import { ConfirmDialog, EmptyState, Field, FormActions, Modal, PageHeader, Pagination } from '../../components/ui'
import { useStudio, type StudioTable, type StudioTables } from '../../stores/studio'
import { downloadCsv } from '../../utils/csv'
import { DemoNote } from './DemoNote'
import { shrinkImage } from './image'

type Values = Record<string, string>
export interface StudioField {
  name: string
  label: string
  type?: 'text' | 'number' | 'date' | 'select' | 'textarea' | 'image' | 'tel'
  options?: readonly (string | { value: string; label: string })[]
  optional?: boolean
  /** Largest number accepted. */
  max?: number
  hint?: string
  wide?: boolean
  /** Lets one field fill others, e.g. purity -> today's rate. */
  onChange?: (value: string, set: (name: string, value: string) => void) => void
}
export interface StudioColumn<R> {
  title: string
  cell: (row: R) => ReactNode
  csv: (row: R) => string | number
  num?: boolean
}

interface Props<K extends StudioTable> {
  table: K
  title: string
  description: string
  noun: string
  fields: StudioField[]
  blank: () => Values
  /** Builds the stored row from the form; numbers are already numbers. */
  build: (v: Record<string, string | number>, old?: StudioTables[K][number]) => Omit<StudioTables[K][number], 'id'>
  columns: StudioColumn<StudioTables[K][number]>[]
  stages?: readonly string[]
  /** 'cards' shows each record with its progress steps. */
  layout?: 'table' | 'cards'
  card?: (row: StudioTables[K][number]) => ReactNode
  summary?: (rows: StudioTables[K]) => [string, string][]
  /** Live result under the form, e.g. the exchange value. */
  preview?: (v: Record<string, string | number>) => ReactNode
  /** Rule across fields: returns the field at fault and why. */
  check?: (v: Record<string, string | number>) => [string, string] | null
  guardDelete?: (row: StudioTables[K][number]) => string | null
}

const SIZE = 10

/** List, add, edit, move along and export one demo table. Each module page only describes its fields. */
export function StudioPage<K extends StudioTable>(props: Props<K>) {
  type R = StudioTables[K][number]
  const { table, title, description, noun, columns, stages, summary } = props
  const rows = useStudio((s) => s[table]) as R[]
  const { update, remove } = useStudio()
  const [params, setParams] = useSearchParams()
  const [editing, setEditing] = useState<R | 'new' | null>(params.has('new') ? 'new' : null)
  const [removing, setRemoving] = useState<R | null>(null)
  const [q, setQ] = useState('')
  const [stage, setStage] = useState('')
  const [page, setPage] = useState(0)

  const shown = useMemo(() => {
    const t = q.trim().toLowerCase()
    return rows.filter(
      (r) =>
        (!stage || (r as { stage?: string }).stage === stage) &&
        (!t ||
          Object.entries(r)
            .filter(([k]) => k !== 'reference')
            .some(([, v]) => String(v).toLowerCase().includes(t)) ||
          columns.some((c) => String(c.csv(r)).toLowerCase().includes(t))),
    )
  }, [rows, q, stage, columns])
  const pages = Math.max(1, Math.ceil(shown.length / SIZE))
  const at = Math.min(page, pages - 1)
  const visible = shown.slice(at * SIZE, at * SIZE + SIZE)

  const close = () => {
    setEditing(null)
    if (params.has('new')) setParams({}, { replace: true })
  }
  const askRemove = (r: R) => {
    const why = props.guardDelete?.(r)
    if (why) toast.error(why)
    else setRemoving(r)
  }
  const stagePicker = (r: R) => (
    <select
      className="input w-auto py-1.5 text-xs"
      aria-label={`Stage of ${r.id}`}
      value={(r as { stage?: string }).stage}
      onChange={(e) => {
        update(table, r.id, { stage: e.target.value } as unknown as Partial<R>)
        toast.success(`${r.id}: ${e.target.value.toLowerCase()}`)
      }}
    >
      {stages?.map((s) => (
        <option key={s}>{s}</option>
      ))}
    </select>
  )
  const tools = (r: R) => (
    <span className="inline-flex gap-1">
      <button type="button" className="btn btn-ghost p-2" onClick={() => setEditing(r)} aria-label={`Edit ${r.id}`} title="Edit">
        <Pencil className="h-3.5 w-3.5" />
      </button>
      <button type="button" className="btn btn-ghost p-2" onClick={() => askRemove(r)} aria-label={`Delete ${r.id}`} title="Delete">
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </span>
  )

  return (
    <>
      <PageHeader
        title={title}
        description={description}
        actions={
          <>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!shown.length}
              onClick={() =>
                downloadCsv(
                  title.toLowerCase().replaceAll(' ', '-'),
                  ['Number', ...columns.map((c) => c.title), ...(stages ? ['Stage'] : [])],
                  shown.map((r) => [r.id, ...columns.map((c) => c.csv(r)), ...(stages ? [(r as { stage?: string }).stage] : [])]),
                )
              }
            >
              <Download className="h-4 w-4" aria-hidden="true" /> Export
            </button>
            <button type="button" className="btn btn-primary" onClick={() => setEditing('new')}>
              <Plus className="h-4 w-4" aria-hidden="true" /> Add {noun}
            </button>
          </>
        }
      />
      <DemoNote />
      {summary && rows.length > 0 && (
        <dl className="mb-6 flex flex-wrap gap-x-12 gap-y-4">
          {summary(rows as StudioTables[K]).map(([k, v]) => (
            <div key={k}>
              <dt className="text-sm text-ink-soft">{k}</dt>
              <dd className="font-display text-3xl font-semibold text-brand">{v}</dd>
            </div>
          ))}
        </dl>
      )}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <input
          className="input w-full sm:w-64"
          placeholder="Search"
          aria-label={`Search ${title.toLowerCase()}`}
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setPage(0)
          }}
        />
        {stages &&
          ['', ...stages].map((s) => (
            <button
              key={s}
              type="button"
              aria-pressed={stage === s}
              onClick={() => {
                setStage(s)
                setPage(0)
              }}
              className={`rounded-full border px-3.5 py-2 text-xs transition-colors ${stage === s ? 'border-brand-solid bg-brand-solid text-white' : 'border-line bg-surface hover:border-gold/50'}`}
            >
              {s || 'All'}
            </button>
          ))}
      </div>

      {shown.length === 0 ? (
        <div className="panel">
          <EmptyState title={rows.length ? 'Nothing matches' : `No ${title.toLowerCase()} yet`}>{rows.length ? 'Try another search or stage.' : `Use “Add ${noun}” to record the first one.`}</EmptyState>
        </div>
      ) : props.layout === 'cards' ? (
        <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
          {visible.map((r) => (
            <li key={r.id} className="panel flex flex-col p-5">
              <div className="flex-1">{props.card?.(r)}</div>
              {stages && <Steps stages={stages} at={stages.indexOf((r as { stage?: string }).stage ?? '')} />}
              <div className="mt-4 flex items-center justify-between gap-2">
                {stagePicker(r)}
                {tools(r)}
              </div>
            </li>
          ))}
        </ul>
      ) : (
        <div className="panel overflow-x-auto">
          <table className="data-table">
            <thead>
              <tr>
                <th>Number</th>
                {columns.map((c) => (
                  <th key={c.title} className={c.num ? 'num' : ''}>
                    {c.title}
                  </th>
                ))}
                {stages && <th>Stage</th>}
                <th>
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {visible.map((r) => (
                <tr key={r.id}>
                  <td className="whitespace-nowrap text-ink-soft">{r.id}</td>
                  {columns.map((c) => (
                    <td key={c.title} className={c.num ? 'num' : ''}>
                      {c.cell(r)}
                    </td>
                  ))}
                  {stages && <td>{stagePicker(r)}</td>}
                  <td className="text-right whitespace-nowrap">{tools(r)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {shown.length > SIZE && <Pagination page={at} totalPages={pages} totalElements={shown.length} onChange={setPage} />}

      <Modal open={!!editing} title={editing === 'new' ? `Add ${noun}` : `Edit ${editing?.id ?? ''}`} onClose={close} wide>
        {editing && <StudioForm key={editing === 'new' ? 'new' : editing.id} {...props} row={editing === 'new' ? undefined : editing} onDone={close} />}
      </Modal>
      <ConfirmDialog
        open={!!removing}
        title={`Delete ${removing?.id ?? ''}?`}
        message="This removes the record from this browser. It cannot be undone."
        confirmLabel="Delete"
        danger
        onClose={() => setRemoving(null)}
        onConfirm={() => {
          if (removing) remove(table, removing.id)
          setRemoving(null)
          toast.success('Deleted')
        }}
      />
    </>
  )
}

function Steps({ stages, at }: { stages: readonly string[]; at: number }) {
  return (
    <div className="mt-5" role="img" aria-label={`Stage ${at + 1} of ${stages.length}: ${stages[at]}`}>
      <div className="flex gap-1">
        {stages.map((s, i) => (
          <span key={s} className={`h-1 flex-1 rounded-full transition-colors duration-300 ${i <= at ? 'bg-gold-bright' : 'bg-line'}`} />
        ))}
      </div>
    </div>
  )
}

function StudioForm<K extends StudioTable>({ table, fields, blank, build, preview, check, noun, row, onDone }: Props<K> & { row?: StudioTables[K][number]; onDone: () => void }) {
  const { add, update } = useStudio()
  const { register, handleSubmit, control, setValue, setError, formState } = useForm<Values>({
    defaultValues: row ? Object.fromEntries(fields.map((f) => [f.name, String((row as unknown as Record<string, unknown>)[f.name] ?? '')])) : blank(),
  })
  const live = useWatch({ control })
  const typed = (v: Values) => Object.fromEntries(fields.map((f) => [f.name, f.type === 'number' ? Number(v[f.name] || 0) : (v[f.name] ?? '').trim()]))

  const save = handleSubmit((v) => {
    const values = typed(v)
    const fault = check?.(values)
    if (fault) return setError(fault[0], { message: fault[1] })
    const next = build(values, row)
    if (row) update(table, row.id, next as Partial<StudioTables[K][number]>)
    else add(table, next)
    toast.success(row ? 'Changes saved' : `${noun.charAt(0).toUpperCase()}${noun.slice(1)} added`)
    onDone()
  })

  return (
    <form noValidate onSubmit={save}>
      <div className="grid gap-4 sm:grid-cols-2">
        {fields.map((f) => (
          <Field key={f.name} label={f.optional ? `${f.label} (optional)` : f.label} error={formState.errors[f.name]?.message} hint={f.hint} className={f.wide || f.type === 'textarea' || f.type === 'image' ? 'sm:col-span-2' : ''}>
            {(id) => {
              const bad = !!formState.errors[f.name]
              const reg = register(f.name, {
                required: f.optional || f.type === 'image' ? false : `Enter ${f.label.toLowerCase()}.`,
                validate: (v) => {
                  if (f.type === 'number' && v !== '') {
                    const n = Number(v)
                    if (!Number.isFinite(n) || n < 0) return 'Enter 0 or more.'
                    if (f.max !== undefined && n > f.max) return `Enter ${f.max} or less.`
                  }
                  if (f.type === 'tel' && v && !/^[+\d][\d\s-]{6,15}$/.test(v)) return 'Enter a valid phone number.'
                  return !f.optional && f.type !== 'image' && !v.trim() ? `Enter ${f.label.toLowerCase()}.` : true
                },
                onChange: (e) => f.onChange?.(e.target.value, (name, value) => setValue(name, value)),
              })
              if (f.type === 'textarea') return <textarea id={id} rows={3} className="input" aria-invalid={bad} {...reg} />
              if (f.type === 'select')
                return (
                  <select id={id} className="input" aria-invalid={bad} {...reg}>
                    <option value="">Choose</option>
                    {f.options?.map((o) => (typeof o === 'string' ? <option key={o}>{o}</option> : (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    )))}
                  </select>
                )
              if (f.type === 'image')
                return (
                  <div className="flex items-center gap-3">
                    {live[f.name] && <img src={live[f.name]} alt="Design reference" className="h-20 w-20 rounded-xl object-cover" />}
                    <input
                      id={id}
                      type="file"
                      accept="image/*"
                      className="input"
                      onChange={async (e) => {
                        const file = e.target.files?.[0]
                        if (!file) return
                        try {
                          setValue(f.name, await shrinkImage(file))
                        } catch {
                          setError(f.name, { message: 'That file could not be read as an image.' })
                        }
                      }}
                    />
                    {live[f.name] && (
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setValue(f.name, '')}>
                        Remove
                      </button>
                    )}
                  </div>
                )
              return <input id={id} type={f.type ?? 'text'} step={f.type === 'number' ? 'any' : undefined} min={f.type === 'number' ? 0 : undefined} inputMode={f.type === 'number' ? 'decimal' : undefined} className="input" aria-invalid={bad} {...reg} />
            }}
          </Field>
        ))}
      </div>
      {preview && <div className="mt-5 rounded-2xl bg-ivory px-5 py-4">{preview(typed(live as Values))}</div>}
      <FormActions onCancel={onDone} submitLabel={row ? 'Save changes' : `Add ${noun}`} busy={false} />
    </form>
  )
}
