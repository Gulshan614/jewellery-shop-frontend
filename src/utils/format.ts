import type { MakingChargeType } from '../types/enums'

const inr = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})
const inrWhole = new Intl.NumberFormat('en-IN', {
  style: 'currency',
  currency: 'INR',
  maximumFractionDigits: 0,
})
const grams = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 3, maximumFractionDigits: 3 })
const plain = new Intl.NumberFormat('en-IN')

type Num = number | string | null | undefined

function isBlank(value: Num): value is null | undefined | '' {
  return value === null || value === undefined || value === ''
}

export function money(value: Num): string {
  return isBlank(value) ? '—' : inr.format(Number(value))
}
export function moneyWhole(value: Num): string {
  return isBlank(value) ? '—' : inrWhole.format(Number(value))
}
export function weight(value: Num): string {
  return isBlank(value) ? '—' : `${grams.format(Number(value))} g`
}
export function count(value: Num): string {
  return isBlank(value) ? '—' : plain.format(Number(value))
}

/**
 * Backend timestamps are either Instant ("...Z") or LocalDateTime without a zone
 * (server local time). Both parse with Date well enough for display.
 */
export function dateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}
export function dateOnly(value: string | null | undefined): string {
  if (!value) return '—'
  const d = new Date(value.length === 10 ? `${value}T00:00:00` : value)
  if (Number.isNaN(d.getTime())) return value
  return d.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
}

/** "Today, 11:27 am", "Yesterday, 4:05 pm", otherwise "24 Dec 2026, 4:05 pm". */
export function friendlyDateTime(value: string | null | undefined): string {
  if (!value) return '—'
  const d = new Date(value)
  if (Number.isNaN(d.getTime())) return value
  const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
  const startOfToday = new Date()
  startOfToday.setHours(0, 0, 0, 0)
  const dayDiff = Math.floor((startOfToday.getTime() - new Date(d).setHours(0, 0, 0, 0)) / 86_400_000)
  if (dayDiff === 0) return `Today, ${time}`
  if (dayDiff === 1) return `Yesterday, ${time}`
  return `${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}, ${time}`
}

function isoDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** Today's date as yyyy-MM-dd in the browser's local time. */
export function todayIso(): string {
  return isoDate(new Date())
}
export function daysAgoIso(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() - days)
  return isoDate(d)
}

/** Convert a datetime-local input value (yyyy-MM-ddTHH:mm) to the backend's LocalDateTime format. */
export function toLocalDateTime(value: string | undefined): string | undefined {
  if (!value) return undefined
  return value.length === 16 ? `${value}:00` : value
}

/** Rate "freshness": true when the timestamp is in the future (a scheduled rate). */
export function isFuture(value: string): boolean {
  return new Date(value).getTime() > Date.now()
}

export function makingChargeText(type: MakingChargeType, value: number) {
  if (type === 'PERCENTAGE') return `${value}% of metal value`
  if (type === 'PER_GRAM') return `${money(value)} per gram`
  return `${money(value)} fixed`
}
