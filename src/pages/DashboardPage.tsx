import { useQueries, useQuery } from '@tanstack/react-query'
import { Link, useNavigate } from 'react-router-dom'
import { reportsApi } from '../api/admin'
import { inventoryApi, productsApi } from '../api/catalog'
import { ordersApi, paymentsApi } from '../api/sales'
import { useAuth } from '../auth/AuthContext'
import { RateBoard } from '../components/RateBoard'
import { EmptyState, ErrorState, Section, Spinner, StatusBadge } from '../components/ui'
import { count, dateTime, money, todayIso } from '../utils/format'
import { useCustomers } from '../utils/hooks'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

export function DashboardPage() {
  const { session, isAdmin } = useAuth()
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })

  return (
    <>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-ink-soft">{today}</p>
          <h1 className="text-3xl text-velvet">
            {greeting()}, {session?.name.split(' ')[0]}
          </h1>
        </div>
        <div className="flex gap-2">
          <Link to="/customers" className="btn btn-secondary">
            Find customer
          </Link>
          <Link to="/orders/new" className="btn btn-primary">
            New order
          </Link>
        </div>
      </header>

      <RateBoard compact />

      {isAdmin && <TodaySales />}

      <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <RecentOrders />
        <div className="space-y-6">
          <PendingPayments />
          <LowStock />
        </div>
      </div>
    </>
  )
}

function TodaySales() {
  const q = useQuery({ queryKey: ['reports', 'daily', todayIso()], queryFn: () => reportsApi.dailySales(todayIso()) })
  if (q.isLoading || q.error || !q.data) return null
  const s = q.data.summary
  const items: [string, string][] = [
    ['Sales today', money(s.netAmount)],
    ['Orders today', count(s.orderCount)],
    ['Discounts', money(s.discountAmount)],
    ['Refunds', money(s.refundedAmount)],
  ]
  return (
    <div className="panel mt-6 grid grid-cols-2 md:grid-cols-4">
      {items.map(([k, v], i) => (
        <div key={k} className={`px-5 py-4 ${i % 2 ? 'border-l' : ''} ${i >= 2 ? 'border-t md:border-t-0' : ''} border-line md:border-l md:first:border-l-0`}>
          <p className="text-sm text-ink-soft">{k}</p>
          <p className={`mt-1 ${i === 0 ? 'font-display text-2xl text-velvet' : 'text-lg font-semibold'}`}>{v}</p>
        </div>
      ))}
    </div>
  )
}

function RecentOrders() {
  const navigate = useNavigate()
  const customers = useCustomers()
  const q = useQuery({ queryKey: ['orders', 'search', 'recent'], queryFn: () => ordersApi.search({ page: 0, size: 8 }) })
  return (
    <Section
      title="Latest orders"
      actions={
        <Link to="/orders" className="text-sm text-ink-soft underline-offset-4 hover:text-ink hover:underline">
          All orders
        </Link>
      }
    >
      {q.isLoading ? (
        <Spinner />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={q.refetch} />
      ) : !q.data?.items.length ? (
        <EmptyState title="No orders yet">Start the first order from a customer.</EmptyState>
      ) : (
        <div className="overflow-x-auto">
          <table className="data-table">
            <tbody>
              {q.data.items.map((o) => (
                <tr key={o.id} data-clickable="true" onClick={() => navigate(`/orders/${o.id}`)}>
                  <td>
                    <p className="font-medium">{customers.byId.get(o.customerId)?.name ?? `Customer #${o.customerId}`}</p>
                    <p className="text-xs text-ink-soft">
                      {o.orderNumber} · {dateTime(o.createdAt)}
                    </p>
                  </td>
                  <td>
                    <StatusBadge value={o.orderStatus} />
                  </td>
                  <td className="hidden sm:table-cell">
                    <StatusBadge value={o.paymentStatus} />
                  </td>
                  <td className="num font-medium">{money(o.totalAmount)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </Section>
  )
}

function PendingPayments() {
  const q = useQuery({ queryKey: ['payments', 'pending'], queryFn: paymentsApi.pending })
  const list = q.data ?? []
  const total = list.reduce((s, p) => s + p.amount, 0)
  return (
    <Section title="Payments to confirm">
      {q.isLoading ? (
        <Spinner />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={q.refetch} />
      ) : list.length === 0 ? (
        <p className="px-4 py-5 text-sm text-ink-soft">Nothing waiting. Every recorded payment is settled.</p>
      ) : (
        <div className="flex items-center justify-between gap-4 px-4 py-4">
          <div>
            <p className="text-lg font-semibold">{money(total)}</p>
            <p className="text-sm text-ink-soft">
              {list.length} payment{list.length > 1 ? 's' : ''} recorded but not confirmed
            </p>
          </div>
          <Link to="/payments" className="btn btn-secondary btn-sm">
            Review
          </Link>
        </div>
      )}
    </Section>
  )
}

function LowStock() {
  const q = useQuery({ queryKey: ['inventory', 'low-stock'], queryFn: inventoryApi.lowStock })
  const top = (q.data ?? []).slice(0, 6)
  const names = useQueries({
    queries: top.map((i) => ({ queryKey: ['products', i.productId], queryFn: () => productsApi.get(i.productId), staleTime: 60_000 })),
  })
  return (
    <Section
      title="Running low"
      actions={
        <Link to="/inventory" className="text-sm text-ink-soft underline-offset-4 hover:text-ink hover:underline">
          Inventory
        </Link>
      }
    >
      {q.isLoading ? (
        <Spinner />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={q.refetch} />
      ) : top.length === 0 ? (
        <p className="px-4 py-5 text-sm text-ink-soft">All tracked products are above their reorder level.</p>
      ) : (
        <ul className="divide-y divide-line">
          {top.map((inv, i) => (
            <li key={inv.productId} className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
              <span className="min-w-0 truncate">{names[i]?.data?.name ?? `Product #${inv.productId}`}</span>
              <span className={`whitespace-nowrap font-medium ${inv.availableQuantity === 0 ? 'text-ruby' : ''}`}>
                {inv.availableQuantity} left
                <span className="font-normal text-ink-soft"> / reorder at {inv.reorderLevel}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </Section>
  )
}
