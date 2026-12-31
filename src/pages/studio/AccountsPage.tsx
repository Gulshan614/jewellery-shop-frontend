import { useQuery } from '@tanstack/react-query'
import { Download } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { reportsApi } from '../../api/admin'
import { paymentsApi } from '../../api/sales'
import { ErrorState, PageHeader, Section, Spinner } from '../../components/ui'
import { useSettings } from '../../stores/settings'
import { useStudio } from '../../stores/studio'
import { downloadCsv } from '../../utils/csv'
import { moneyWhole, todayIso } from '../../utils/format'
import { beforeTax, useStockValue } from '../../utils/insights'
import { DemoNote } from './DemoNote'

/** Month at a glance: profit and loss, tax collected, and who owes whom. */
export function AccountsPage() {
  const [month, setMonth] = useState(() => todayIso().slice(0, 7))
  const margin = useSettings((s) => s.marginPercent)
  const expenses = useStudio((s) => s.expenses)
  const purchases = useStudio((s) => s.purchases)
  const stock = useStockValue()
  const from = `${month}-01`
  const [y, m] = month.split('-').map(Number)
  const last = `${month}-${String(new Date(y, m, 0).getDate()).padStart(2, '0')}`
  const to = last > todayIso() ? todayIso() : last
  const sales = useQuery({ queryKey: ['reports', 'sales', from, to], queryFn: () => reportsApi.sales(from, to), enabled: from <= to })
  const pending = useQuery({ queryKey: ['payments', 'pending'], queryFn: paymentsApi.pending })

  const t = sales.data?.totals
  const revenue = t?.netAmount ?? 0
  const income = t ? beforeTax(t) : 0
  const cost = income * (1 - margin / 100)
  const spent = expenses.filter((e) => e.date.startsWith(month)).reduce((s, e) => s + e.amount, 0)
  const byCategory = [...new Set(expenses.filter((e) => e.date.startsWith(month)).map((e) => e.category))].map(
    (c) => [c, expenses.filter((e) => e.category === c && e.date.startsWith(month)).reduce((s, e) => s + e.amount, 0)] as const,
  )
  const receivable = (pending.data ?? []).reduce((s, p) => s + p.amount, 0)
  const payable = purchases.reduce((s, p) => s + p.amount - p.paid, 0)
  const lines: [string, number, 'plain' | 'less' | 'sum'][] = [
    ['Revenue after refunds', revenue, 'plain'],
    ['GST to pass on', revenue - income, 'less'],
    [`Cost of goods (assumes a ${margin}% margin)`, cost, 'less'],
    ['Gross profit', income - cost, 'sum'],
    ...byCategory.map(([c, v]) => [c, v, 'less'] as [string, number, 'less']),
    ['Net profit (estimate)', income - cost - spent, 'sum'],
  ]

  return (
    <>
      <PageHeader
        title="Accounts"
        description="Profit and loss for one month, with tax and balances."
        actions={
          <>
            <input type="month" className="input w-auto" aria-label="Month" max={todayIso().slice(0, 7)} value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} />
            <button type="button" className="btn btn-secondary" disabled={!t} onClick={() => downloadCsv(`profit-and-loss-${month}`, ['Line', 'Amount'], [...lines.map(([k, v, kind]) => [k, Math.round(kind === 'less' ? -v : v)]), ['Tax billed', t?.taxAmount ?? 0]])}>
              <Download className="h-4 w-4" aria-hidden="true" /> Export
            </button>
          </>
        }
      />
      <DemoNote>Revenue, tax and stock come from your sales records. Cost is estimated from the margin in Settings, and expenses and supplier balances come from the demo modules in this browser.</DemoNote>
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <Section title="Profit and loss">
          {sales.isLoading ? (
            <Spinner />
          ) : sales.error ? (
            <ErrorState error={sales.error} onRetry={sales.refetch} />
          ) : (
            <dl className="px-6 py-3">
              {lines.map(([k, v, kind]) => (
                <div key={k} className={`flex items-baseline justify-between gap-4 py-2.5 ${kind === 'sum' ? 'border-y border-line font-semibold' : ''}`}>
                  <dt className={kind === 'less' ? 'text-ink-soft' : ''}>{k}</dt>
                  <dd className={`whitespace-nowrap lining-nums tabular-nums ${kind === 'sum' ? `font-display text-2xl ${v < 0 ? 'text-ruby' : 'text-brand'}` : ''}`}>
                    {kind === 'less' ? '− ' : ''}
                    {moneyWhole(v)}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </Section>
        <div className="space-y-6">
          <Section title="GST">
            <Balance k="Tax billed this month" v={t?.taxAmount} note="From orders, as calculated by the server" to="/reports" />
          </Section>
          <Section title="Balances today">
            <Balance k="Payments to confirm" v={receivable} note="Recorded at the counter" to="/payments" />
            <Balance k="Owed to suppliers" v={payable} note="Sample data" to="/purchases" />
            <Balance k="Stock at metal value" v={stock.value} note="At today's rates" to="/inventory" />
          </Section>
        </div>
      </div>
    </>
  )
}

function Balance({ k, v, note, to }: { k: string; v?: number; note: string; to: string }) {
  return (
    <Link to={to} className="flex items-center justify-between gap-4 px-6 py-4 transition-colors hover:bg-gold-wash/40">
      <span>
        <span className="block text-sm">{k}</span>
        <span className="text-xs text-ink-soft">{note}</span>
      </span>
      <span className="font-display text-2xl font-semibold text-brand">{moneyWhole(v)}</span>
    </Link>
  )
}
