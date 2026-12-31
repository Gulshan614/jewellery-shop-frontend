import {
  Ban,
  BadgeCheck,
  BadgeIndianRupee,
  Bell,
  CircleCheck,
  CircleDashed,
  CircleDot,
  CircleSlash,
  CircleX,
  Clock,
  FileText,
  Hammer,
  PackageCheck,
  Receipt,
  RotateCcw,
  Send,
  Undo2,
  type LucideIcon,
} from 'lucide-react'
import { useEffect, useId, useRef, useState, type ReactNode } from 'react'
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
          <h1 className="text-[1.95rem] leading-tight text-brand">{title}</h1>
          {description && <div className="mt-1.5 max-w-[70ch] text-[0.94rem] text-ink-soft">{description}</div>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2">{actions}</div>}
      </div>
      <div className="mt-5 h-px bg-linear-to-r from-gold/60 via-gold/20 to-transparent" aria-hidden="true" />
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
          {title && <h2 className="text-[1.12rem] leading-tight text-brand">{title}</h2>}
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
          <dd className="mt-0.5 wrap-break-word font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  )
}

// ---------- States ----------

/** Loading state: a glinting gold star, a shimmering label and a few placeholder bars. */
export function Spinner({ label: text = 'Loading…', lines = 3 }: { label?: string; lines?: number }) {
  return (
    <div className="p-6" role="status">
      <div className="flex items-center gap-3 text-sm">
        <svg viewBox="0 0 16 16" className="h-4 w-4 animate-glint text-gold-bright" aria-hidden="true">
          <path d="M8 0l2 6 6 2-6 2-2 6-2-6-6-2 6-2z" fill="currentColor" />
        </svg>
        <span className="text-shimmer">{text}</span>
      </div>
      {lines > 0 && <Skeleton lines={lines} className="mt-4" />}
    </div>
  )
}

/** Placeholder bars with a soft gold shimmer, for content that is on its way. */
export function Skeleton({ lines = 3, className = '' }: { lines?: number; className?: string }) {
  const widths = ['w-11/12', 'w-8/12', 'w-10/12', 'w-7/12', 'w-9/12']
  return (
    <div className={`space-y-2.5 ${className}`} aria-hidden="true">
      {Array.from({ length: lines }, (_, i) => (
        <div key={i} className={`skeleton h-2.5 ${widths[i % widths.length]}`} style={{ animationDelay: `${i * 120}ms` }} />
      ))}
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
      <p className="font-display text-xl font-semibold text-brand">{title}</p>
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

type Tone = 'neutral' | 'gold' | 'leaf' | 'leaf-solid' | 'ruby' | 'ruby-outline' | 'amber' | 'slate' | 'brand'

const TONES: Record<Tone, string> = {
  neutral: 'bg-ivory text-ink-soft border-line',
  gold: 'bg-gold-wash text-gold border-gold/35',
  leaf: 'bg-leaf-wash text-leaf border-leaf/30',
  'leaf-solid': 'bg-leaf text-white border-leaf',
  ruby: 'bg-ruby-wash text-ruby border-ruby/30',
  'ruby-outline': 'bg-surface text-ruby border-ruby/55 border-dashed',
  amber: 'bg-amber-wash text-amber border-amber/35',
  slate: 'bg-brand-wash text-brand border-brand/25',
  brand: 'bg-brand-solid text-white border-brand',
}

/** Each status gets a tone and an icon, so stages differ by more than colour alone. */
const STATUS_STYLE: Record<string, { tone: Tone; icon: LucideIcon }> = {
  // Order progress (PENDING / COMPLETED / CANCELLED / REFUNDED also cover payment records and invoices)
  PENDING: { tone: 'amber', icon: Clock },
  CONFIRMED: { tone: 'slate', icon: CircleCheck },
  IN_PROGRESS: { tone: 'gold', icon: Hammer },
  READY_FOR_BILLING: { tone: 'gold', icon: Receipt },
  COMPLETED: { tone: 'leaf', icon: BadgeCheck },
  DELIVERED: { tone: 'leaf-solid', icon: PackageCheck },
  CANCELLED: { tone: 'neutral', icon: CircleSlash },
  REJECTED: { tone: 'ruby', icon: Ban },
  // Order payment
  UNPAID: { tone: 'ruby-outline', icon: CircleDashed },
  PARTIALLY_PAID: { tone: 'gold', icon: CircleDot },
  PAID: { tone: 'leaf', icon: BadgeIndianRupee },
  REFUNDED: { tone: 'neutral', icon: Undo2 },
  // Payment records, invoices, notifications
  PARTIALLY_REFUNDED: { tone: 'neutral', icon: RotateCcw },
  FAILED: { tone: 'ruby', icon: CircleX },
  GENERATED: { tone: 'slate', icon: FileText },
  CREATED: { tone: 'neutral', icon: Bell },
  SENT: { tone: 'leaf', icon: Send },
}

export function Badge({
  tone = 'neutral',
  icon: Icon,
  children,
}: {
  tone?: Tone
  icon?: LucideIcon
  children: ReactNode
}) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-full border py-0.5 text-xs font-medium ${Icon ? 'pr-2.5 pl-2' : 'px-2.5'} ${TONES[tone]}`}
    >
      {Icon && <Icon className="h-3.5 w-3.5 shrink-0" strokeWidth={2.2} aria-hidden="true" />}
      {children}
    </span>
  )
}

export function StatusBadge({ value }: { value: string | null | undefined }) {
  if (!value) return <span className="text-ink-soft">—</span>
  const style = STATUS_STYLE[value]
  return (
    <Badge tone={style?.tone ?? 'neutral'} icon={style?.icon}>
      {label(value)}
    </Badge>
  )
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
  const closing = useRef<Animation | null>(null)
  // Keep the content mounted while the closing animation plays; cleared by the native close event.
  const [shown, setShown] = useState(open)
  if (open && !shown) setShown(true)
  // Parents often clear the data a dialog shows in the same click that closes it, so the
  // exit animation replays the last content seen while open.
  const [kept, setKept] = useState({ title, children })
  if (open && (kept.title !== title || kept.children !== children)) setKept({ title, children })
  const view = open ? { title, children } : kept

  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open) {
      // Re-opened mid-close: stop the exit and stay open.
      if (closing.current) {
        closing.current.cancel()
        closing.current = null
        delete d.dataset.closing
      }
      if (!d.open) d.showModal()
      return
    }
    if (!d.open || closing.current) return
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    if (reduced || typeof d.animate !== 'function') {
      d.close()
      return
    }
    d.dataset.closing = ''
    const a = d.animate(
      [
        { opacity: 1, transform: 'none' },
        { opacity: 0, transform: 'translateY(6px) scale(0.97)' },
      ],
      { duration: 170, easing: 'cubic-bezier(0.4, 0, 1, 1)', fill: 'forwards' },
    )
    closing.current = a
    a.onfinish = () => {
      closing.current = null
      delete d.dataset.closing
      d.close()
      a.cancel() // drop the held end frame so the next open starts clean
    }
  }, [open])

  useEffect(() => () => closing.current?.cancel(), [])

  return (
    <dialog
      ref={ref}
      onClose={() => {
        setShown(false)
        if (open) onClose()
      }}
      onCancel={(e) => {
        e.preventDefault()
        onClose()
      }}
      className={`modal m-auto w-[calc(100%-2rem)] ${wide ? 'max-w-3xl' : 'max-w-lg'} rounded-2xl border border-gold/20 bg-surface p-0 text-ink shadow-lift backdrop:bg-onyx/55 backdrop:backdrop-blur-xs`}
    >
      {(open || shown) && (
        <div>
          <div className="flex items-center justify-between border-b border-line bg-linear-to-r from-gold-wash/70 to-surface px-6 py-4">
            <h2 className="text-xl text-brand">{view.title}</h2>
            <button className="btn-ghost btn rounded-md text-lg leading-none" onClick={onClose} aria-label="Close">
              ×
            </button>
          </div>
          <div className="max-h-[75vh] overflow-y-auto px-6 py-5">{view.children}</div>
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
    <div className="scrollbar-none mb-4 flex gap-1 overflow-x-auto border-b border-line" role="tablist">
      {options.map((o) => (
        <button
          key={o.value}
          role="tab"
          aria-selected={value === o.value}
          onClick={() => onChange(o.value)}
          className={`shrink-0 border-b-2 px-3 py-2 text-sm font-medium whitespace-nowrap ${
            value === o.value ? 'border-gold text-brand' : 'border-transparent text-ink-soft hover:text-ink'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}
