/**
 * Demo mode only: an axios adapter that answers every API call from an in-memory shop instead of
 * the network. Installed by `api/client.ts` when VITE_DEMO=true and loaded with a dynamic import,
 * so none of this ships in the normal build. Changes live for the browser tab (sessionStorage);
 * a new tab or a new day starts again from the seed.
 */
import { AxiosError, AxiosHeaders, type AxiosResponse, type InternalAxiosRequestConfig } from 'axios'
import type { Invoice, MetalRate, Product } from '../types/api'
import type { AuditAction, MetalType, OrderPaymentStatus, OrderStatus, Purity } from '../types/enums'
import { ApiFail, DemoDb, isoDay, parseTime, r2, ts, type DemoState, type DemoUser } from './db'
import { buildSeed } from './seed'

const STORAGE_KEY = 'jms.demo.store.v1'

function load(): DemoState {
  try {
    const raw = sessionStorage.getItem(STORAGE_KEY)
    if (raw) {
      const s = JSON.parse(raw) as DemoState
      if (s.seededOn === isoDay(new Date())) return s
    }
  } catch {
    // Storage unavailable or corrupt: start from the seed.
  }
  return buildSeed()
}

const db = new DemoDb(load())

function save() {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(db.s))
  } catch {
    // The demo still works; changes then last until the page is reloaded.
  }
}
save()

// ---------- Auth ----------

function b64url(text: string): string {
  let bin = ''
  for (const byte of new TextEncoder().encode(text)) bin += String.fromCharCode(byte)
  return btoa(bin).replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_')
}

function fromB64url(part: string): string {
  const bin = atob(part.replace(/-/g, '+').replace(/_/g, '/'))
  return new TextDecoder().decode(Uint8Array.from(bin, (ch) => ch.charCodeAt(0)))
}

function makeToken(u: DemoUser): string {
  const now = Math.floor(Date.now() / 1000)
  const header = b64url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }))
  const payload = b64url(JSON.stringify({ sub: u.email, uid: u.id, role: u.role, name: u.name, iat: now, exp: now + 12 * 3600 }))
  return `${header}.${payload}.${b64url(`demo-signature-${u.id}-${now}`)}`
}

function userFromToken(authorization: string | null): DemoUser | null {
  const token = authorization?.startsWith('Bearer ') ? authorization.slice(7) : null
  if (!token) return null
  try {
    const json = JSON.parse(fromB64url(token.split('.')[1]))
    if (typeof json.exp !== 'number' || json.exp * 1000 < Date.now()) return null
    const u = db.s.users.find((x) => x.id === json.uid && x.active)
    return u ?? null
  } catch {
    return null
  }
}

// ---------- Routing ----------

// Request bodies are untyped JSON; the DemoDb methods validate what they read.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Body = Record<string, any>

interface Ctx {
  match: string[]
  query: Record<string, string>
  body: Body
  user: DemoUser
  now: Date
}
type Handler = (c: Ctx) => unknown
interface Route {
  method: string
  pattern: RegExp
  handler: Handler
  admin?: boolean
  public?: boolean
}

const routes: Route[] = []
function on(method: string, path: string, handler: Handler, opts: { admin?: boolean; public?: boolean } = {}) {
  const pattern = new RegExp(`^${path.replace(/:(\w+)/g, '([^/]+)')}$`)
  routes.push({ method, pattern, handler, ...opts })
}

const num = (v: unknown) => Number(v)
const id = (c: Ctx, i = 0) => {
  const n = Number(c.match[i])
  if (!Number.isInteger(n) || n <= 0) throw new ApiFail(400, `Invalid id: ${c.match[i]}`)
  return n
}
function intParam(q: Record<string, string>, key: string, fallback: number) {
  const v = q[key]
  if (v === undefined || v === '') return fallback
  const n = Number(v)
  if (!Number.isInteger(n) || n < 0) throw new ApiFail(400, `${key} must be a whole number`)
  return n
}

/** Raw Spring PageImpl JSON, as the products, staff and stock-movement endpoints return it. */
function pageImpl<T>(all: T[], page: number, size: number) {
  const totalPages = Math.ceil(all.length / size)
  const content = all.slice(page * size, page * size + size)
  const sort = { empty: true, sorted: false, unsorted: true }
  return {
    content,
    pageable: { pageNumber: page, pageSize: size, sort, offset: page * size, paged: true, unpaged: false },
    last: page >= totalPages - 1,
    totalElements: all.length,
    totalPages,
    size,
    number: page,
    sort,
    first: page === 0,
    numberOfElements: content.length,
    empty: content.length === 0,
  }
}

/** The custom PageResponse used by orders and the audit log. */
function pageResponse<T>(all: T[], page: number, size: number) {
  const totalPages = Math.ceil(all.length / size)
  return {
    content: all.slice(page * size, page * size + size),
    page,
    size,
    totalElements: all.length,
    totalPages,
    first: page === 0,
    last: page >= totalPages - 1,
  }
}

function pageArgs(q: Record<string, string>, max = 100, defSize = 20) {
  const page = intParam(q, 'page', 0)
  const size = intParam(q, 'size', defSize)
  if (size < 1 || size > max) throw new ApiFail(400, `Page size must be between 1 and ${max}`)
  return { page, size }
}

const newestFirst = <T extends { createdAt: string; id: number }>(a: T, b: T) =>
  a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : b.id - a.id

// ----- auth & staff -----

on(
  'POST',
  '/api/auth/login',
  (c) => {
    const email = String(c.body.email ?? '').trim().toLowerCase()
    const u = db.s.users.find((x) => x.email === email)
    if (!u || u.password !== c.body.password || !u.active) throw new ApiFail(401, 'Invalid email or password')
    return { accessToken: makeToken(u), tokenType: 'Bearer', userId: u.id, name: u.name, email: u.email, role: u.role }
  },
  { public: true },
)
on('POST', '/api/auth/logout', () => ({ message: 'Logged out successfully' }))

const staffView = (u: DemoUser) => ({ id: u.id, name: u.name, email: u.email, role: u.role, active: u.active })
on(
  'GET',
  '/api/admin/sales_staff',
  (c) => {
    const { page, size } = pageArgs(c.query)
    const key = (c.query.sortBy || 'id') as keyof DemoUser
    const dir = c.query.direction === 'DESC' ? -1 : 1
    const list = db.s.users
      .filter((u) => u.role === 'SALES_STAFF')
      .sort((a, b) => (a[key] < b[key] ? -dir : a[key] > b[key] ? dir : 0))
      .map(staffView)
    return pageImpl(list, page, size)
  },
  { admin: true },
)
on('GET', '/api/admin/sales_staff/:id', (c) => staffView(db.staff(id(c))), { admin: true })
on('POST', '/api/admin/sales_staff', (c) => staffView(db.createStaff(c.body, c.user, c.now)), { admin: true })
on('PUT', '/api/admin/sales_staff/:id', (c) => staffView(db.updateStaff(id(c), c.body, c.user, c.now)), { admin: true })
on('PATCH', '/api/admin/sales_staff/:id/status', (c) => staffView(db.setStaffActive(id(c), c.body.active === true, c.user, c.now)), {
  admin: true,
})

// ----- products -----

on('GET', '/api/products', (c) => {
  const q = c.query
  const { page, size } = pageArgs(q)
  const kw = (q.keyword ?? '').trim().toLowerCase()
  let list = db.s.products.filter(
    (p) =>
      (!kw || p.name.toLowerCase().includes(kw) || p.sku.toLowerCase().includes(kw) || p.category.toLowerCase().includes(kw)) &&
      (!q.category || p.category.toLowerCase() === q.category.trim().toLowerCase()) &&
      (!q.metalType || p.metalType === q.metalType) &&
      (!q.purity || p.purity === q.purity) &&
      (q.active === undefined || q.active === '' || String(p.active) === q.active),
  )
  const key = (['name', 'sku', 'createdAt', 'netWeight'].includes(q.sortBy) ? q.sortBy : 'createdAt') as keyof Product
  const dir = (q.direction ?? (q.sortBy ? 'ASC' : 'DESC')) === 'DESC' ? -1 : 1
  list = [...list].sort((a, b) => {
    const x = a[key]
    const y = b[key]
    const cmp = typeof x === 'string' && typeof y === 'string' ? x.localeCompare(y) : Number(x) - Number(y)
    return cmp * dir || a.id - b.id
  })
  return pageImpl(list, page, size)
})
on('GET', '/api/products/:id', (c) => db.product(id(c)))
on('POST', '/api/products', (c) => db.createProduct(c.body, c.now))
on('PUT', '/api/products/:id', (c) => db.updateProduct(id(c), c.body, c.now))
on('PATCH', '/api/products/:id/status', (c) => {
  const p = db.product(id(c))
  p.active = c.body.active === true
  p.updatedAt = ts(c.now)
  return p
})

// ----- metal rates -----

const PURITY_LIST: Purity[] = ['K24', 'K22', 'K18', 'SILVER_925', 'PLATINUM_950']
on('GET', '/api/metal-rates/current/all', (c) =>
  PURITY_LIST.map((p) => db.rateAt(p, c.now)).filter((r): r is MetalRate => r !== null),
)
on('GET', '/api/metal-rates/current', (c) => {
  const purity = c.query.purity as Purity
  const r = db.rateAt(purity, c.now)
  if (!r || (c.query.metalType && r.metalType !== c.query.metalType))
    throw new ApiFail(404, `No current rate for ${c.query.metalType ?? ''} ${purity ?? ''}`.trim())
  return r
})
on('GET', '/api/metal-rates/history', (c) => {
  const q = c.query
  const { page, size } = pageArgs(q)
  const list = db.s.rates
    .filter(
      (r) =>
        (!q.metalType || r.metalType === q.metalType) &&
        (!q.purity || r.purity === q.purity) &&
        (!q.from || r.effectiveFrom >= q.from) &&
        (!q.to || r.effectiveFrom <= q.to),
    )
    .sort((a, b) => (a.effectiveFrom < b.effectiveFrom ? 1 : a.effectiveFrom > b.effectiveFrom ? -1 : b.id - a.id))
  const totalPages = Math.ceil(list.length / size)
  return { content: list.slice(page * size, page * size + size), page, size, totalElements: list.length, totalPages }
})
on('POST', '/api/metal-rates', (c) => db.createRate(c.body, c.user, c.now), { admin: true })
on('DELETE', '/api/metal-rates/:id', (c) => {
  db.deleteRate(id(c), c.user, c.now)
  return null
}, { admin: true })
on('POST', '/api/metal-rates/metal-value', (c) => {
  const purity = c.body.purity as Purity
  const metalType = c.body.metalType as MetalType
  const netWeight = num(c.body.netWeight)
  if (!(netWeight > 0)) throw new ApiFail(400, 'Validation failed', { netWeight: 'Net weight must be greater than 0' })
  const at = typeof c.body.at === 'string' && c.body.at ? parseTime(c.body.at) : c.now
  const r = db.rateAt(purity, at)
  if (!r || r.metalType !== metalType) throw new ApiFail(404, `No ${metalType} ${purity} rate in force at ${ts(at)}`)
  return {
    metalType,
    purity,
    netWeight,
    rateId: r.id,
    ratePerGram: r.ratePerGram,
    currency: r.currency,
    rateEffectiveFrom: r.effectiveFrom,
    metalValue: r2(netWeight * r.ratePerGram),
  }
})

// ----- inventory -----

const invView = (productId: number) => {
  const i = db.invOr404(productId)
  return { ...i, lowStock: i.availableQuantity <= i.reorderLevel }
}
on('GET', '/api/inventory/low-stock', () =>
  db.s.inventory
    .filter((i) => i.availableQuantity <= i.reorderLevel)
    .sort((a, b) => a.availableQuantity - b.availableQuantity)
    .map((i) => invView(i.productId)),
)
on('GET', '/api/inventory/:id', (c) => invView(id(c)))
on('GET', '/api/inventory/:id/movements', (c) => {
  const productId = id(c)
  db.invOr404(productId)
  const { page, size } = pageArgs(c.query)
  return pageImpl(db.s.movements.filter((m) => m.productId === productId).sort(newestFirst), page, size)
})
on('POST', '/api/inventory', (c) => invView(db.createInventory(c.body, c.user, c.now).productId))
on('POST', '/api/inventory/:id/stock-in', (c) => invView(db.stockIn(id(c), c.body, c.user, c.now).productId))
on('POST', '/api/inventory/:id/adjust', (c) => invView(db.adjust(id(c), c.body, c.user, c.now).productId))
on('PATCH', '/api/inventory/:id/reorder-level', (c) => invView(db.setReorderLevel(id(c), num(c.body.reorderLevel), c.now).productId))

// ----- customers -----

on('GET', '/api/customers', () => [...db.s.customers].sort((a, b) => a.name.localeCompare(b.name)))
on('GET', '/api/customers/:id', (c) => db.customer(id(c)))
on('POST', '/api/customers', (c) => db.saveCustomer(null, c.body, c.now))
on('PUT', '/api/customers/:id', (c) => db.saveCustomer(id(c), c.body, c.now))
on('PATCH', '/api/customers/:id/activate', (c) => {
  db.customer(id(c)).active = true
  return null
})
on('PATCH', '/api/customers/:id/deactivate', (c) => {
  db.customer(id(c)).active = false
  return null
})

// ----- orders -----

on('GET', '/api/orders', (c) => {
  const { page, size } = pageArgs(c.query)
  const customerId = c.query.customerId ? Number(c.query.customerId) : null
  const status = c.query.status as OrderStatus | undefined
  const list = db.s.orders
    .filter((o) => (customerId == null || o.customerId === customerId) && (!status || o.orderStatus === status))
    .sort(newestFirst)
  return pageResponse(list, page, size)
})
on('GET', '/api/orders/number/:n', (c) => {
  const n = decodeURIComponent(c.match[0]).trim().toUpperCase()
  const o = db.s.orders.find((x) => x.orderNumber === n)
  if (!o) throw new ApiFail(404, `Order not found with number ${n}`)
  return o
})
on('GET', '/api/orders/:id', (c) => db.order(id(c)))
on('POST', '/api/orders', (c) =>
  db.createOrder(c.body, c.user, c.now),
)
on('PATCH', '/api/orders/:id/status', (c) => db.setOrderStatus(id(c), c.body.status as OrderStatus, c.user, c.now))
on('PATCH', '/api/orders/:id/payment-status', (c) =>
  db.setOrderPaymentStatus(id(c), c.body.paymentStatus as OrderPaymentStatus, c.user, c.now),
)

// ----- billing -----

on('POST', '/api/billing/calculate', (c) => db.calculate(c.body as Parameters<DemoDb['calculate']>[0]))
on('POST', '/api/billing/invoices', (c) => db.createInvoice(num(c.body.orderId), c.now))
on('GET', '/api/billing/invoices', (c) => {
  const orderId = Number(c.query.orderId)
  db.order(orderId)
  return db.s.invoices.filter((v) => v.orderId === orderId).sort((a, b) => b.id - a.id)
})
on('GET', '/api/billing/invoices/by-number/:n', (c) => {
  const n = decodeURIComponent(c.match[0]).trim().toUpperCase()
  const v = db.s.invoices.find((x) => x.invoiceNumber === n)
  if (!v) throw new ApiFail(404, `Invoice not found with number ${n}`)
  return v
})
on('GET', '/api/billing/invoices/:id', (c) => db.invoice(id(c)))
on(
  'PATCH',
  '/api/billing/invoices/:id/status',
  (c) => {
    if (c.body.status !== 'CANCELLED') throw new ApiFail(400, 'Only CANCELLED can be set through this endpoint')
    return db.cancelInvoice(id(c))
  },
  { admin: true },
)
on('GET', '/api/billing/invoices/:id/print', (c) => printHtml(db.invoice(id(c))))

// ----- payments -----

on('GET', '/api/payments', () => [...db.s.payments].sort(newestFirst))
on('GET', '/api/payments/pending', () => db.s.payments.filter((p) => p.status === 'PENDING').sort(newestFirst))
on('GET', '/api/payments/invoice/:id', (c) => {
  const invoiceId = id(c)
  db.invoice(invoiceId)
  return db.s.payments.filter((p) => p.invoiceId === invoiceId).sort(newestFirst)
})
on('GET', '/api/payments/:id', (c) => db.payment(id(c)))
on('POST', '/api/payments', (c) => db.createPayment(c.body, c.user, c.now))
on('POST', '/api/payments/:id/confirm', (c) => db.confirmPayment(id(c), c.user, c.now))
on('POST', '/api/payments/:id/fail', (c) => db.closePending(id(c), 'FAILED', c.now))
on('POST', '/api/payments/:id/cancel', (c) => db.closePending(id(c), 'CANCELLED', c.now))
on('POST', '/api/payments/:id/refund', (c) => db.refundPayment(id(c), c.body, c.user, c.now), { admin: true })

// ----- reports -----

on('GET', '/api/reports/inventory', (c) => db.inventoryReport(c.query.lowStockOnly === 'true'), { admin: true })
on('GET', '/api/reports/daily-sales', (c) => db.dailySales(c.query.date || isoDay(c.now)), { admin: true })
on('GET', '/api/reports/sales', (c) => db.salesRange(c.query.from ?? '', c.query.to ?? ''), { admin: true })
on('GET', '/api/reports/product-sales', (c) => db.productSales(c.query.from ?? '', c.query.to ?? '', Number(c.query.limit ?? 10)), {
  admin: true,
})

// ----- notifications & audit -----

on('GET', '/api/notifications', () => [...db.s.notifications].sort(newestFirst), { admin: true })
on('GET', '/api/notifications/recipient', (c) =>
  db.s.notifications.filter((n) => n.recipient.toLowerCase() === (c.query.email ?? '').toLowerCase()).sort(newestFirst), { admin: true },
)
on('GET', '/api/notifications/type', (c) => db.s.notifications.filter((n) => n.type === c.query.type).sort(newestFirst), { admin: true })
on(
  'POST',
  '/api/notifications',
  (c) => {
    const recipient = String(c.body.recipient ?? '').trim()
    const type = String(c.body.type ?? '').trim()
    const message = String(c.body.message ?? '').trim()
    const errors: Record<string, string> = {}
    if (!/^\S+@\S+\.\S+$/.test(recipient)) errors.recipient = 'Enter a valid email address'
    if (!type) errors.type = 'Type is required'
    if (!message) errors.message = 'Message is required'
    if (Object.keys(errors).length) throw new ApiFail(400, 'Validation failed', errors)
    return db.notify(recipient, type, message, c.now)
  },
  { admin: true },
)

on(
  'GET',
  '/api/admin/audit-logs',
  (c) => {
    const q = c.query
    const { page, size } = pageArgs(q, 100, 25)
    const dir = q.direction === 'ASC' ? 1 : -1
    const list = db.s.audit
      .filter(
        (a) =>
          (!q.action || a.action === (q.action as AuditAction)) &&
          (!q.actorUserId || a.actorUserId === Number(q.actorUserId)) &&
          (!q.targetId || a.targetId === Number(q.targetId)) &&
          (!q.fromDate || a.createdAt >= q.fromDate) &&
          (!q.toDate || a.createdAt <= q.toDate),
      )
      .sort((a, b) => (a.createdAt < b.createdAt ? -dir : a.createdAt > b.createdAt ? dir : (a.id - b.id) * dir))
    return pageResponse(list, page, size)
  },
  { admin: true },
)

// ---------- Invoice print view ----------

function esc(s: string | null | undefined) {
  return (s ?? '').replace(/[&<>"']/g, (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!)
}

function printHtml(v: Invoice): string {
  const money = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })
  const order = db.s.orders.find((o) => o.id === v.orderId)
  const rows = v.items
    .map((i, n) => {
      const p = db.s.products.find((x) => x.id === i.productId)
      return `<tr><td>${n + 1}</td><td><strong>${esc(p?.name ?? `Product ${i.productId}`)}</strong><br><span class="muted">${esc(p?.sku)} · ${esc(p?.purity.replace('K', '') ?? '')}${p && p.purity.startsWith('K') ? 'K' : ''}</span></td><td class="r">${i.quantity}</td><td class="r">${i.netWeight.toFixed(3)} g</td><td class="r">${money.format(i.ratePerGram)}</td><td class="r">${money.format(i.metalValue)}</td><td class="r">${money.format(i.makingCharge)}</td><td class="r">${money.format(i.lineTotal)}</td></tr>`
    })
    .join('')
  const created = new Date(v.createdAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Invoice ${esc(v.invoiceNumber)}</title>
<style>
  @page { size: A4; margin: 14mm; }
  body { font-family: Georgia, 'Times New Roman', serif; color: #2a1a1f; background: #fdf8f3; margin: 0; padding: 32px; }
  .sheet { max-width: 820px; margin: 0 auto; background: #fff; border: 1px solid #eee2d4; border-top: 6px solid #832729; padding: 36px 40px; }
  header { display: flex; justify-content: space-between; align-items: flex-start; border-bottom: 2px solid #d4af37; padding-bottom: 18px; }
  h1 { font-size: 26px; letter-spacing: .18em; color: #832729; margin: 0; }
  .tag { color: #a87c22; font-style: italic; margin-top: 4px; }
  .muted { color: #6f6064; font-size: 12px; }
  .meta { text-align: right; font-size: 14px; line-height: 1.6; }
  .meta strong { color: #832729; font-size: 18px; }
  .demo { display: inline-block; margin-top: 6px; padding: 2px 10px; border-radius: 999px; background: #f8eed9; color: #7a5a14; font: 11px system-ui, sans-serif; }
  .bill { display: flex; justify-content: space-between; gap: 24px; margin: 22px 0; font-size: 14px; line-height: 1.55; }
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th { text-align: left; font-weight: normal; color: #6f6064; border-bottom: 1px solid #eee2d4; padding: 8px 6px; font-family: system-ui, sans-serif; font-size: 12px; }
  td { padding: 10px 6px; border-bottom: 1px solid #f3ebe0; vertical-align: top; }
  .r { text-align: right; white-space: nowrap; }
  .totals { margin-left: auto; width: 320px; margin-top: 16px; font-size: 14px; }
  .totals div { display: flex; justify-content: space-between; padding: 5px 0; }
  .grand { border-top: 2px solid #d4af37; margin-top: 6px; padding-top: 10px !important; font-size: 20px; color: #832729; font-weight: bold; }
  footer { margin-top: 36px; display: flex; justify-content: space-between; font-size: 12px; color: #6f6064; }
  .sign { border-top: 1px solid #2a1a1f; padding-top: 6px; width: 200px; text-align: center; color: #2a1a1f; }
  .status { font-family: system-ui, sans-serif; font-size: 12px; padding: 2px 8px; border-radius: 6px; background: ${v.status === 'PAID' ? '#e7f3ec; color:#2e7d4f' : v.status === 'CANCELLED' ? '#fbeae8; color:#c0392b' : '#f8eed9; color:#7a5a14'}; }
  @media print { body { background: #fff; padding: 0; } .sheet { border: 0; padding: 0; } }
</style></head><body><div class="sheet">
<header><div><h1>JEWELLERY SHOP</h1><div class="tag">Fine gold, silver and platinum</div><div class="muted">GSTIN 08ABCDE1234F1Z5 · BIS hallmarked jewellery</div><span class="demo">Demo mode · sample data</span></div>
<div class="meta">Tax invoice<br><strong>${esc(v.invoiceNumber)}</strong><br>${created}<br>Order ${esc(order?.orderNumber ?? `#${v.orderId}`)}<br><span class="status">${v.status.charAt(0) + v.status.slice(1).toLowerCase()}</span></div></header>
<div class="bill"><div><span class="muted">Billed to</span><br><strong>${esc(v.customerName)}</strong><br>${esc(v.customerAddress)}<br>${esc(v.customerPhone)}${v.customerEmail ? ` · ${esc(v.customerEmail)}` : ''}</div>
<div style="text-align:right"><span class="muted">Rates</span><br>As fixed on the order<br><span class="muted">Making charges as per design</span></div></div>
<table><thead><tr><th>#</th><th>Item</th><th class="r">Qty</th><th class="r">Net wt</th><th class="r">Rate / g</th><th class="r">Metal value</th><th class="r">Making</th><th class="r">Amount</th></tr></thead><tbody>${rows}</tbody></table>
<div class="totals"><div><span>Subtotal</span><span>${money.format(v.subtotal)}</span></div><div><span>Discount</span><span>− ${money.format(v.discount)}</span></div><div><span>Taxable value</span><span>${money.format(v.taxableAmount)}</span></div><div><span>GST (3%)</span><span>${money.format(v.tax)}</span></div><div class="grand"><span>Total</span><span>${money.format(v.grandTotal)}</span></div></div>
<footer><div>Thank you for shopping with us.<br>Goods once sold can be exchanged within 7 days with this invoice.</div><div class="sign">Authorised signatory</div></footer>
</div><script>window.addEventListener('load', function () { setTimeout(function () { window.print() }, 300) })</script></body></html>`
}

// ---------- Adapter ----------

const STATUS_TEXT: Record<number, string> = {
  200: 'OK',
  201: 'Created',
  204: 'No Content',
  400: 'Bad Request',
  401: 'Unauthorized',
  403: 'Forbidden',
  404: 'Not Found',
  409: 'Conflict',
  500: 'Internal Server Error',
}

function parseBody(data: unknown): Body {
  if (typeof data === 'string' && data) {
    try {
      return JSON.parse(data) as Body
    } catch {
      return {}
    }
  }
  return data && typeof data === 'object' ? (data as Body) : {}
}

function queryOf(config: InternalAxiosRequestConfig, url: URL): Record<string, string> {
  const q: Record<string, string> = {}
  url.searchParams.forEach((v, k) => (q[k] = v))
  for (const [k, v] of Object.entries((config.params ?? {}) as Record<string, unknown>))
    if (v !== undefined && v !== null) q[k] = String(v)
  return q
}

const delay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

export async function demoAdapter(config: InternalAxiosRequestConfig): Promise<AxiosResponse> {
  const method = (config.method ?? 'get').toUpperCase()
  const url = new URL(config.url ?? '', 'http://demo.local')
  const path = url.pathname.replace(/\/+$/, '')
  await delay(150 + Math.random() * 150)

  const respond = (status: number, data: unknown, contentType = 'application/json'): AxiosResponse => ({
    data,
    status,
    statusText: STATUS_TEXT[status] ?? '',
    headers: new AxiosHeaders({ 'content-type': contentType }),
    config,
    request: {},
  })

  const fail = (status: number, message: string, fieldErrors: Record<string, string> | null = null): never => {
    const response = respond(status, {
      timestamp: new Date().toISOString(),
      status,
      error: STATUS_TEXT[status] ?? 'Error',
      message,
      path,
      fieldErrors,
    })
    throw new AxiosError(message, status >= 500 ? AxiosError.ERR_BAD_RESPONSE : AxiosError.ERR_BAD_REQUEST, config, {}, response)
  }

  let found: { route: Route; match: string[] } | null = null
  let pathMatched = false
  for (const route of routes) {
    const m = route.pattern.exec(path)
    if (!m) continue
    pathMatched = true
    if (route.method === method) {
      found = { route, match: m.slice(1) }
      break
    }
  }
  if (!found) {
    if (pathMatched) return fail(405, `Request method '${method}' is not supported`)
    console.warn(`[demo] No demo handler for ${method} ${path}`)
    return fail(404, `No demo data for ${method} ${path}`)
  }

  const user = userFromToken(config.headers?.get?.('Authorization') as string | null)
  if (!found.route.public && !user) return fail(401, 'Full authentication is required to access this resource')
  if (found.route.admin && user?.role !== 'ADMIN') return fail(403, 'Access denied')

  try {
    const result = found.route.handler({
      match: found.match,
      query: queryOf(config, url),
      body: parseBody(config.data),
      user: user!,
      now: new Date(),
    })
    if (method !== 'GET') save()
    if (typeof result === 'string') return respond(200, result, 'text/html;charset=UTF-8')
    if (result === null || result === undefined) return respond(method === 'DELETE' ? 204 : 200, '')
    // A copy, so later changes to the store never mutate data React Query already holds.
    return respond(method === 'POST' && /\/(orders|products|customers|payments|metal-rates|inventory|notifications|sales_staff|invoices)$/.test(path) ? 201 : 200, structuredClone(result))
  } catch (err) {
    if (err instanceof ApiFail) return fail(err.status, err.message, err.fieldErrors)
    console.error('[demo] handler failed', err)
    return fail(500, err instanceof Error ? err.message : 'Demo backend error')
  }
}

