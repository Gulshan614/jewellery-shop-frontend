import { useQuery } from '@tanstack/react-query'
import { useMemo } from 'react'
import { reportsApi } from '../api/admin'
import { ordersApi } from '../api/sales'
import { useAuth } from '../auth/AuthContext'
import { useSettings } from '../stores/settings'
import { useStudio } from '../stores/studio'
import type { DailySales, SalesSummary } from '../types/api'
import { SALE_STATUSES } from '../types/enums'
import { daysAgoIso, todayIso } from './format'
import { useActiveProducts, useCurrentRates } from './hooks'
import { collectionOf, COLLECTIONS, type Collection } from './pricing'

/** % change, or null when there is nothing to compare against. */
export function change(now: number, before: number): number | null {
  return before > 0 ? ((now - before) / before) * 100 : null
}

const sum = (days: DailySales[]) => days.reduce((s, d) => s + d.summary.netAmount, 0)

/** Sales after refunds without the GST in them. The shop only passes GST on, so a profit margin must not count it. */
export const beforeTax = (s: SalesSummary) => (s.totalAmount > 0 ? s.netAmount * (1 - s.taxAmount / s.totalAmount) : 0)
const sumBeforeTax = (days: DailySales[]) => days.reduce((s, d) => s + beforeTax(d.summary), 0)

/** The first day of last month, as yyyy-MM-dd. */
function lastMonthStart() {
  const d = new Date()
  return `${d.getMonth() === 0 ? d.getFullYear() - 1 : d.getFullYear()}-${String(d.getMonth() === 0 ? 12 : d.getMonth()).padStart(2, '0')}-01`
}

/** Headline sales figures, all from one report call. Admin only, like the backend endpoint. */
export function useSalesPulse() {
  const { isAdmin } = useAuth()
  const from = lastMonthStart()
  const to = todayIso()
  const q = useQuery({ queryKey: ['reports', 'sales', from, to], queryFn: () => reportsApi.sales(from, to), enabled: isAdmin, staleTime: 60_000 })
  const data = useMemo(() => {
    const days = q.data?.days
    if (!days) return null
    const byDate = new Map(days.map((d) => [d.date, d]))
    const month = to.slice(0, 7)
    const dayOfMonth = to.slice(8)
    const thisMonth = days.filter((d) => d.date.startsWith(month))
    const lastMonth = days.filter((d) => d.date.startsWith(from.slice(0, 7)) && d.date.slice(8) <= dayOfMonth)
    return {
      today: byDate.get(to)?.summary.netAmount ?? 0,
      ordersToday: byDate.get(to)?.summary.orderCount ?? 0,
      yesterday: byDate.get(daysAgoIso(1))?.summary.netAmount ?? 0,
      month: sum(thisMonth),
      monthBeforeTax: sumBeforeTax(thisMonth),
      lastMonth: sum(lastMonth),
      fortnight: Array.from({ length: 14 }, (_, i) => byDate.get(daysAgoIso(13 - i))?.summary.netAmount ?? 0),
      monthTrend: thisMonth.reduce<number[]>((acc, d) => [...acc, (acc.at(-1) ?? 0) + d.summary.netAmount], []),
    }
  }, [q.data, from, to])
  return { ...q, pulse: data }
}

export interface StockSlice {
  name: Collection
  value: number
  weight: number
  units: number
}

/** Stock valued at today's metal rates (metal only, no making charges), split by collection. */
export function useStockValue() {
  const { isAdmin } = useAuth()
  const stock = useQuery({ queryKey: ['reports', 'inventory', false], queryFn: () => reportsApi.inventory(), enabled: isAdmin, staleTime: 60_000 })
  const products = useActiveProducts()
  const { byPurity } = useCurrentRates()
  const result = useMemo(() => {
    const slices = new Map<Collection, StockSlice>(COLLECTIONS.map((name) => [name, { name, value: 0, weight: 0, units: 0 }]))
    for (const i of stock.data?.items ?? []) {
      const p = products.byId.get(i.productId)
      if (!p || i.availableQuantity <= 0) continue
      const s = slices.get(collectionOf(p))!
      s.units += i.availableQuantity
      s.weight += p.netWeight * i.availableQuantity
      s.value += p.netWeight * i.availableQuantity * (byPurity.get(p.purity)?.ratePerGram ?? 0)
    }
    const list = [...slices.values()].filter((s) => s.units > 0)
    return {
      slices: list,
      value: list.reduce((a, s) => a + s.value, 0),
      weight: list.reduce((a, s) => a + s.weight, 0),
      units: list.reduce((a, s) => a + s.units, 0),
    }
  }, [stock.data, products.byId, byPurity])
  const stockById = useMemo(() => new Map((stock.data?.items ?? []).map((i) => [i.productId, i.availableQuantity])), [stock.data])
  return { ...result, stockById, isLoading: stock.isLoading || products.isLoading, error: stock.error ?? products.error, refetch: stock.refetch }
}

export type Range = 'today' | 'week' | 'month' | 'year' | 'custom'
export interface TrendPoint {
  label: string
  revenue: number
  profit: number
  sales: number
  expenses: number
}

function rangeDates(range: Range, custom: { from: string; to: string }) {
  const to = todayIso()
  if (range === 'week') return { from: daysAgoIso(6), to }
  if (range === 'month') return { from: `${to.slice(0, 7)}-01`, to }
  if (range === 'year') return { from: `${to.slice(0, 4)}-01-01`, to }
  if (range === 'custom') return custom
  return { from: to, to }
}

/**
 * Points for the sales chart. Revenue (after refunds) and sales (billed, with tax) are the backend's;
 * profit applies the margin set in Settings to revenue before GST; expenses come from the demo Expenses page.
 */
export function useTrend(range: Range, custom: { from: string; to: string }) {
  const { from, to } = rangeDates(range, custom)
  const margin = useSettings((s) => s.marginPercent) / 100
  const expenses = useStudio((s) => s.expenses)
  const valid = !!from && !!to && from <= to && (Date.parse(to) - Date.parse(from)) / 86_400_000 <= 365
  const today = range === 'today'
  const report = useQuery({
    queryKey: ['reports', 'sales', from, to],
    queryFn: () => reportsApi.sales(from, to),
    enabled: valid && !today,
    staleTime: 60_000,
  })
  const orders = useQuery({
    queryKey: ['orders', 'search', 'latest-100'],
    queryFn: () => ordersApi.search({ page: 0, size: 100 }),
    enabled: today,
    staleTime: 60_000,
  })

  const points = useMemo<TrendPoint[]>(() => {
    const spent = (match: (date: string) => boolean) => expenses.filter((e) => match(e.date)).reduce((s, e) => s + e.amount, 0)
    if (today) {
      const list = (orders.data?.items ?? []).filter(
        (o) => new Date(o.createdAt).toDateString() === new Date().toDateString() && SALE_STATUSES.includes(o.orderStatus),
      )
      const last = new Date().getHours()
      const first = Math.min(9, last, ...list.map((o) => new Date(o.createdAt).getHours()))
      return Array.from({ length: last - first + 1 }, (_, i) => {
        const h = first + i
        const mine = list.filter((o) => new Date(o.createdAt).getHours() === h)
        const kept = mine.filter((o) => o.paymentStatus !== 'REFUNDED')
        return {
          label: new Date(2000, 0, 1, h).toLocaleTimeString('en-IN', { hour: 'numeric' }),
          revenue: kept.reduce((s, o) => s + o.totalAmount, 0),
          profit: kept.reduce((s, o) => s + o.totalAmount - o.taxAmount, 0) * margin,
          sales: mine.reduce((s, o) => s + o.totalAmount, 0),
          expenses: 0,
        }
      })
    }
    const days = report.data?.days ?? []
    const point = (text: string, set: DailySales[], cost: number): TrendPoint => ({
      label: text,
      revenue: sum(set),
      profit: sumBeforeTax(set) * margin,
      sales: set.reduce((s, d) => s + d.summary.totalAmount, 0),
      expenses: cost,
    })
    if (days.length > 62) {
      const months = [...new Set(days.map((d) => d.date.slice(0, 7)))]
      return months.map((m) =>
        point(
          new Date(`${m}-01T00:00:00`).toLocaleDateString('en-IN', { month: 'short' }),
          days.filter((d) => d.date.startsWith(m)),
          spent((d) => d.startsWith(m)),
        ),
      )
    }
    return days.map((d) =>
      point(new Date(`${d.date}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }), [d], spent((x) => x === d.date)),
    )
  }, [today, orders.data, report.data, expenses, margin])

  const q = today ? orders : report
  return { points, valid, isLoading: q.isLoading, error: q.error, refetch: q.refetch }
}
