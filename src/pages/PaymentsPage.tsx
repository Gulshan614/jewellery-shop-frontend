import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { paymentsApi } from '../api/sales'
import { PaymentActions } from '../components/PaymentActions'
import {
  EmptyState,
  EnumOptions,
  ErrorState,
  PageHeader,
  Pagination,
  Section,
  Spinner,
  StatusBadge,
  Tabs,
} from '../components/ui'
import { PAYMENT_METHODS, label, type PaymentMethod } from '../types/enums'
import { dateTime, money } from '../utils/format'
import { pageArray } from '../utils/page'

export function PaymentsPage() {
  const [tab, setTab] = useState<'pending' | 'all'>('pending')
  const [method, setMethod] = useState<PaymentMethod | ''>('')
  const [page, setPage] = useState(0)
  const payments = useQuery({
    queryKey: ['payments', tab],
    queryFn: tab === 'pending' ? paymentsApi.pending : paymentsApi.list,
  })

  const filtered = useMemo(
    () =>
      (payments.data ?? [])
        .filter((p) => !method || p.paymentMethod === method)
        .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1)),
    [payments.data, method],
  )
  const paged = pageArray(filtered, page, 25)

  return (
    <>
      <PageHeader
        title="Payments"
        description="Payments are recorded as pending, then confirmed once the money is in. Payments are recorded from an invoice."
      />
      <Tabs
        value={tab}
        onChange={(t) => {
          setTab(t)
          setPage(0)
        }}
        options={[
          { value: 'pending', label: 'Waiting for confirmation' },
          { value: 'all', label: 'All payments' },
        ]}
      />
      <Section>
        <div className="border-b border-line p-4">
          <select
            className="input max-w-xs"
            aria-label="Method"
            value={method}
            onChange={(e) => {
              setMethod(e.target.value as PaymentMethod | '')
              setPage(0)
            }}
          >
            <EnumOptions values={PAYMENT_METHODS} any="All methods" />
          </select>
        </div>
        {payments.isLoading ? (
          <Spinner />
        ) : payments.error ? (
          <ErrorState error={payments.error} onRetry={payments.refetch} />
        ) : paged.items.length === 0 ? (
          <EmptyState title={tab === 'pending' ? 'Nothing waiting for confirmation' : 'No payments yet'}>
            {tab === 'pending' ? 'Every recorded payment has been confirmed, failed or cancelled.' : 'Open an invoice to take a payment.'}
          </EmptyState>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Recorded</th>
                    <th>Invoice</th>
                    <th>Method</th>
                    <th>Reference</th>
                    <th>Status</th>
                    <th className="num">Amount</th>
                    <th className="num">Refunded</th>
                    <th />
                  </tr>
                </thead>
                <tbody className="stagger-rows">
                  {paged.items.map((p) => (
                    <tr key={p.id}>
                      <td className="whitespace-nowrap">
                        {dateTime(p.createdAt)}
                        <span className="block text-xs text-ink-soft">{p.createdBy}</span>
                      </td>
                      <td>
                        <Link to={`/invoices/${p.invoiceId}`} className="underline-offset-4 hover:underline">
                          Invoice #{p.invoiceId}
                        </Link>
                      </td>
                      <td>{label(p.paymentMethod)}</td>
                      <td className="text-ink-soft">{p.externalReference || '—'}</td>
                      <td>
                        <StatusBadge value={p.status} />
                        {p.test && <span className="ml-1 text-xs text-amber">test</span>}
                      </td>
                      <td className="num font-medium">{money(p.amount)}</td>
                      <td className="num text-ink-soft" title={p.refundReason ?? ''}>
                        {p.refundedAmount ? money(p.refundedAmount) : '—'}
                      </td>
                      <td>
                        <PaymentActions payment={p} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination {...paged} onChange={setPage} />
          </>
        )}
      </Section>
    </>
  )
}
