import { useQueries, useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { inventoryApi, metalRatesApi } from '../api/catalog'
import { parseError } from '../api/errors'
import { ordersApi } from '../api/sales'
import { StaleRateBanner } from '../components/StaleRateBanner'
import { PageHeader, Section, Spinner } from '../components/ui'
import type { MetalRate, Product } from '../types/api'
import { label, type Purity } from '../types/enums'
import { makingChargeText, money, weight } from '../utils/format'
import { purityText } from '../utils/bullion'
import { useAction, useActiveProducts, useCustomers } from '../utils/hooks'

interface Line {
  key: number
  productId: number | ''
  quantity: string
}

let nextKey = 1

/** Rough price before tax, using today's rate. The server sets the real price when the order is created. */
function estimate(p: Product, qty: number, rates: Map<Purity, MetalRate>): number | null {
  const rate = rates.get(p.purity)
  if (!rate || !(qty > 0)) return null
  const metal = p.netWeight * rate.ratePerGram
  const making =
    p.makingChargeType === 'PER_GRAM'
      ? p.netWeight * p.makingChargeValue
      : p.makingChargeType === 'PERCENTAGE'
        ? (metal * p.makingChargeValue) / 100
        : p.makingChargeValue
  return (metal + making) * qty
}

export function NewOrderPage() {
  const navigate = useNavigate()
  const [params] = useSearchParams()
  const customers = useCustomers()
  const products = useActiveProducts()
  const rates = useQuery({ queryKey: ['metal-rates', 'current'], queryFn: metalRatesApi.currentAll })

  const [customerId, setCustomerId] = useState<number | ''>(
    params.get('customerId') ? Number(params.get('customerId')) : '',
  )
  const [customerQuery, setCustomerQuery] = useState('')
  // ?productId= (from a product card's 'Order this') starts the order with that piece.
  const [lines, setLines] = useState<Line[]>(() => [
    { key: nextKey++, productId: params.get('productId') ? Number(params.get('productId')) : '', quantity: '1' },
  ])
  const [discount, setDiscount] = useState('')
  const [problem, setProblem] = useState<string | null>(null)

  const rateMap = useMemo(() => {
    const m = new Map<Purity, MetalRate>()
    for (const r of rates.data ?? []) m.set(r.purity, r)
    return m
  }, [rates.data])

  const activeCustomers = useMemo(
    () => (customers.data ?? []).filter((c) => c.active).sort((a, b) => a.name.localeCompare(b.name)),
    [customers.data],
  )
  const matches = useMemo(() => {
    const q = customerQuery.trim().toLowerCase()
    if (!q) return []
    return activeCustomers
      .filter((c) => c.name.toLowerCase().includes(q) || c.phone.includes(q) || c.email.toLowerCase().includes(q))
      .slice(0, 8)
  }, [customerQuery, activeCustomers])
  const selectedCustomer = customerId ? customers.byId.get(customerId) : undefined

  const chosenIds = lines.map((l) => l.productId).filter((id): id is number => id !== '')
  const stock = useQueries({
    queries: chosenIds.map((id) => ({
      queryKey: ['inventory', id],
      queryFn: () => inventoryApi.get(id).catch((err) => (parseError(err).status === 404 ? null : Promise.reject(err))),
    })),
  })
  const stockById = new Map<number, number | null>()
  chosenIds.forEach((id, i) => {
    const d = stock[i]?.data
    if (d !== undefined) stockById.set(id, d ? d.availableQuantity : null)
  })

  const lineEstimates = lines.map((l) => {
    const p = l.productId ? products.byId.get(l.productId) : undefined
    return p ? estimate(p, Number(l.quantity), rateMap) : null
  })
  const estimatedSubtotal = lineEstimates.every((e) => e !== null)
    ? lineEstimates.reduce<number>((s, e) => s + (e ?? 0), 0)
    : null

  const create = useAction(ordersApi.create, {
    success: (o) => `Order ${o.orderNumber} created`,
    invalidate: [['orders']],
    onSuccess: (o) => navigate(`/orders/${o.id}`),
  })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    setProblem(null)
    if (!customerId) return setProblem('Choose the customer for this order.')
    const items = lines.filter((l) => l.productId !== '')
    if (items.length === 0) return setProblem('Add at least one product.')
    const ids = new Set<number>()
    for (const l of items) {
      const q = Number(l.quantity)
      if (!Number.isInteger(q) || q < 1 || q > 1000) return setProblem('Each quantity must be a whole number from 1 to 1000.')
      if (ids.has(l.productId as number)) return setProblem('A product is listed twice. Combine it into one line.')
      ids.add(l.productId as number)
    }
    const d = discount.trim() === '' ? undefined : Number(discount)
    if (d !== undefined && (!Number.isFinite(d) || d < 0)) return setProblem('Discount must be 0 or more.')
    create.mutate({
      customerId,
      discountAmount: d,
      items: items.map((l) => ({ productId: l.productId as number, quantity: Number(l.quantity) })),
    })
  }

  if (customers.isLoading || products.isLoading) return <Spinner />

  return (
    <>
      <p className="mb-2 text-sm">
        <Link to="/orders" className="text-ink-soft hover:text-ink">
          ← Orders
        </Link>
      </p>
      <PageHeader
        title="New order"
        description="Pick the customer and the pieces. The order is priced from the current metal rate when you create it."
      />
      <StaleRateBanner className="mb-6" />
      <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <div className="space-y-6">
          <Section title="Customer">
            <div className="p-4">
              {selectedCustomer ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="font-medium">{selectedCustomer.name}</p>
                    <p className="text-sm text-ink-soft">
                      {selectedCustomer.phone} · {selectedCustomer.email}
                    </p>
                  </div>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCustomerId('')}>
                    Change customer
                  </button>
                </div>
              ) : (
                <div className="relative max-w-lg">
                  <label htmlFor="cust" className="label">
                    Search by name, mobile number or email
                  </label>
                  <input
                    id="cust"
                    className="input"
                    autoComplete="off"
                    value={customerQuery}
                    onChange={(e) => setCustomerQuery(e.target.value)}
                    autoFocus
                  />
                  {customerQuery && (
                    <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-md border border-line bg-white shadow-lg">
                      {matches.length === 0 ? (
                        <li className="px-3 py-2 text-sm text-ink-soft">
                          No active customer found.{' '}
                          <Link to="/customers" className="text-maroon underline">
                            Add a customer
                          </Link>
                        </li>
                      ) : (
                        matches.map((c) => (
                          <li key={c.id}>
                            <button
                              type="button"
                              className="block w-full px-3 py-2 text-left text-sm hover:bg-gold-wash"
                              onClick={() => {
                                setCustomerId(c.id)
                                setCustomerQuery('')
                              }}
                            >
                              <span className="font-medium">{c.name}</span>
                              <span className="ml-2 text-ink-soft">{c.phone}</span>
                            </button>
                          </li>
                        ))
                      )}
                    </ul>
                  )}
                </div>
              )}
            </div>
          </Section>

          <Section
            title="Pieces"
            actions={
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={lines.length >= 50}
                onClick={() => setLines((ls) => [...ls, { key: nextKey++, productId: '', quantity: '1' }])}
              >
                Add another piece
              </button>
            }
          >
            <ul className="divide-y divide-line">
              {lines.map((l, idx) => {
                const p = l.productId ? products.byId.get(l.productId) : undefined
                const inStock = l.productId ? stockById.get(l.productId) : undefined
                const qty = Number(l.quantity)
                const short = typeof inStock === 'number' && qty > inStock
                return (
                  <li key={l.key} className="grid gap-3 p-4 md:grid-cols-[1fr_7rem_9rem_auto] md:items-start">
                    <div>
                      <select
                        className="input"
                        aria-label={`Product ${idx + 1}`}
                        value={l.productId}
                        onChange={(e) =>
                          setLines((ls) =>
                            ls.map((x) =>
                              x.key === l.key ? { ...x, productId: e.target.value ? Number(e.target.value) : '' } : x,
                            ),
                          )
                        }
                      >
                        <option value="">Choose a product</option>
                        {(products.data ?? []).map((prod) => (
                          <option key={prod.id} value={prod.id}>
                            {prod.name} · {prod.sku} · {purityText(prod.purity)} · {weight(prod.netWeight)}
                          </option>
                        ))}
                      </select>
                      {p && (
                        <p className="mt-1.5 text-xs text-ink-soft">
                          {purityText(p.purity)} · net {weight(p.netWeight)} · making {makingChargeText(p.makingChargeType, p.makingChargeValue)}
                          {' · '}
                          {inStock === undefined ? (
                            'checking stock…'
                          ) : inStock === null ? (
                            <span className="text-ruby">stock not set up</span>
                          ) : (
                            <span className={short || inStock === 0 ? 'text-ruby' : ''}>{inStock} in stock</span>
                          )}
                          {!rateMap.get(p.purity) && <span className="text-ruby"> · no rate set for {label(p.purity)}</span>}
                        </p>
                      )}
                    </div>
                    <input
                      type="number"
                      min="1"
                      max="1000"
                      step="1"
                      className="input"
                      aria-label={`Quantity ${idx + 1}`}
                      aria-invalid={short}
                      value={l.quantity}
                      onChange={(e) =>
                        setLines((ls) => ls.map((x) => (x.key === l.key ? { ...x, quantity: e.target.value } : x)))
                      }
                    />
                    <p className="num py-2 text-sm">{lineEstimates[idx] !== null ? money(lineEstimates[idx]) : '—'}</p>
                    <button
                      type="button"
                      className="btn btn-ghost btn-sm py-2"
                      disabled={lines.length === 1}
                      onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                    >
                      Remove
                    </button>
                  </li>
                )
              })}
            </ul>
          </Section>
        </div>

        <div className="xl:sticky xl:top-6 xl:self-start">
          <Section title="Summary">
            <div className="space-y-4 p-4">
              <div>
                <label htmlFor="discount" className="label">
                  Discount (₹)
                </label>
                <input
                  id="discount"
                  type="number"
                  min="0"
                  step="0.01"
                  className="input"
                  placeholder="0"
                  value={discount}
                  onChange={(e) => setDiscount(e.target.value)}
                />
              </div>
              <dl className="space-y-1.5 text-sm">
                <div className="flex justify-between">
                  <dt className="text-ink-soft">Estimated subtotal</dt>
                  <dd>{estimatedSubtotal !== null ? money(estimatedSubtotal) : '—'}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-ink-soft">Discount</dt>
                  <dd>{discount ? `− ${money(Number(discount))}` : '—'}</dd>
                </div>
              </dl>
              <p className="text-xs text-ink-soft">
                The estimate uses today's rates and leaves out tax. The exact price, with tax, is set when you create
                the order.
              </p>
              {problem && <p className="text-sm text-ruby">{problem}</p>}
              <button type="submit" className="btn btn-primary w-full py-2.5" disabled={create.isPending}>
                {create.isPending ? 'Creating…' : 'Create order'}
              </button>
            </div>
          </Section>
        </div>
      </form>
    </>
  )
}
