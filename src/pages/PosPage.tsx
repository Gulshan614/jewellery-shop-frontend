import { keepPreviousData, useQueries, useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { CircleCheck, Minus, Plus, Printer, ScanBarcode, ShoppingBag, UserPlus, X } from 'lucide-react'
import { useMemo, useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'
import { inventoryApi } from '../api/catalog'
import { errorMessage, parseError } from '../api/errors'
import { billingApi, ordersApi, paymentsApi } from '../api/sales'
import { JewelBadge } from '../components/Jewel'
import { StaleRateBanner } from '../components/StaleRateBanner'
import { EmptyState, ErrorState, Field, Modal, PageHeader, Section, Spinner } from '../components/ui'
import { useCart } from '../stores/cart'
import { useStudio } from '../stores/studio'
import type { Customer, Invoice, Product } from '../types/api'
import { label, PAYMENT_METHODS, type PaymentMethod } from '../types/enums'
import { money, moneyWhole, weight } from '../utils/format'
import { useActiveProducts, useCurrentRates, useCustomers } from '../utils/hooks'
import { photoFor } from '../utils/photos'
import { collectionOf, COLLECTIONS, estimate, type Collection } from '../utils/pricing'
import { openInvoicePrint } from '../utils/print'
import { CustomerForm } from './CustomersPage'

type Pay = PaymentMethod | 'LATER'

/** Sends a copy of the product's picture to the bag. */
function flyToBag(from: HTMLElement, bag: HTMLElement | null) {
  if (!bag || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
  const a = from.getBoundingClientRect()
  const b = bag.getBoundingClientRect()
  const ghost = from.cloneNode(true) as HTMLElement
  Object.assign(ghost.style, { position: 'fixed', left: `${a.left}px`, top: `${a.top}px`, width: `${a.width}px`, height: `${a.height}px`, zIndex: '60', borderRadius: '16px', pointerEvents: 'none' })
  document.body.append(ghost)
  ghost
    .animate(
      [
        { transform: 'none', opacity: 0.95 },
        { transform: `translate(${b.left + b.width / 2 - a.left - a.width / 2}px, ${b.top + 20 - a.top - a.height / 2}px) scale(0.12)`, opacity: 0.3 },
      ],
      { duration: 480, easing: 'cubic-bezier(0.5, 0, 0.2, 1)' },
    )
    .finished.finally(() => ghost.remove())
}

export function PosPage() {
  const products = useActiveProducts()
  const rates = useCurrentRates()
  const cart = useCart()
  const tags = useStudio((s) => s.tags)
  const [q, setQ] = useState('')
  const [collection, setCollection] = useState<Collection | ''>('')
  const bag = useRef<HTMLDivElement>(null)

  const present = useMemo(() => COLLECTIONS.filter((c) => (products.data ?? []).some((p) => collectionOf(p) === c)), [products.data])
  const shown = useMemo(() => {
    const t = q.trim().toLowerCase()
    return (products.data ?? []).filter(
      (p) => (!collection || collectionOf(p) === collection) && (!t || p.name.toLowerCase().includes(t) || p.sku.toLowerCase().includes(t) || p.category.toLowerCase().includes(t)),
    )
  }, [products.data, q, collection])

  const scan = (e: React.FormEvent) => {
    e.preventDefault()
    const code = q.trim().toLowerCase()
    if (!code) return
    const hit =
      products.data?.find((p) => p.sku.toLowerCase() === code || tags[p.id]?.barcode.toLowerCase() === code || tags[p.id]?.huid.toLowerCase() === code) ?? (shown.length === 1 ? shown[0] : undefined)
    if (!hit) return void toast.error(shown.length ? 'Several pieces match. Pick one below.' : `No piece has the code ${q.trim()}`)
    cart.add(hit.id)
    toast.success(`${hit.name} added`)
    setQ('')
  }

  return (
    <>
      <PageHeader title="Point of sale" description="Scan or pick pieces, take payment and print the invoice." />
      <StaleRateBanner className="mb-6" />
      <div className="grid grid-cols-1 items-start gap-6 xl:grid-cols-[minmax(0,1fr)_25rem]">
        <div className="min-w-0">
          <form onSubmit={scan} className="relative">
            <ScanBarcode className="pointer-events-none absolute top-1/2 left-4 h-5 w-5 -translate-y-1/2 text-gold" strokeWidth={1.6} aria-hidden="true" />
            <input className="input rounded-full py-3 pl-12 text-base" autoFocus placeholder="Scan a barcode or search by name or SKU" aria-label="Scan a barcode or search by name or SKU" value={q} onChange={(e) => setQ(e.target.value)} />
          </form>
          <div className="scrollbar-none mt-4 flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Collection">
            {(['', ...present] as const).map((c) => (
              <button
                key={c}
                type="button"
                aria-pressed={collection === c}
                onClick={() => setCollection(c)}
                className={`shrink-0 rounded-full border px-4 py-2 text-sm transition-colors ${collection === c ? 'border-brand-solid bg-brand-solid text-white' : 'border-line bg-surface hover:border-gold/50'}`}
              >
                {c || 'Everything'}
              </button>
            ))}
          </div>

          {products.isLoading ? (
            <Spinner />
          ) : products.error ? (
            <ErrorState error={products.error} onRetry={products.refetch} />
          ) : shown.length === 0 ? (
            <EmptyState title="No pieces found">Try another name, SKU or collection.</EmptyState>
          ) : (
            <ul className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 2xl:grid-cols-4">
              {shown.map((p) => (
                <ProductTile key={p.id} product={p} price={estimate(p, 1, rates.byPurity)} inCart={cart.lines[p.id] ?? 0} onAdd={(pic) => (cart.add(p.id), flyToBag(pic, bag.current))} />
              ))}
            </ul>
          )}
        </div>
        <div ref={bag} className="xl:sticky xl:top-22">
          <Bag products={products.byId} />
        </div>
      </div>
    </>
  )
}

function ProductTile({ product: p, price, inCart, onAdd }: { product: Product; price: number | null; inCart: number; onAdd: (picture: HTMLElement) => void }) {
  const pic = useRef<HTMLSpanElement>(null)
  const photo = photoFor(p)
  return (
    <li>
      <button
        type="button"
        disabled={price === null}
        title={price === null ? `Set the ${label(p.purity)} rate first` : undefined}
        onClick={() => pic.current && onAdd(pic.current)}
        className="group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-line bg-surface text-left transition-shadow duration-300 hover:shadow-lift disabled:opacity-55"
      >
        <span ref={pic} className="relative block aspect-[4/3] w-full overflow-hidden bg-ivory">
          {photo ? (
            <img src={photo} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-500 ease-silk group-hover:scale-105" />
          ) : (
            <span className="flex h-full items-center justify-center">
              <JewelBadge category={p.category} size="lg" />
            </span>
          )}
          {inCart > 0 && <span className="absolute top-2 right-2 flex h-6 min-w-6 items-center justify-center rounded-full bg-brand-solid px-1.5 text-xs font-semibold text-white">{inCart}</span>}
        </span>
        <span className="flex flex-1 flex-col p-3">
          <span className="font-display text-lg leading-tight font-semibold">{p.name}</span>
          <span className="mt-0.5 text-xs text-ink-soft">
            {label(p.purity)}, {weight(p.netWeight)}
          </span>
          <span className="mt-auto pt-2 text-sm font-semibold tabular-nums">{price === null ? 'No rate set' : moneyWhole(price)}</span>
        </span>
      </button>
    </li>
  )
}

function Bag({ products }: { products: Map<number, Product> }) {
  const qc = useQueryClient()
  const { lines, setQty, clear } = useCart()
  const { byPurity } = useCurrentRates()
  const [customer, setCustomer] = useState<Customer | null>(null)
  const [discount, setDiscount] = useState('')
  const [pay, setPay] = useState<Pay>('CASH')
  const [reference, setReference] = useState('')
  const [received, setReceived] = useState(false)
  const [busy, setBusy] = useState('')
  const [problem, setProblem] = useState('')
  const [done, setDone] = useState<{ invoice: Invoice; paid: boolean; note: string } | null>(null)
  const lock = useRef(false)

  const items = Object.entries(lines).flatMap(([id, qty]) => {
    const p = products.get(Number(id))
    return p ? [{ p, qty }] : []
  })
  const stock = useQueries({
    queries: items.map(({ p }) => ({
      queryKey: ['inventory', p.id],
      queryFn: () => inventoryApi.get(p.id).catch((err) => (parseError(err).status === 404 ? null : Promise.reject(err))),
    })),
  })
  const off = discount.trim() === '' ? 0 : Number(discount)
  const discountOk = Number.isFinite(off) && off >= 0
  const priced = items.length > 0 && items.every(({ p }) => byPurity.has(p.purity))
  const request = {
    items: items.map(({ p, qty }) => ({
      productId: p.id,
      netWeight: Math.round(p.netWeight * qty * 1000) / 1000,
      ratePerGram: byPurity.get(p.purity)?.ratePerGram ?? 0,
      makingChargeType: p.makingChargeType,
      makingChargeValue: p.makingChargeType === 'FIXED' ? p.makingChargeValue * qty : p.makingChargeValue,
    })),
    ...(off > 0 ? { discountType: 'FLAT' as const, discountValue: off } : {}),
  }
  const bill = useQuery({
    queryKey: ['billing', 'preview', request],
    queryFn: () => billingApi.calculate(request),
    enabled: priced && discountOk,
    placeholderData: keepPreviousData,
    retry: false,
  })

  const checkout = async () => {
    if (lock.current) return
    setProblem('')
    if (!customer) return setProblem('Choose the customer for this sale.')
    if (!discountOk) return setProblem('Discount must be 0 or more.')
    lock.current = true
    let order
    try {
      setBusy('Creating the order…')
      order = await ordersApi.create({ customerId: customer.id, discountAmount: off || undefined, items: items.map(({ p, qty }) => ({ productId: p.id, quantity: qty })) })
    } catch (err) {
      setProblem(errorMessage(err))
      setBusy('')
      lock.current = false
      return
    }
    // From here the order exists, so the bag is emptied and later problems point to that order
    // instead of inviting a second attempt that would sell the same pieces twice.
    clear()
    setDiscount('')
    try {
      setBusy('Preparing the invoice…')
      await ordersApi.setStatus(order.id, 'CONFIRMED')
      const invoice = await billingApi.createInvoice(order.id)
      let paid = false
      let note = 'Payment is still due.'
      if (pay !== 'LATER') {
        setBusy('Recording the payment…')
        try {
          const p = await paymentsApi.create({ orderId: order.id, amount: invoice.grandTotal, paymentMethod: pay, externalReference: reference.trim() || undefined })
          note = 'Payment recorded. Confirm it in Payments once the money is in.'
          if (received) {
            await paymentsApi.confirm(p.id)
            paid = true
            note = `Paid by ${pay === 'UPI' ? 'UPI' : label(pay).toLowerCase()}.`
          }
        } catch (err) {
          note = `The invoice is ready, but the payment step failed: ${errorMessage(err)}`
        }
      }
      setDone({ invoice, paid, note })
      setCustomer(null)
      setReference('')
      setReceived(false)
    } catch (err) {
      setProblem(`Order ${order.orderNumber} was created but not billed: ${errorMessage(err)}. Finish it from Sales & orders.`)
    } finally {
      for (const key of ['orders', 'inventory', 'invoices', 'payments', 'reports']) qc.invalidateQueries({ queryKey: [key] })
      setBusy('')
      lock.current = false
    }
  }

  return (
    // On a laptop the tray always fits the window: the middle scrolls, the total and the button stay put.
    <Section
      title="This sale"
      className="xl:flex xl:max-h-[calc(100dvh-6.25rem)] xl:flex-col"
      actions={
        items.length > 0 && !busy ? (
          <button type="button" className="btn btn-ghost btn-sm" onClick={clear}>
            Clear
          </button>
        ) : undefined
      }
    >
      {items.length === 0 ? (
        <div className="px-6 py-10 text-center">
          <ShoppingBag className="mx-auto h-8 w-8 text-gold" strokeWidth={1.3} aria-hidden="true" />
          <p className="mt-3 font-display text-xl font-semibold text-brand">The tray is empty</p>
          <p className="mt-1 text-sm text-ink-soft">Scan a tag or tap a piece to add it.</p>
          {problem && <p className="mt-4 text-sm text-ruby">{problem}</p>}
          {busy && <p className="mt-4 text-sm text-ink-soft">{busy}</p>}
        </div>
      ) : (
        <fieldset disabled={!!busy} className="contents">
          <div className="space-y-5 p-5 xl:min-h-0 xl:overflow-y-auto">
            <ul className="space-y-3 max-xl:max-h-72 max-xl:overflow-y-auto">
              {items.map(({ p, qty }, i) => {
                const left = stock[i]?.data === null ? 0 : stock[i]?.data?.availableQuantity
                return (
                  <li key={p.id} className="flex items-start gap-3 text-sm">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium">{p.name}</span>
                      <span className="block text-xs text-ink-soft">{money(estimate(p, qty, byPurity))}</span>
                      {left !== undefined && qty > left && <span className="text-xs text-ruby">{left === 0 ? 'Out of stock' : `Only ${left} in stock`}</span>}
                    </span>
                    <span className="flex items-center gap-1">
                      <button type="button" className="btn btn-secondary p-2" onClick={() => setQty(p.id, qty - 1)} aria-label={`One less ${p.name}`}>
                        {qty === 1 ? <X className="h-3.5 w-3.5" /> : <Minus className="h-3.5 w-3.5" />}
                      </button>
                      <span className="w-7 text-center tabular-nums">{qty}</span>
                      <button type="button" className="btn btn-secondary p-2" onClick={() => setQty(p.id, qty + 1)} aria-label={`One more ${p.name}`}>
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  </li>
                )
              })}
            </ul>

            <CustomerPicker value={customer} onChange={setCustomer} />

            <Field label="Discount (₹)" error={discountOk ? undefined : 'Enter 0 or more.'}>
              {(id) => <input id={id} type="number" min="0" step="0.01" inputMode="decimal" className="input" placeholder="0" value={discount} onChange={(e) => setDiscount(e.target.value)} />}
            </Field>

            <div>
              <p className="label">Payment</p>
              <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Payment method">
                {([...PAYMENT_METHODS, 'LATER'] as Pay[]).map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={pay === m}
                    onClick={() => setPay(m)}
                    className={`rounded-xl border px-2 py-2.5 text-xs transition-colors ${pay === m ? 'border-brand-solid bg-brand-solid text-white' : 'border-line hover:border-gold/50'}`}
                  >
                    {m === 'LATER' ? 'Pay later' : label(m)}
                  </button>
                ))}
              </div>
              {pay !== 'LATER' && (
                <div className="mt-3 space-y-3">
                  {pay !== 'CASH' && <input className="input" maxLength={100} aria-label="Payment reference" placeholder="UTR, card slip or transfer number" value={reference} onChange={(e) => setReference(e.target.value)} />}
                  <label className="flex items-center gap-2.5 text-sm">
                    <input type="checkbox" className="h-4 w-4 accent-brand-solid" checked={received} onChange={(e) => setReceived(e.target.checked)} />
                    The full amount has been received
                  </label>
                </div>
              )}
            </div>

          </div>
          <div className="shrink-0 space-y-4 border-t border-line px-5 pt-4 pb-5">
            <dl className="space-y-1 text-sm">
              {bill.data && priced ? (
                <>
                  <Line k="Subtotal" v={money(bill.data.subtotal)} />
                  {bill.data.discount > 0 && <Line k="Discount" v={`− ${money(bill.data.discount)}`} />}
                  <Line k="GST" v={money(bill.data.tax)} />
                  <div className="flex items-baseline justify-between">
                    <dt>Total</dt>
                    <dd className="font-display text-3xl font-semibold text-brand">{money(bill.data.grandTotal)}</dd>
                  </div>
                </>
              ) : (
                <p className="text-ink-soft">{bill.error ? errorMessage(bill.error) : priced ? 'Working out the total…' : 'Set a rate for every metal in this sale to see the total.'}</p>
              )}
            </dl>
            {problem && (
              <p className="text-sm text-ruby" role="alert">
                {problem}
              </p>
            )}
            <button type="button" className="btn btn-gold w-full py-3 text-base" disabled={!!busy || !bill.data || !priced} onClick={checkout}>
              {busy || 'Complete sale'}
            </button>
          </div>
        </fieldset>
      )}

      <Modal open={!!done} title="Sale complete" onClose={() => setDone(null)}>
        {done && (
          <div className="py-2 text-center">
            <motion.span className="mx-auto flex h-20 w-20 items-center justify-center rounded-full bg-leaf-wash text-leaf" initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ duration: 0.4, ease: [0.22, 0.8, 0.24, 1] }}>
              <CircleCheck className="h-10 w-10" strokeWidth={1.4} />
            </motion.span>
            <p className="mt-4 font-display text-4xl font-semibold text-brand">{money(done.invoice.grandTotal)}</p>
            <p className="mt-1 text-sm text-ink-soft">
              Invoice {done.invoice.invoiceNumber} for {done.invoice.customerName}
            </p>
            <p className="mt-3 text-sm">{done.note}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <button type="button" className="btn btn-primary" onClick={() => openInvoicePrint(done.invoice.id)}>
                <Printer className="h-4 w-4" aria-hidden="true" /> Print invoice
              </button>
              <Link to={`/invoices/${done.invoice.id}`} className="btn btn-secondary">
                Open invoice
              </Link>
              <button type="button" className="btn btn-secondary" onClick={() => setDone(null)}>
                Next sale
              </button>
            </div>
          </div>
        )}
      </Modal>
    </Section>
  )
}

function Line({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-ink-soft">{k}</dt>
      <dd className="tabular-nums">{v}</dd>
    </div>
  )
}

function CustomerPicker({ value, onChange }: { value: Customer | null; onChange: (c: Customer | null) => void }) {
  const customers = useCustomers()
  const [q, setQ] = useState('')
  const [adding, setAdding] = useState(false)
  const t = q.trim().toLowerCase()
  const found = t ? (customers.data ?? []).filter((c) => c.active && (c.name.toLowerCase().includes(t) || c.phone.includes(t))).slice(0, 5) : []

  if (value)
    return (
      <div className="flex items-center justify-between gap-3 rounded-xl bg-ivory px-4 py-3 text-sm">
        <span className="min-w-0">
          <span className="block truncate font-medium">{value.name}</span>
          <span className="text-xs text-ink-soft">{value.phone}</span>
        </span>
        <button type="button" className="btn btn-ghost btn-sm" onClick={() => onChange(null)}>
          Change
        </button>
      </div>
    )
  return (
    <div>
      <div className="flex items-end gap-2">
        <Field label="Customer" className="flex-1">
          {(id) => <input id={id} className="input" autoComplete="off" placeholder="Name or mobile number" value={q} onChange={(e) => setQ(e.target.value)} />}
        </Field>
        <button type="button" className="btn btn-secondary px-3" onClick={() => setAdding(true)} aria-label="Add a new customer" title="Add a new customer">
          <UserPlus className="h-4 w-4" />
        </button>
      </div>
      {t && (
        <ul ref={(el) => el?.scrollIntoView({ block: 'nearest' })} className="mt-2 scroll-my-4 overflow-hidden rounded-xl border border-line">
          {found.length === 0 && <li className="px-3 py-2.5 text-sm text-ink-soft">No active customer matches.</li>}
          {found.map((c) => (
            <li key={c.id}>
              <button
                type="button"
                className="flex w-full justify-between gap-3 px-3 py-2.5 text-left text-sm hover:bg-gold-wash/60"
                onClick={() => {
                  onChange(c)
                  setQ('')
                }}
              >
                {c.name}
                <span className="text-ink-soft">{c.phone}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <Modal open={adding} title="Add customer" onClose={() => setAdding(false)}>
        {adding && (
          <CustomerForm
            customer={null}
            onDone={(saved) => {
              if (saved) onChange(saved)
              setAdding(false)
            }}
          />
        )}
      </Modal>
    </div>
  )
}
