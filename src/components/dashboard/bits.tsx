import { animate, motion, useMotionValue, useReducedMotion, useSpring } from 'framer-motion'
import { TrendingDown, TrendingUp } from 'lucide-react'
import { useEffect, useId, useRef, type ReactNode } from 'react'
import { Link } from 'react-router-dom'

const EASE = [0.22, 0.8, 0.24, 1] as const

/** Counts up to `value`, writing straight to the DOM so nothing re-renders per frame. */
export function Counter({ value, format, className }: { value: number; format: (n: number) => string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null)
  const from = useRef(0)
  const reduced = useReducedMotion()
  useEffect(() => {
    const el = ref.current
    if (!el) return
    if (reduced) {
      el.textContent = format(value)
      return
    }
    const run = animate(from.current, value, { duration: 0.9, ease: EASE, onUpdate: (v) => (el.textContent = format(v)) })
    from.current = value
    return () => {
      run.stop()
      el.textContent = format(value)
    }
  }, [value, format, reduced])
  return (
    <span ref={ref} className={className}>
      {format(value)}
    </span>
  )
}

/** Tiny trend line that draws itself in. */
export function Sparkline({ values, className = '', color = 'var(--chart-1)' }: { values: number[]; className?: string; color?: string }) {
  const id = useId()
  if (values.length < 2) return null
  const max = Math.max(...values)
  const min = Math.min(...values)
  const pts = values.map((v, i) => [(i / (values.length - 1)) * 100, 28 - ((v - min) / (max - min || 1)) * 24] as const)
  const line = pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)} ${y.toFixed(1)}`).join('')
  return (
    <svg viewBox="0 0 100 32" preserveAspectRatio="none" className={className} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={color} stopOpacity="0.22" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      <path d={`${line}L100 32L0 32Z`} fill={`url(#${id})`} />
      <motion.path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth="1.6"
        vectorEffect="non-scaling-stroke"
        strokeLinejoin="round"
        initial={{ pathLength: 0 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.9, ease: 'easeOut' }}
      />
    </svg>
  )
}

export function Change({ value, suffix = '' }: { value: number | null; suffix?: string }) {
  if (value === null) return <span className="text-xs text-ink-soft">No earlier figure to compare</span>
  const up = value >= 0
  const Icon = up ? TrendingUp : TrendingDown
  return (
    <span className="inline-flex items-center gap-1 text-xs">
      <span className={`inline-flex items-center gap-1 font-semibold tabular-nums ${up ? 'text-leaf' : 'text-ruby'}`}>
        <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        {up ? '+' : '−'}
        {Math.abs(value).toFixed(1)}%
      </span>
      {suffix && <span className="text-ink-soft">{suffix}</span>}
    </span>
  )
}

/** A gold call to action that leans gently towards the pointer. */
export function MagneticLink({ to, children, className = '' }: { to: string; children: ReactNode; className?: string }) {
  const reduced = useReducedMotion()
  const x = useMotionValue(0)
  const y = useMotionValue(0)
  const sx = useSpring(x, { stiffness: 260, damping: 20 })
  const sy = useSpring(y, { stiffness: 260, damping: 20 })
  return (
    <motion.span
      style={{ x: sx, y: sy }}
      className="inline-block"
      onPointerMove={(e) => {
        if (reduced || e.pointerType === 'touch') return
        const r = e.currentTarget.getBoundingClientRect()
        x.set((e.clientX - r.left - r.width / 2) * 0.18)
        y.set((e.clientY - r.top - r.height / 2) * 0.28)
      }}
      onPointerLeave={() => {
        x.set(0)
        y.set(0)
      }}
    >
      <Link to={to} className={`btn ${className}`}>
        {children}
      </Link>
    </motion.span>
  )
}

/** Dashboard panel with a serif title and an optional control on the right. */
export function Card({ title, note, action, children, className = '' }: { title: string; note?: ReactNode; action?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <motion.section
      variants={{ hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } } }}
      className={`flex min-w-0 flex-col rounded-[1.4rem] border border-line/80 bg-surface shadow-card ${className}`}
    >
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2 px-5 pt-5 pb-3 sm:px-6">
        <div className="min-w-0">
          <h2 className="text-[1.15rem] leading-tight text-brand">{title}</h2>
          {note && <p className="mt-0.5 text-xs text-ink-soft">{note}</p>}
        </div>
        {action}
      </div>
      {children}
    </motion.section>
  )
}

/** A row of choices where exactly one is on. */
export function Segments<Id extends string | number>({ label, options, value, onPick }: { label: string; options: readonly { id: Id; text: string }[]; value: Id; onPick: (id: Id) => void }) {
  return (
    <div className="flex flex-wrap gap-1 rounded-full bg-ivory p-1" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={value === o.id}
          onClick={() => onPick(o.id)}
          className={`rounded-full px-3 py-1.5 text-xs transition-colors ${value === o.id ? 'bg-brand-solid text-white' : 'text-ink-soft hover:text-ink'}`}
        >
          {o.text}
        </button>
      ))}
    </div>
  )
}
