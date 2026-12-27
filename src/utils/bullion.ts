import type { MetalRate } from '../types/api'
import type { MakingChargeType, Purity } from '../types/enums'

/**
 * Bullion maths for the counter: purity/fineness, live-rate lookup, rate freshness and the
 * estimate formula used by the quick estimator. Everything here is pure so it can be reused.
 */

/** Fineness (parts per thousand) for each backend purity. */
export const FINENESS: Record<Purity, number> = {
  K24: 999,
  K22: 916,
  K18: 750,
  SILVER_925: 925,
  PLATINUM_950: 950,
}

/** "22K · 916" — karat and touch together, the way the counter says it. */
export function purityText(p: Purity): string {
  if (p === 'SILVER_925') return 'Silver 925'
  if (p === 'PLATINUM_950') return 'Platinum 950'
  return `${p.slice(1)}K · ${FINENESS[p]}`
}

/**
 * Purities the estimator can price. 14K has no rate of its own in the backend, so it is derived
 * from the 24K rate by fineness (585 / 999).
 */
export const ESTIMATE_PURITIES = ['K24', 'K22', 'K18', 'K14', 'SILVER_925', 'PLATINUM_950'] as const
export type EstimatePurity = (typeof ESTIMATE_PURITIES)[number]

export function estimatePurityText(p: EstimatePurity): string {
  return p === 'K14' ? '14K · 585' : purityText(p)
}

export type RateMap = Map<Purity, MetalRate>

export function toRateMap(rates: MetalRate[] | undefined): RateMap {
  const m: RateMap = new Map()
  for (const r of rates ?? []) m.set(r.purity, r)
  return m
}

/** Live per-gram rate for an estimator purity, with the rate record it came from. */
export function liveRate(rates: RateMap, p: EstimatePurity): { perGram: number; source: MetalRate; derived: boolean } | null {
  if (p === 'K14') {
    const r24 = rates.get('K24')
    return r24 ? { perGram: round2((r24.ratePerGram * 585) / 999), source: r24, derived: true } : null
  }
  const r = rates.get(p)
  return r ? { perGram: r.ratePerGram, source: r, derived: false } : null
}

// ---------- Rate freshness ----------

function startOfDay(d: Date): number {
  const c = new Date(d)
  c.setHours(0, 0, 0, 0)
  return c.getTime()
}

/** Whole days since the rate took effect (0 = set today). */
export function rateAgeDays(effectiveFrom: string, now = new Date()): number {
  const t = new Date(effectiveFrom)
  if (Number.isNaN(t.getTime())) return 0
  return Math.max(0, Math.round((startOfDay(now) - startOfDay(t)) / 86_400_000))
}

/** A rate is stale when it was not set today. Bullion moves daily; quoting yesterday's rate loses money. */
export function isStaleRate(r: MetalRate | undefined, now = new Date()): boolean {
  return !!r && rateAgeDays(r.effectiveFrom, now) > 0
}

// ---------- Estimate formula ----------

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
export const round3 = (n: number) => Math.round((n + Number.EPSILON) * 1000) / 1000

export interface EstimateLineInput {
  grossWeight: number
  stoneWeight: number
  ratePerGram: number
  makingType: MakingChargeType
  makingValue: number
}

export interface EstimateLine {
  netWeight: number
  metalValue: number
  making: number
  total: number
  /** Set when the weights do not make sense; the line is then left out of the totals. */
  problem: string | null
}

export function estimateLine(i: EstimateLineInput): EstimateLine {
  const gross = n(i.grossWeight)
  const stone = n(i.stoneWeight)
  let problem: string | null = null
  if (gross > 0 && stone >= gross) problem = 'Stone weight must be less than gross weight'
  if (gross < 0 || stone < 0) problem = 'Weights cannot be negative'
  const netWeight = problem ? 0 : round3(gross - stone)
  const metalValue = round2(netWeight * n(i.ratePerGram))
  const making = round2(
    i.makingType === 'PERCENTAGE'
      ? (metalValue * n(i.makingValue)) / 100
      : i.makingType === 'PER_GRAM'
        ? netWeight * n(i.makingValue)
        : n(i.makingValue),
  )
  const total = problem ? 0 : round2(metalValue + making)
  return { netWeight, metalValue, making: problem ? 0 : making, total, problem }
}

export interface EstimateTotals {
  grossWeight: number
  netWeight: number
  metalValue: number
  making: number
  subtotal: number
  discount: number
  taxable: number
  /** GST on metal value (after its share of the discount). */
  gstGoods: number
  /** GST on making (after its share of the discount). */
  gstMaking: number
  gst: number
  invoiceTotal: number
}

/**
 * Taxable = metal + making − discount. The discount is spread across metal and making in
 * proportion so each tax line is charged on its own discounted base.
 */
export function estimateTotals(
  lines: (EstimateLine & { grossWeight: number })[],
  opts: { discount: number; gstGoodsPercent: number; gstMakingPercent: number },
): EstimateTotals {
  const ok = lines.filter((l) => !l.problem)
  const sum = (f: (l: EstimateLine & { grossWeight: number }) => number) => round2(ok.reduce((a, l) => a + f(l), 0))
  const metalValue = sum((l) => l.metalValue)
  const making = sum((l) => l.making)
  const subtotal = round2(metalValue + making)
  const discount = round2(Math.min(Math.max(0, n(opts.discount)), subtotal))
  const goods = metalValue
  const share = subtotal > 0 ? discount / subtotal : 0
  const goodsBase = goods * (1 - share)
  const makingBase = making * (1 - share)
  const gstGoods = round2((goodsBase * n(opts.gstGoodsPercent)) / 100)
  const gstMaking = round2((makingBase * n(opts.gstMakingPercent)) / 100)
  const taxable = round2(subtotal - discount)
  const gst = round2(gstGoods + gstMaking)
  const invoiceTotal = round2(taxable + gst)
  return {
    grossWeight: round3(ok.reduce((a, l) => a + n(l.grossWeight), 0)),
    netWeight: round3(ok.reduce((a, l) => a + l.netWeight, 0)),
    metalValue,
    making,
    subtotal,
    discount,
    taxable,
    gstGoods,
    gstMaking,
    gst,
    invoiceTotal,
  }
}

/** Parse a form value; blanks and junk count as 0. */
export function n(v: number | string | null | undefined): number {
  const x = typeof v === 'number' ? v : Number(v)
  return Number.isFinite(x) ? x : 0
}

/** HUID: six-character alphanumeric hallmark ID. */
export const HUID_RE = /^[A-Z0-9]{6}$/
