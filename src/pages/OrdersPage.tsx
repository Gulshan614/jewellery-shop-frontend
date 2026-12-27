import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query'
import { ArrowRight, Search, X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { errorMessage } from '../api/errors'
import { ordersApi } from '../api/sales'
import { JewelBadge } from '../components/Jewel'
import { EmptyState, ErrorState, PageHeader, Pagination, Section, Spinner, StatusBadge } from '../components/ui'
import type { Customer, Order } from '../types/api'
import { ORDER_STATUS_NEXT, label, type OrderStatus } from '../types/enums'
import { friendlyDateTime, money } from '../utils/format'
import { useActiveProducts, useCustomers } from '../utils/hooks'

/** Tabs in the order a piece moves through the shop. */
const TABS: { value: OrderStatus | ''; text: string; needsAction?: boolean }[] = [
  { value: '', text: 'All' },
  { value: 'PENDING', text: 'Pending', needsAction: true },
  { value: 'CONFIRMED', text: 'Confirmed' },
  { value: 'IN_PROGRESS', text: 'In progress' },
  { value: 'READY_FOR_BILLING', text: 'Ready for billing', needsAction: true },
  { value: 'COMPLETED', text: 'Completed' },
  { value: 'DELIVERED', text: 'Delivered' },
  { value: 'CANCELLED', text: 'Cancelled' },
  { value: 'REJECTED', text: 'Rejected' },
]

/** Short label for the main forward step from each status (cancel/reject are not "next steps"). */
const NEXT_STEP: Partial<Record<OrderStatus, string>> = {
  PENDING: 'Confirm',
  CONFIRMED: 'Start work',
  IN_PROGRESS: 'Ready for billing',
  READY_FOR_BILLING: 'Bill and complete',
  COMPLETED: 'Mark delivered',
}

export function OrdersPage() {
  const navigate = useNavigate()
  const [params, setParams] = useSearchParams()
  const status = (params.get('status') ?? '') as OrderStatus | ''
  const customerId = params.get('customerId') ? Number(params.get('customerId')) : ''
  const page = Number(params.get('page') ?? 0)
  const customers = useCustomers()
  const products = useActiveProducts()

  const orders = useQuery({
    queryKey: ['orders', 'search', { status, customerId, page }],
    queryFn: () => ordersApi.search({ status, customerId, page, size: 20 }),
    placeholderData: keepPreviousData,
  })

  // One tiny request per tab (size 1) just to read the total for its count badge.
  const counts = useQueries({
    queries: TABS.map((t) => ({
      queryKey: ['orders', 'count', { status: t.value, customerId }],
      queryFn: () => ordersApi.search({ status: t.value, customerId, page: 0, size: 1 }),
      staleTime: 15_000,
    })),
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

  const categoryOf = (productId: number) => products.byId.get(productId)?.category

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
        {/* Status tabs with counts */}
        <div className="flex gap-1 overflow-x-auto border-b border-line px-3 pt-3 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" role="tablist" aria-label="Order status">
          {TABS.map((t, i) => {
            const n = counts[i]?.data?.totalElements
            const active = status === t.value
            return (
              <button
                key={t.value || 'all'}
                role="tab"
                aria-selected={active}
                onClick={() => update({ status: t.value })}
                className={`relative -mb-px flex shrink-0 items-center gap-2 border-b-2 px-3 pt-2 pb-3 text-sm transition-colors ${
                  active ? 'border-maroon font-medium text-maroon' : 'border-transparent text-ink-soft hover:text-ink'
                }`}
              >
                {t.text}
                {n !== undefined && (
                  <span
                    className={`min-w-6 rounded-full px-1.5 py-0.5 text-center text-xs tabular-nums ${
                      active ? 'bg-maroon text-white' : 'bg-paper text-ink-soft ring-1 ring-line'
                    }`}
                  >
                    {n}
                  </span>
                )}
                {t.needsAction && !!n && (
                  <span className="absolute top-1.5 right-1 h-2 w-2 rounded-full bg-amber" title="Waiting for action" />
                )}
              </button>
            )
          })}
        </div>

        {/* Customer filter and order-number lookup */}
        <div className="flex flex-wrap items-start gap-3 border-b border-line p-4">
          <CustomerFilter
            customers={customers.data ?? []}
            selected={customerId ? customers.byId.get(customerId) : undefined}
            onSelect={(c) => update({ customerId: c ? String(c.id) : '' })}
          />
          <OrderLookup onFound={(o) => navigate(`/orders/${o.id}`)} />
        </div>

        {orders.isLoading ? (
          <Spinner />
        ) : orders.error ? (
          <ErrorState error={orders.error} onRetry={orders.refetch} />
        ) : !orders.data?.items.length ? (
          <EmptyState title={status ? `No ${label(status).toLowerCase()} orders` : 'No orders yet'}>
            {status || customerId ? (
              <button
                onClick={() => update({ status: '', customerId: '' })}
                className="text-maroon underline-offset-4 hover:underline"
              >
                Show all orders
              </button>
            ) : (
              'Start the first order from a customer.'
            )}
          </EmptyState>
        ) : (
          <>
            {/* Table on larger screens */}
            <div className="hidden overflow-x-auto md:block">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Order</th>
                    <th>Customer</th>
                    <th className="min-w-44">Pieces</th>
                    <th>Status</th>
                    <th className="num">Total</th>
                  </tr>
                </thead>
                <tbody className="stagger-rows">
                  {orders.data.items.map((o) => {
                    const c = customers.byId.get(o.customerId)
                    return (
                      <tr key={o.id} data-clickable="true" onClick={() => navigate(`/orders/${o.id}`)}>
                        <td className="whitespace-nowrap">
                          <p className="font-medium">{o.orderNumber}</p>
                          <p className="text-xs text-ink-soft">{friendlyDateTime(o.createdAt)}</p>
                        </td>
                        <td>
                          <CustomerCell customer={c} fallbackId={o.customerId} />
                        </td>
                        <td>
                          <Pieces order={o} categoryOf={categoryOf} />
                        </td>
                        <td>
                          {/* Order stage above payment state */}
                          <span className="flex flex-col items-start gap-1">
                            <StatusBadge value={o.orderStatus} />
                            <StatusBadge value={o.paymentStatus} />
                          </span>
                        </td>
                        <td className="num whitespace-nowrap">
                          {/* Amount, then what to do next */}
                          <p className="font-display text-lg font-semibold text-ink">{money(o.totalAmount)}</p>
                          <div className="mt-1">
                            <NextStep order={o} />
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>

            {/* Cards on phones */}
            <ul className="divide-y divide-line md:hidden">
              {orders.data.items.map((o) => (
                <li key={o.id}>
                  <button onClick={() => navigate(`/orders/${o.id}`)} className="block w-full px-4 py-4 text-left hover:bg-gold-wash/40">
                    <div className="flex items-start justify-between gap-3">
                      <CustomerCell customer={customers.byId.get(o.customerId)} fallbackId={o.customerId} />
                      <p className="font-display text-lg font-semibold whitespace-nowrap">{money(o.totalAmount)}</p>
                    </div>
                    <div className="mt-2.5">
                      <Pieces order={o} categoryOf={categoryOf} />
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <StatusBadge value={o.orderStatus} />
                      <StatusBadge value={o.paymentStatus} />
                      <span className="ml-auto text-xs text-ink-soft">{friendlyDateTime(o.createdAt)}</span>
                    </div>
                  </button>
                </li>
              ))}
            </ul>

            <Pagination {...orders.data} onChange={(p) => update({ page: String(p) })} />
          </>
        )}
      </Section>
    </>
  )
}

function CustomerCell({ customer, fallbackId }: { customer?: Customer; fallbackId: number }) {
  const name = customer?.name ?? `Customer #${fallbackId}`
  return (
    <span className="flex items-center gap-3">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-maroon-wash font-display text-base font-semibold text-maroon">
        {name.charAt(0)}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-medium">{name}</span>
        {customer && <span className="block text-xs text-ink-soft">{customer.phone}</span>}
      </span>
    </span>
  )
}

/** Up to three jewellery icons (by product category) and the first piece's name. */
function Pieces({ order, categoryOf }: { order: Order; categoryOf: (productId: number) => string | undefined }) {
  const pieces = order.items.reduce((n, i) => n + i.quantity, 0)
  const first = order.items[0]
  const more = order.items.length - 1
  return (
    <span className="flex items-center gap-2.5">
      <span className="flex -space-x-2">
        {order.items.slice(0, 3).map((i) => (
          <span key={i.id} className="rounded-full ring-2 ring-white">
            <JewelBadge category={categoryOf(i.productId)} size="xs" />
          </span>
        ))}
      </span>
      <span className="min-w-0 text-sm">
        <span className="block truncate">
          {first?.productName}
          {more > 0 && <span className="text-ink-soft"> +{more} more</span>}
        </span>
        <span className="block text-xs text-ink-soft">
          {pieces} {pieces === 1 ? 'piece' : 'pieces'}
        </span>
      </span>
    </span>
  )
}

function NextStep({ order }: { order: Order }) {
  const step = NEXT_STEP[order.orderStatus]
  if (!step || !ORDER_STATUS_NEXT[order.orderStatus].length) return null
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-gold/30 bg-gold-wash/50 px-2 py-1 text-[11px] text-[#7a5a14]">
      Next: {step}
      <ArrowRight className="h-3 w-3" aria-hidden="true" />
    </span>
  )
}

/** Type a name or mobile number and pick a customer; the choice shows as a removable chip. */
function CustomerFilter({
  customers,
  selected,
  onSelect,
}: {
  customers: Customer[]
  selected?: Customer
  onSelect: (c: Customer | null) => void
}) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return customers.filter((c) => c.name.toLowerCase().includes(q) || c.phone.includes(q)).slice(0, 8)
  }, [query, customers])

  if (selected) {
    return (
      <div className="flex min-w-64 flex-1 items-center gap-2 rounded-lg border border-maroon/30 bg-maroon-wash/50 px-3 py-2 text-sm">
        <span className="text-ink-soft">Customer:</span>
        <span className="font-medium text-maroon">{selected.name}</span>
        <span className="text-ink-soft">{selected.phone}</span>
        <button
          onClick={() => onSelect(null)}
          className="ml-auto rounded-full p-1 text-ink-soft hover:bg-white hover:text-maroon"
          aria-label="Show all customers"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    )
  }

  return (
    <div className="relative min-w-64 flex-1">
      <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
      <input
        className="input pl-10"
        placeholder="Filter by customer name or mobile"
        aria-label="Filter by customer"
        value={query}
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => setTimeout(() => setOpen(false), 150)}
        autoComplete="off"
      />
      {open && query && (
        <ul className="absolute z-20 mt-1 w-full overflow-hidden rounded-xl border border-line bg-white shadow-lift">
          {matches.length === 0 ? (
            <li className="px-4 py-2.5 text-sm text-ink-soft">No customer matches “{query}”</li>
          ) : (
            matches.map((c) => (
              <li key={c.id}>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    onSelect(c)
                    setQuery('')
                    setOpen(false)
                  }}
                  className="flex w-full items-center gap-3 px-4 py-2 text-left text-sm hover:bg-gold-wash"
                >
                  <span className="font-medium">{c.name}</span>
                  <span className="text-ink-soft">{c.phone}</span>
                </button>
              </li>
            ))
          )}
        </ul>
      )}
    </div>
  )
}

function OrderLookup({ onFound }: { onFound: (o: Order) => void }) {
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  return (
    <form
      className="w-full sm:w-auto"
      onSubmit={async (e) => {
        e.preventDefault()
        const n = value.trim()
        if (!n) return
        setError(null)
        setBusy(true)
        try {
          onFound(await ordersApi.byNumber(n))
        } catch (err) {
          setError(errorMessage(err))
        } finally {
          setBusy(false)
        }
      }}
    >
      <div className="flex gap-2">
        <input
          className="input sm:w-64"
          placeholder="Go to order number"
          aria-label="Order number"
          value={value}
          onChange={(e) => setValue(e.target.value)}
        />
        <button className="btn btn-secondary" disabled={busy}>
          Open
        </button>
      </div>
      {error && <p className="mt-1 text-xs text-ruby">{error}</p>}
    </form>
  )
}
