import { SalesChart } from '../components/dashboard/Charts'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from 'recharts'
import { reportsApi } from '../api/admin'
import { Badge, EmptyState, ErrorState, PageHeader, Section, Spinner, Tabs } from '../components/ui'
import type { SalesSummary } from '../types/api'
import { count, dateOnly, daysAgoIso, money, moneyWhole, todayIso, weight } from '../utils/format'

// Single-series charts: one validated hue each (no legend needed; the title names the series).
const SALES_HUE = 'var(--chart-1)'
const PRODUCT_HUE = 'var(--chart-2)'
const GRID = 'var(--color-line)'
const AXIS_TEXT = 'var(--color-ink-soft)'

const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 })

const PRESETS = [
  { days: 6, text: 'Last 7 days' },
  { days: 29, text: 'Last 30 days' },
  { days: 89, text: 'Last 90 days' },
]

export function ReportsPage() {
  const [from, setFrom] = useState(daysAgoIso(29))
  const [to, setTo] = useState(todayIso())
  const today = todayIso()
  const invalid =
    from > to
      ? 'The start date must be on or before the end date.'
      : to > today
        ? 'Dates cannot be in the future.'
        : (new Date(to).getTime() - new Date(from).getTime()) / 86_400_000 > 365
          ? 'Pick a range of 366 days or less.'
          : null

  return (
    <>
      <PageHeader title="Sales reports" description="Sales are counted from orders, net of refunds. Dates use India time." />

      <SalesChart className="mb-8" />

      <div className="mb-6 flex flex-wrap items-end gap-3">
        <div>
          <label className="label" htmlFor="from">
            From
          </label>
          <input id="from" type="date" className="input" max={today} value={from} onChange={(e) => setFrom(e.target.value)} />
        </div>
        <div>
          <label className="label" htmlFor="to">
            To
          </label>
          <input id="to" type="date" className="input" max={today} value={to} onChange={(e) => setTo(e.target.value)} />
        </div>
        <div className="flex gap-1">
          {PRESETS.map((p) => {
            const active = from === daysAgoIso(p.days) && to === today
            return (
              <button
                key={p.days}
                className={`btn btn-sm ${active ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => {
                  setFrom(daysAgoIso(p.days))
                  setTo(today)
                }}
              >
                {p.text}
              </button>
            )
          })}
        </div>
      </div>

      {invalid ? (
        <p className="rounded-md bg-ruby-wash px-4 py-3 text-sm text-ruby">{invalid}</p>
      ) : (
        <div className="space-y-6">
          <SalesSection from={from} to={to} />
          <ProductSection from={from} to={to} />
        </div>
      )}
      <div className="mt-6">
        <InventorySection />
      </div>
    </>
  )
}

function Tiles({ s }: { s: SalesSummary }) {
  const tiles: [string, string, string?][] = [
    ['Net sales', money(s.netAmount), 'After refunds'],
    ['Orders', count(s.orderCount), s.cancelledCount ? `${s.cancelledCount} cancelled` : undefined],
    ['Gross sales', money(s.totalAmount), `Tax ${money(s.taxAmount)}`],
    ['Discounts given', money(s.discountAmount)],
    ['Refunds', money(s.refundedAmount), s.refundedCount ? `${s.refundedCount} orders` : undefined],
  ]
  return (
    <div className="grid grid-cols-2 border-b border-line sm:grid-cols-3 lg:grid-cols-5">
      {tiles.map(([k, v, sub], i) => (
        <div key={k} className={`px-4 py-4 ${i > 0 ? 'border-l border-line' : ''}`}>
          <p className="text-sm text-ink-soft">{k}</p>
          <p className={`mt-1 ${i === 0 ? 'font-display text-2xl text-brand' : 'text-lg font-semibold'}`}>{v}</p>
          {sub && <p className="text-xs text-ink-soft">{sub}</p>}
        </div>
      ))}
    </div>
  )
}

function ChartTip({ active, payload, label: l, render }: TooltipContentProps<number, string> & { render: (p: unknown) => React.ReactNode }) {
  if (!active || !payload?.length) return null
  return (
    <div className="rounded-md border border-line bg-surface px-3 py-2 text-sm shadow-md">
      {l !== undefined && <p className="mb-0.5 text-xs text-ink-soft">{String(l)}</p>}
      {render(payload[0].payload)}
    </div>
  )
}

function SalesSection({ from, to }: { from: string; to: string }) {
  const [view, setView] = useState<'chart' | 'table'>('chart')
  const q = useQuery({ queryKey: ['reports', 'sales', from, to], queryFn: () => reportsApi.sales(from, to) })
  const days = (q.data?.days ?? []).map((d) => ({ ...d.summary, date: d.date, day: dateOnly(d.date).slice(0, 6) }))

  return (
    <Section
      title="Net sales by day"
      actions={
        <Tabs
          value={view}
          onChange={setView}
          options={[
            { value: 'chart', label: 'Chart' },
            { value: 'table', label: 'Table' },
          ]}
        />
      }
    >
      {q.isLoading ? (
        <Spinner />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={q.refetch} />
      ) : (
        <>
          <Tiles s={q.data!.totals} />
          {view === 'chart' ? (
            <div className="h-72 px-2 py-4">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={days} margin={{ top: 8, right: 12, bottom: 0, left: 0 }} barCategoryGap={2}>
                  <CartesianGrid vertical={false} stroke={GRID} />
                  <XAxis
                    dataKey="day"
                    tick={{ fill: AXIS_TEXT, fontSize: 12 }}
                    tickLine={false}
                    axisLine={{ stroke: GRID }}
                    minTickGap={16}
                  />
                  <YAxis
                    tick={{ fill: AXIS_TEXT, fontSize: 12 }}
                    tickLine={false}
                    axisLine={false}
                    width={56}
                    tickFormatter={(v: number) => (v >= 10_000 ? `₹${compact.format(v)}` : `₹${v}`)}
                  />
                  <Tooltip
                    cursor={{ fill: 'var(--color-gold-wash)', opacity: 0.6 }}
                    content={(props) => (
                      <ChartTip
                        {...(props as TooltipContentProps<number, string>)}
                        render={(p) => {
                          const d = p as SalesSummary & { date: string }
                          return (
                            <>
                              <p className="font-semibold">{money(d.netAmount)}</p>
                              <p className="text-xs text-ink-soft">
                                {d.orderCount} orders · {dateOnly(d.date)}
                              </p>
                            </>
                          )
                        }}
                      />
                    )}
                  />
                  <Bar dataKey="netAmount" fill={SALES_HUE} radius={[4, 4, 0, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="max-h-96 overflow-auto">
              <table className="data-table">
                <thead className="sticky top-0 bg-surface">
                  <tr>
                    <th>Date</th>
                    <th className="num">Orders</th>
                    <th className="num">Gross</th>
                    <th className="num">Discount</th>
                    <th className="num">Tax</th>
                    <th className="num">Refunds</th>
                    <th className="num">Net</th>
                  </tr>
                </thead>
                <tbody>
                  {days.map((d) => (
                    <tr key={d.date}>
                      <td>{dateOnly(d.date)}</td>
                      <td className="num">{d.orderCount}</td>
                      <td className="num">{money(d.totalAmount)}</td>
                      <td className="num">{money(d.discountAmount)}</td>
                      <td className="num">{money(d.taxAmount)}</td>
                      <td className="num">{money(d.refundedAmount)}</td>
                      <td className="num font-medium">{money(d.netAmount)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </Section>
  )
}

function ProductSection({ from, to }: { from: string; to: string }) {
  const [limit, setLimit] = useState(10)
  const q = useQuery({
    queryKey: ['reports', 'products', from, to, limit],
    queryFn: () => reportsApi.productSales(from, to, limit),
  })
  const rows = q.data?.products ?? []
  return (
    <Section
      title="Best-selling products"
      actions={
        <select className="input w-auto py-1" aria-label="How many" value={limit} onChange={(e) => setLimit(Number(e.target.value))}>
          <option value={5}>Top 5</option>
          <option value={10}>Top 10</option>
          <option value={20}>Top 20</option>
        </select>
      }
    >
      {q.isLoading ? (
        <Spinner />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={q.refetch} />
      ) : rows.length === 0 ? (
        <EmptyState title="No sales in this range" />
      ) : (
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="px-2 py-4" style={{ height: Math.max(160, rows.length * 34 + 40) }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={rows} layout="vertical" margin={{ top: 0, right: 64, bottom: 0, left: 8 }} barCategoryGap={2}>
                <CartesianGrid horizontal={false} stroke={GRID} />
                <XAxis
                  type="number"
                  tick={{ fill: AXIS_TEXT, fontSize: 12 }}
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={(v: number) => (v >= 10_000 ? `₹${compact.format(v)}` : `₹${v}`)}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={130}
                  tick={{ fill: 'var(--color-ink)', fontSize: 12 }}
                  tickLine={false}
                  axisLine={{ stroke: GRID }}
                />
                <Tooltip
                  cursor={{ fill: 'var(--color-gold-wash)', opacity: 0.6 }}
                  content={(props) => (
                    <ChartTip
                      {...(props as TooltipContentProps<number, string>)}
                      render={(p) => {
                        const r = p as (typeof rows)[number]
                        return (
                          <>
                            <p className="font-semibold">{money(r.revenue)}</p>
                            <p className="text-xs text-ink-soft">
                              {r.quantitySold} sold · {weight(r.weightSold)}
                            </p>
                          </>
                        )
                      }}
                    />
                  )}
                />
                <Bar
                  dataKey="revenue"
                  fill={PRODUCT_HUE}
                  radius={[0, 4, 4, 0]}
                  maxBarSize={24}
                  label={{
                    position: 'right',
                    fill: 'var(--color-ink)',
                    fontSize: 12,
                    formatter: (v: unknown) => moneyWhole(Number(v)),
                  }}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <div className="overflow-x-auto lg:border-l lg:border-line">
            <table className="data-table">
              <thead>
                <tr>
                  <th className="num">#</th>
                  <th>Product</th>
                  <th className="num">Sold</th>
                  <th className="num">Weight</th>
                  <th className="num">Revenue</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.productId}>
                    <td className="num text-ink-soft">{r.rank}</td>
                    <td>
                      <p className="font-medium">{r.name}</p>
                      <p className="text-xs text-ink-soft">
                        {r.sku} · {r.category}
                      </p>
                    </td>
                    <td className="num">{r.quantitySold}</td>
                    <td className="num">{weight(r.weightSold)}</td>
                    <td className="num font-medium">{money(r.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </Section>
  )
}

function InventorySection() {
  const [lowOnly, setLowOnly] = useState(false)
  const q = useQuery({ queryKey: ['reports', 'inventory', lowOnly], queryFn: () => reportsApi.inventory(lowOnly) })
  return (
    <Section
      title="Stock on hand"
      actions={
        <label className="flex items-center gap-2 text-sm text-ink-soft">
          <input type="checkbox" className="accent-brand" checked={lowOnly} onChange={(e) => setLowOnly(e.target.checked)} />
          Low stock only
        </label>
      }
    >
      {q.isLoading ? (
        <Spinner />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={q.refetch} />
      ) : (
        <>
          <div className="grid grid-cols-3 border-b border-line">
            {(
              [
                ['Products tracked', count(q.data!.totalProducts)],
                ['Pieces in stock', count(q.data!.totalUnits)],
                ['Running low', count(q.data!.lowStockCount)],
              ] as const
            ).map(([k, v], i) => (
              <div key={k} className={`px-4 py-4 ${i > 0 ? 'border-l border-line' : ''}`}>
                <p className="text-sm text-ink-soft">{k}</p>
                <p className="mt-1 text-lg font-semibold">{v}</p>
              </div>
            ))}
          </div>
          {q.data!.items.length === 0 ? (
            <EmptyState title={lowOnly ? 'Nothing is running low' : 'No stock tracked yet'} />
          ) : (
            <div className="max-h-112 overflow-auto">
              <table className="data-table">
                <thead className="sticky top-0 bg-surface">
                  <tr>
                    <th>Product</th>
                    <th>Category</th>
                    <th className="num">In stock</th>
                    <th className="num">Reorder at</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {q.data!.items.map((s) => (
                    <tr key={s.productId}>
                      <td>
                        <p className="font-medium">{s.name}</p>
                        <p className="text-xs text-ink-soft">{s.sku}</p>
                      </td>
                      <td>{s.category}</td>
                      <td className="num font-medium">{s.availableQuantity}</td>
                      <td className="num text-ink-soft">{s.reorderLevel}</td>
                      <td>{s.lowStock ? <Badge tone="ruby">Low stock</Badge> : <Badge tone="leaf">OK</Badge>}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </Section>
  )
}
