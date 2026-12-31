import { useState } from 'react'
import { Area, AreaChart, CartesianGrid, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useSettings } from '../../stores/settings'
import { count, daysAgoIso, moneyWhole, todayIso, weight } from '../../utils/format'
import { useStockValue, useTrend, type Range } from '../../utils/insights'
import { EmptyState, ErrorState, Spinner } from '../ui'
import { Card, Segments } from './bits'

const compact = new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 })
const RANGES: { id: Range; text: string }[] = [
  { id: 'today', text: 'Today' },
  { id: 'week', text: 'This week' },
  { id: 'month', text: 'This month' },
  { id: 'year', text: 'This year' },
  { id: 'custom', text: 'Custom' },
]
const SERIES = [
  { key: 'revenue', text: 'Revenue', color: 'var(--chart-1)' },
  { key: 'profit', text: 'Profit (est.)', color: 'var(--chart-2)' },
  { key: 'sales', text: 'Sales with tax', color: 'var(--chart-4)' },
  { key: 'expenses', text: 'Expenses (demo)', color: 'var(--chart-3)' },
] as const
type SeriesKey = (typeof SERIES)[number]['key']

const TOOLTIP = {
  borderRadius: 14,
  border: '1px solid var(--color-line)',
  background: 'var(--color-surface)',
  color: 'var(--color-ink)',
  boxShadow: 'var(--shadow-lift)',
  fontSize: 12,
}

export function SalesChart({ className }: { className?: string }) {
  const [range, setRange] = useState<Range>('month')
  const [custom, setCustom] = useState({ from: daysAgoIso(29), to: todayIso() })
  const [hidden, setHidden] = useState<SeriesKey[]>(['sales'])
  const margin = useSettings((s) => s.marginPercent)
  const t = useTrend(range, custom)

  return (
    <Card
      className={className}
      title="Sales analytics"
      note={`Revenue is after refunds and includes GST. Profit assumes a ${margin}% margin before GST.`}
      action={<Segments label="Period" options={RANGES} value={range} onPick={setRange} />}
    >
      {range === 'custom' && (
        <div className="flex flex-wrap items-center gap-2 px-6 pb-3 text-sm">
          <input type="date" aria-label="From" className="input w-auto" max={custom.to} value={custom.from} onChange={(e) => setCustom((c) => ({ ...c, from: e.target.value }))} />
          <span className="text-ink-soft">to</span>
          <input type="date" aria-label="To" className="input w-auto" max={todayIso()} value={custom.to} onChange={(e) => setCustom((c) => ({ ...c, to: e.target.value }))} />
          {!t.valid && <span className="text-xs text-ruby">Choose a range of up to one year.</span>}
        </div>
      )}
      <div className="flex flex-wrap gap-x-4 gap-y-1 px-6">
        {SERIES.map((s) => {
          const off = hidden.includes(s.key)
          return (
            <button
              key={s.key}
              type="button"
              aria-pressed={!off}
              onClick={() => setHidden((h) => (off ? h.filter((k) => k !== s.key) : [...h, s.key]))}
              className={`flex items-center gap-2 py-1 text-xs ${off ? 'text-ink-soft line-through' : ''}`}
            >
              <span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color, opacity: off ? 0.35 : 1 }} aria-hidden="true" />
              {s.text}
            </button>
          )
        })}
      </div>
      <div className="h-80 px-2 pt-3 pb-4 sm:px-4">
        {t.isLoading ? (
          <Spinner label="Drawing the chart…" />
        ) : t.error ? (
          <ErrorState error={t.error} onRetry={t.refetch} />
        ) : t.points.length === 0 ? (
          <EmptyState title="No sales in this period" />
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={t.points} margin={{ top: 8, right: 12, left: 0, bottom: 0 }}>
              <defs>
                {SERIES.map((s) => (
                  <linearGradient key={s.key} id={`fill-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor={s.color} stopOpacity={s.key === 'revenue' ? 0.3 : 0.12} />
                    <stop offset="1" stopColor={s.color} stopOpacity={0} />
                  </linearGradient>
                ))}
              </defs>
              <CartesianGrid vertical={false} stroke="var(--color-line)" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} minTickGap={28} tick={{ fill: 'var(--color-ink-soft)', fontSize: 11 }} />
              <YAxis tickLine={false} axisLine={false} width={54} tick={{ fill: 'var(--color-ink-soft)', fontSize: 11 }} tickFormatter={(v: number) => compact.format(v)} />
              <Tooltip
                contentStyle={TOOLTIP}
                cursor={{ stroke: 'var(--color-gold-bright)', strokeWidth: 1 }}
                formatter={(v, name) => [moneyWhole(Number(v)), SERIES.find((s) => s.key === name)?.text ?? String(name)]}
              />
              {SERIES.filter((s) => !hidden.includes(s.key)).map((s) => (
                <Area
                  key={s.key}
                  type="monotone"
                  dataKey={s.key}
                  stroke={s.color}
                  strokeWidth={2}
                  fill={`url(#fill-${s.key})`}
                  animationDuration={700}
                  dot={t.points.length === 1}
                  activeDot={{ r: 4, stroke: 'var(--color-surface)', strokeWidth: 2 }}
                />
              ))}
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>
    </Card>
  )
}

const HUES = ['var(--chart-1)', 'var(--chart-2)', 'var(--chart-3)', 'var(--chart-5)', 'var(--chart-4)', 'var(--chart-6)']

export function StockDonut({ className }: { className?: string }) {
  const stock = useStockValue()
  const [at, setAt] = useState<number | null>(null)
  const shown = at === null ? null : stock.slices[at]
  return (
    <Card className={className} title="Inventory by collection" note="Metal value at today's rates">
      {stock.isLoading ? (
        <Spinner />
      ) : stock.error ? (
        <ErrorState error={stock.error} onRetry={stock.refetch} />
      ) : stock.slices.length === 0 ? (
        <EmptyState title="No stock yet">Add opening stock from Inventory.</EmptyState>
      ) : (
        <div className="px-6 pb-6">
          <div className="relative mx-auto h-52 max-w-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={stock.slices} dataKey="value" nameKey="name" innerRadius="72%" outerRadius="96%" paddingAngle={2} cornerRadius={5} stroke="none" animationDuration={800} onMouseEnter={(_, i) => setAt(i)} onMouseLeave={() => setAt(null)}>
                  {stock.slices.map((s, i) => (
                    <Cell key={s.name} fill={HUES[i % HUES.length]} opacity={at === null || at === i ? 1 : 0.35} />
                  ))}
                </Pie>
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-xs text-ink-soft">{shown?.name ?? 'All stock'}</span>
              <span className="font-display text-[1.6rem] leading-tight font-semibold text-brand">₹{compact.format(shown?.value ?? stock.value)}</span>
              <span className="text-xs text-ink-soft">{count(shown?.units ?? stock.units)} pieces</span>
            </div>
          </div>
          <ul className="mt-4 space-y-1">
            {stock.slices.map((s, i) => (
              <li key={s.name} onMouseEnter={() => setAt(i)} onMouseLeave={() => setAt(null)} className={`flex items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm transition-colors ${at === i ? 'bg-ivory' : ''}`}>
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: HUES[i % HUES.length] }} aria-hidden="true" />
                <span className="flex-1">{s.name}</span>
                <span className="text-xs text-ink-soft tabular-nums">{weight(s.weight)}</span>
                <span className="w-16 text-right font-medium tabular-nums">₹{compact.format(s.value)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Card>
  )
}
