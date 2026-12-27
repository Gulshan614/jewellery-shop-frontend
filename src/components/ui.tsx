import { useEffect, useId, useRef, type ReactNode } from 'react'
import { errorMessage } from '../api/errors'
import { label } from '../types/enums'

// ---------- Page structure ----------

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string
  description?: ReactNode
  actions?: ReactNode
}) {
  return (
    <header className="mb-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="text-4xl leading-tight text-maroon">{title}</h1>
          {description && <div className="mt-1.5 max-w-[70ch] text-[0.94rem] text-ink-soft">{description}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div className="mt-5 h-px bg-gradient-to-r from-gold/60 via-gold/20 to-transparent" aria-hidden="true" />
    </header>
  )
}

export function Section({
  title,
  actions,
  children,
  className = '',
}: {
  title?: string
  actions?: ReactNode
  children: ReactNode
  className?: string
}) {
  return (
    <section className={`panel ${className}`}>
      {(title || actions) && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-5 py-4">
          {title && <h2 className="text-[1.35rem] leading-tight text-maroon">{title}</h2>}
          {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
        </div>
      )}
      {children}
    </section>
  )
}

/** Label / value pairs for detail views. */
export function Facts({ items }: { items: [string, ReactNode][] }) {
  return (
    <dl className="grid grid-cols-1 gap-x-6 gap-y-4 p-5 text-sm sm:grid-cols-2">
      {items.map(([k, v]) => (
        <div key={k} className="min-w-0">
          <dt className="text-ink-soft">{k}</dt>
          <dd className="mt-0.5 break-words font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

// ---------- States ----------

export function Spinner({ label: text = 'Loading…' }: { label?: string }) {
  return (
    <div className="flex items-center gap-3 p-6 text-sm text-ink-soft" role="status">
      <span className="h-4 w-4 animate-spin rounded-full border-2 border-gold/30 border-t-gold" />
      {text}
    </div>
  )
}

export function EmptyState({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="px-6 py-14 text-center">
      <span className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-full bg-gold-wash text-gold ring-1 ring-gold/25">
        <svg viewBox="0 0 64 64" className="h-8 w-8" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true">
          <path d="M18 24l7-9h14l7 9-14 26z" />
          <path d="M18 24h28M25 15l7 9 7-9M32 24v26" opacity=".6" />
        </svg>
      </span>
      <p className="font-display text-xl font-semibold text-maroon">{title}</p>
      {children && <div className="mx-auto mt-2 max-w-[50ch] text-sm text-ink-soft">{children}</div>}
    </div>
  )
}

export function ErrorState({ error, onRetry }: { error: unknown; onRetry?: () => void }) {
  return (
    <div className="m-4 rounded-xl border border-ruby/30 bg-ruby-wash px-4 py-3 text-sm text-ruby" role="alert">
      <p>{errorMessage(error)}</p>
      {onRetry && (
        <button className="btn btn-secondary btn-sm mt-2" onClick={onRetry}>
          Try again
        </button>
      )}
    </div>
  )
}

// ---------- Status badges ----------

type Tone = 'neutral' | 'gold' | 'leaf' | 'ruby' | 'amber' | 'maroon'

const TONES: Record<Tone, string> = {
  neutral: 'bg-paper text-ink-soft border-line',
  gold: 'bg-gold-wash text-[#7a5a14] border-gold/30',
  leaf: 'bg-leaf-wash text-leaf border-leaf/25',
  ruby: 'bg-ruby-wash text-ruby border-ruby/25',
  amber: 'bg-amber-wash text-amber border-amber/25',
  maroon: 'bg-maroon text-white border-maroon',
}

const STATUS_TONE: Record<string, Tone> = {
  PENDING: 'amber',
  CONFIRMED: 'gold',
  IN_PROGRESS: 'gold',
  READY_FOR_BILLING: 'gold',
  COMPLETED: 'leaf',
  DELIVERED: 'maroon',
  CANCELLED: 'neutral',
  REJECTED: 'ruby',
  UNPAID: 'amber',
  PARTIALLY_PAID: 'gold',
  PAID: 'leaf',
  REFUNDED: 'neutral',
  PARTIALLY_REFUNDED: 'neutral',
  GENERATED: 'gold',
  FAILED: 'ruby',
  CREATED: 'neutral',
  SENT: 'leaf',
}

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONES[tone]}`}
    >
      {children}
    </span>
  )
}

export function StatusBadge({ value }: { value: string | null | undefined }) {
  if (!value) return <span className="text-ink-soft">—</span>
  return <Badge tone={STATUS_TONE[value] ?? 'neutral'}>{label(value)}</Badge>
}

export function ActiveBadge({ active }: { active: boolean }) {
  return active ? <Badge tone="leaf">Active</Badge> : <Badge>Inactive</Badge>
}

// ---------- Pagination ----------

export function Pagination({
  page,
  totalPages,
  totalElements,
  onChange,
}: {
  page: number
  totalPages: number
  totalElements: number
  onChange: (page: number) => void
}) {
  if (totalElements === 0) return null
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line px-5 py-3 text-sm text-ink-soft">
      <span>
        Page {page + 1} of {Math.max(1, totalPages)} · {totalElements} total
      </span>
      <div className="flex gap-2">
        <button className="btn btn-secondary btn-sm" disabled={page <= 0} onClick={() => onChange(page - 1)}>
          Previous
        </button>
        <button
          className="btn btn-secondary btn-sm"
          disabled={page + 1 >= totalPages}
          onClick={() => onChange(page + 1)}
        >
          Next
        </button>
      </div>
    </div>
  )
}

// ---------- Forms ----------

export function Field({
  label: text,
  error,
  hint,
  children,
  className = '',
}: {
  label: string
  error?: string
  hint?: string
  children: (id: string) => ReactNode
  className?: string
}) {
  const id = useId()
  return (
    <div className={className}>
      <label htmlFor={id} className="label">
        {text}
      </label>
      {children(id)}
      {error ? (
        <p className="mt-1 text-xs text-ruby">{error}</p>
      ) : (
        hint && <p className="mt-1 text-xs text-ink-soft">{hint}</p>
      )}
    </div>
  )
}

/** A select over enum values, labelled for people. */
export function EnumOptions({ values, any }: { values: readonly string[]; any?: string }) {
  return (
    <>
      {any !== undefined && <option value="">{any}</option>}
      {values.map((v) => (
        <option key={v} value={v}>
          {label(v)}
        </option>
      ))}
    </>
  )
}

// ---------- Dialogs ----------

export function Modal({
  open,
  title,
  onClose,
  children,
  wide = false,
}: {
  open: boolean
  title: string
  onClose: () => void
  children: ReactNode
  wide?: boolean
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      className={`m-auto w-[calc(100%-2rem)] ${wide ? 'max-w-3xl' : 'max-w-lg'} rounded-2xl border border-gold/20 bg-white p-0 text-ink shadow-lift backdrop:bg-onyx/55 backdrop:backdrop-blur-sm`}
    >
      {open && (
        <div>
          <div className="flex items-center justify-between border-b border-line bg-gradient-to-r from-gold-wash/70 to-white px-6 py-4">
            <h2 className="text-2xl text-maroon">{title}</h2>
            <button className="btn-ghost btn rounded-md text-lg leading-none" onClick={onClose} aria-label="Close">
              ×
            </button>
          </div>
          <div className="max-h-[75vh] overflow-y-auto px-6 py-5">{children}</div>
        </div>
      )}
    </dialog>
  )
}

export function ConfirmDialog({
  open,
  title,
  message,
  confirmLabel,
  danger = false,
  busy = false,
  onConfirm,
  onClose,
}: {
  open: boolean
  title: string
  message: ReactNode
  confirmLabel: string
  danger?: boolean
  busy?: boolean
  onConfirm: () => void
  onClose: () => void
}) {
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <div className="text-sm">{message}</div>
      <div className="mt-6 flex justify-end gap-2">
        <button className="btn btn-secondary" onClick={onClose} disabled={busy}>
          Keep as is
        </button>
        <button className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm} disabled={busy}>
          {busy ? 'Working…' : confirmLabel}
        </button>
      </div>
    </Modal>
  )
}

export function FormActions({
  onCancel,
  submitLabel,
  busy,
}: {
  onCancel: () => void
  submitLabel: string
  busy: boolean
}) {
  return (
    <div className="mt-6 flex justify-end gap-2">
      <button type="button" className="btn btn-secondary" onClick={onCancel} disabled={busy}>
        Cancel
      </button>
      <button type="submit" className="btn btn-primary" disabled={busy}>
        {busy ? 'Saving…' : submitLabel}
      </button>
    </div>
  )
}

/** Horizontal tab switcher. */
export function Tabs<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { value: NoInfer<T>; label: string }[]
  onChange: (v: NoInfer<T>) => void
}) {
  return (
    <div className="mb-4 flex gap-1 border-b border-line" role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={`-mb-px border-b-2 px-3 py-2 text-sm font-medium ${
            value === o.value ? 'border-gold text-maroon' : 'border-transparent text-ink-soft hover:text-ink'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
