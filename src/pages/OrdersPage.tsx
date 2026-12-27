import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { errorMessage } from '../api/errors'
import { ordersApi } from '../api/sales'
import {
  EmptyState,
  EnumOptions,
  ErrorState,
  PageHeader,
  Pagination,
  Section,
  Spinner,
  StatusBadge,
} from '../components/ui'
import { ORDER_STATUSES, type OrderStatus } from '../types/enums'
import { dateTime, money } from '../utils/format'
import { useCustomers } from '../utils/hooks'

export function OrdersPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const status = (params.get('status') ?? '') as OrderStatus | ''
  const customerId = params.get('customerId') ? Number(params.get('customerId')) : ''
  const page = Number(params.get('page') ?? 0)
  const customers = useCustomers()
  const [lookup, setLookup] = useState('')
  const [lookupError, setLookupError] = useState<string | null>(null)

  const orders = useQuery({
    queryKey: ['orders', 'search', { status, customerId, page }],
    queryFn: () => ordersApi.search({ status, customerId, page, size: 20 }),
    placeholderData: keepPreviousData,
  })

  const update = (patch: Record<string, string>) => {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(patch)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    if (!('page' in patch)) next.delete('page')
    setParams(next, { replace: true })
  }

  const findByNumber = async (e: React.FormEvent) => {
    e.preventDefault()
    const n = lookup.trim()
    if (!n) return
    setLookupError(null)
    try {
      const o = await ordersApi.byNumber(n)
      navigate(`/orders/${o.id}`)
    } catch (err) {
      setLookupError(errorMessage(err))
    }
  }

  return (
    <>
      <PageHeader
        title="Orders"
        description="Newest first. Open an order to move it along, bill it and take payment."
        actions={
          <Link to="/orders/new" className="btn btn-primary">
            New order
          </Link>
        }
      />
      <Section>
        <div className="grid gap-3 border-b border-line p-4 md:grid-cols-[1fr_1fr_1.2fr]">
          <select
            className="input"
            aria-label="Status"
            value={status}
            onChange={(e) => update({ status: e.target.value })}
          >
            <EnumOptions values={ORDER_STATUSES} any="All statuses" />
          </select>
          <select
            className="input"
            aria-label="Customer"
            value={customerId}
            onChange={(e) => update({ customerId: e.target.value })}
          >
            <option value="">All customers</option>
            {(customers.data ?? [])
              .slice()
              .sort((a, b) => a.name.localeCompare(b.name))
              .map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name} · {c.phone}
                </option>
              ))}
          </select>
          <form onSubmit={findByNumber} className="flex gap-2">
            <input
              className="input"
              placeholder="Go to order number"
              aria-label="Order number"
              value={lookup}
              onChange={(e) => setLookup(e.target.value)}
            />
            <button className="btn btn-secondary">Open</button>
          </form>
          {lookupError && <p className="text-sm text-ruby md:col-start-3">{lookupError}</p>}
        </div>
        {orders.isLoading ? (
          <Spinner />
        ) : orders.error ? (
          <ErrorState error={orders.error} onRetry={orders.refetch} />
        ) : !orders.data?.items.length ? (
          <EmptyState title="No orders match these filters">Clear the filters or start a new order.</EmptyState>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th>Date</th>
                    <th className="num">Items</th>
                    <th>Status</th>
                    <th>Payment</th>
                    <th className="num">Total</th>
                  </tr>
                </thead>
                <tbody className="stagger-rows">
                  {orders.data.items.map((o) => {
                    const c = customers.byId.get(o.customerId)
                    return (
                      <tr key={o.id} data-clickable="true" onClick={() => navigate(`/orders/${o.id}`)}>
                        <td className="whitespace-nowrap font-medium">{o.orderNumber}</td>
                        <td>
                          {c?.name ?? `Customer #${o.customerId}`}
                          {c && <span className="block text-xs text-ink-soft">{c.phone}</span>}
                        </td>
                        <td className="whitespace-nowrap text-ink-soft">{dateTime(o.createdAt)}</td>
                        <td className="num">{o.items.reduce((n, i) => n + i.quantity, 0)}</td>
                        <td>
                          <StatusBadge value={o.orderStatus} />
                        </td>
                        <td>
                          <StatusBadge value={o.paymentStatus} />
                        </td>
                        <td className="num font-medium">{money(o.totalAmount)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <Pagination {...orders.data} onChange={(p) => update({ page: String(p) })} />
          </>
        )}
      </Section>
    </>
  )
}
