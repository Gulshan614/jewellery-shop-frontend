/**
 * Demo mode only: an in-memory copy of the backend's business rules, so the app can be shown with
 * sample data and no server. Loaded lazily from `api/client.ts` when VITE_DEMO=true; never part of
 * the normal bundle. Rules follow the Spring Boot backend (OrderService, InvoiceService,
 * PaymentService, reporting SQL) closely enough for every screen to behave the same way.
 */
import type {
  AuditLog,
  BillCalculationRequest,
  BillCalculationResponse,
  Customer,
  CustomerRequest,
  DailySales,
  Invoice,
  InventorySummary,
  MetalRate,
  MetalRateRequest,
  Notification,
  Order,
  OrderItem,
  Payment,
  Product,
  ProductRequest,
  ProductSales,
  SalesRange,
  SalesSummary,
  StockMovement,
} from '../types/api'
import {
  ORDER_PAYMENT_STATUS_NEXT,
  ORDER_STATUS_NEXT,
  PURITY_METAL,
  type AuditAction,
  type MovementType,
  type OrderPaymentStatus,
  type OrderStatus,
  type PaymentMethod,
  type PaymentStatus,
  type Purity,
  type Role,
} from '../types/enums'

// ---------- Basics ----------

export interface DemoUser {
  id: number
  name: string
  email: string
  password: string
  role: Role
  active: boolean
  createdAt: string
}

export interface InventoryRecord {
  productId: number
  availableQuantity: number
  reorderLevel: number
  updatedAt: string
}

export interface DemoState {
  /** Local date the data was seeded for; a new day re-seeds so "today" stays today. */
  seededOn: string
  seq: Record<string, number>
  users: DemoUser[]
  products: Product[]
  rates: MetalRate[]
  inventory: InventoryRecord[]
  movements: StockMovement[]
  customers: Customer[]
  orders: Order[]
  invoices: Invoice[]
  payments: Payment[]
  notifications: Notification[]
  audit: AuditLog[]
}

/** A failed request: becomes an AxiosError whose body has the backend's ApiError shape. */
export class ApiFail extends Error {
  readonly status: number
  readonly fieldErrors: Record<string, string> | null
  constructor(status: number, message: string, fieldErrors: Record<string, string> | null = null) {
    super(message)
    this.status = status
    this.fieldErrors = fieldErrors
  }
}

export const notFound = (what: string, id: number | string) => new ApiFail(404, `${what} not found with id ${id}`)
export const invalid = (message: string, fieldErrors: Record<string, string> | null = null) =>
  new ApiFail(400, message, fieldErrors)
export const conflict = (message: string) => new ApiFail(409, message)

export const r2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100
export const r3 = (n: number) => Math.round((n + Number.EPSILON) * 1000) / 1000

const pad = (n: number, w = 2) => String(n).padStart(w, '0')

/** Backend LocalDateTime format (server local time, no zone): yyyy-MM-ddTHH:mm:ss. */
export function ts(d: Date): string {
  return `${isoDay(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`
}
export function isoDay(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}
export function parseTime(value: string): Date {
  return new Date(value.length === 10 ? `${value}T00:00:00` : value)
}

const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' })

const SALE_STATUSES: OrderStatus[] = ['CONFIRMED', 'IN_PROGRESS', 'READY_FOR_BILLING', 'COMPLETED', 'DELIVERED']
const HOLDS_STOCK: OrderStatus[] = ['CONFIRMED', 'IN_PROGRESS', 'READY_FOR_BILLING']
const SUCCESSFUL: PaymentStatus[] = ['COMPLETED', 'PARTIALLY_REFUNDED', 'REFUNDED']
const RESERVED: PaymentStatus[] = ['PENDING', ...SUCCESSFUL]
const TAX_RATE = 3
export const SHOP_ADMIN_EMAIL = 'admin@demo.shop'

// ---------- The shop ----------

export class DemoDb {
  readonly s: DemoState

  constructor(state: DemoState) {
    this.s = state
  }

  nextId(key: string): number {
    this.s.seq[key] = (this.s.seq[key] ?? 0) + 1
    return this.s.seq[key]
  }

  // ----- audit & notifications -----

  log(action: AuditAction, actor: DemoUser | null, targetType: string, targetId: number, details: string, at: Date) {
    this.s.audit.push({
      id: this.nextId('audit'),
      actorUserId: actor?.id ?? null,
      actorEmail: actor?.email ?? null,
      action,
      targetType,
      targetId,
      details,
      createdAt: ts(at),
    })
  }

  notify(recipient: string, type: string, message: string, at: Date, eventId: string | null = null): Notification {
    const n: Notification = {
      id: this.nextId('notification'),
      eventId,
      recipient,
      type,
      message,
      // Email sending is off, so notifications stay in-app with status CREATED.
      status: 'CREATED',
      attemptCount: 0,
      lastError: null,
      nextAttemptAt: null,
      sentAt: null,
      createdAt: ts(at),
    }
    this.s.notifications.push(n)
    return n
  }

  // ----- users -----

  user(id: number): DemoUser {
    const u = this.s.users.find((x) => x.id === id)
    if (!u) throw notFound('User', id)
    return u
  }

  createStaff(body: { name?: string; email?: string; password?: string }, actor: DemoUser, at: Date): DemoUser {
    const name = (body.name ?? '').trim()
    const email = (body.email ?? '').trim().toLowerCase()
    const errors: Record<string, string> = {}
    if (!name) errors.name = 'Name is required'
    if (!/^\S+@\S+\.\S+$/.test(email)) errors.email = 'Enter a valid email address'
    if (!body.password || body.password.length < 8) errors.password = 'Password must be at least 8 characters'
    if (Object.keys(errors).length) throw invalid('Validation failed', errors)
    if (this.s.users.some((u) => u.email === email)) throw conflict(`Email already exists: ${email}`)
    const u: DemoUser = {
      id: this.nextId('user'),
      name,
      email,
      password: body.password!,
      role: 'SALES_STAFF',
      active: true,
      createdAt: ts(at),
    }
    this.s.users.push(u)
    this.log('SALES_STAFF_CREATED', actor, 'USER', u.id, `Created sales staff ${u.email}`, at)
    return u
  }

  updateStaff(id: number, body: { name?: string; email?: string }, actor: DemoUser, at: Date): DemoUser {
    const u = this.staff(id)
    const name = (body.name ?? '').trim()
    const email = (body.email ?? '').trim().toLowerCase()
    if (!name || !/^\S+@\S+\.\S+$/.test(email))
      throw invalid('Validation failed', { ...(name ? {} : { name: 'Name is required' }), ...(/^\S+@\S+\.\S+$/.test(email) ? {} : { email: 'Enter a valid email address' }) })
    if (this.s.users.some((x) => x.email === email && x.id !== id)) throw conflict(`Email already exists: ${email}`)
    u.name = name
    u.email = email
    this.log('SALES_STAFF_UPDATED', actor, 'USER', u.id, `Updated sales staff ${u.email}`, at)
    return u
  }

  setStaffActive(id: number, active: boolean, actor: DemoUser, at: Date): DemoUser {
    const u = this.staff(id)
    u.active = active
    this.log(active ? 'SALES_STAFF_ACTIVATED' : 'SALES_STAFF_DEACTIVATED', actor, 'USER', u.id, `${active ? 'Activated' : 'Deactivated'} ${u.email}`, at)
    return u
  }

  staff(id: number): DemoUser {
    const u = this.s.users.find((x) => x.id === id && x.role === 'SALES_STAFF')
    if (!u) throw notFound('Sales staff', id)
    return u
  }

  // ----- products -----

  product(id: number): Product {
    const p = this.s.products.find((x) => x.id === id)
    if (!p) throw notFound('Product', id)
    return p
  }

  private checkProduct(body: Partial<ProductRequest>): ProductRequest {
    const errors: Record<string, string> = {}
    const name = (body.name ?? '').trim()
    const category = (body.category ?? '').trim()
    const gross = Number(body.grossWeight)
    const stone = Number(body.stoneWeight ?? 0)
    const making = Number(body.makingChargeValue)
    if (!name) errors.name = 'Name is required'
    if (!category) errors.category = 'Category is required'
    if (!body.metalType) errors.metalType = 'Metal type is required'
    if (!body.purity) errors.purity = 'Purity is required'
    else if (body.metalType && PURITY_METAL[body.purity] !== body.metalType)
      errors.purity = `Purity ${body.purity} does not belong to ${body.metalType}`
    if (!(gross > 0)) errors.grossWeight = 'Gross weight must be greater than 0'
    if (stone < 0) errors.stoneWeight = 'Stone weight cannot be negative'
    else if (gross > 0 && stone >= gross) errors.stoneWeight = 'Stone weight must be less than gross weight'
    if (!body.makingChargeType) errors.makingChargeType = 'Making charge type is required'
    if (!(making >= 0)) errors.makingChargeValue = 'Making charge cannot be negative'
    else if (body.makingChargeType === 'PERCENTAGE' && making > 100)
      errors.makingChargeValue = 'Percentage making charge cannot exceed 100'
    if (Object.keys(errors).length) throw invalid('Validation failed', errors)
    return { ...(body as ProductRequest), name, category, grossWeight: gross, stoneWeight: stone, makingChargeValue: making }
  }

  createProduct(body: Partial<ProductRequest>, at: Date): Product {
    const b = this.checkProduct(body)
    const id = this.nextId('product')
    const p: Product = {
      id,
      sku: `${b.metalType}-${pad(id, 6)}`,
      name: b.name,
      category: b.category,
      metalType: b.metalType,
      purity: b.purity,
      grossWeight: r3(b.grossWeight),
      stoneWeight: r3(b.stoneWeight),
      netWeight: r3(b.grossWeight - b.stoneWeight),
      makingChargeType: b.makingChargeType,
      makingChargeValue: r2(b.makingChargeValue),
      active: true,
      createdAt: ts(at),
      updatedAt: ts(at),
    }
    this.s.products.push(p)
    return p
  }

  updateProduct(id: number, body: Partial<ProductRequest>, at: Date): Product {
    const p = this.product(id)
    const b = this.checkProduct(body)
    Object.assign(p, {
      name: b.name,
      category: b.category,
      metalType: b.metalType,
      purity: b.purity,
      grossWeight: r3(b.grossWeight),
      stoneWeight: r3(b.stoneWeight),
      netWeight: r3(b.grossWeight - b.stoneWeight),
      makingChargeType: b.makingChargeType,
      makingChargeValue: r2(b.makingChargeValue),
      updatedAt: ts(at),
    })
    return p
  }

  // ----- metal rates -----

  /** The rate in force at a moment: the latest one whose effectiveFrom is not after it. */
  rateAt(purity: Purity, at: Date): MetalRate | null {
    const t = ts(at)
    let best: MetalRate | null = null
    for (const r of this.s.rates) {
      if (r.purity !== purity || r.effectiveFrom > t) continue
      if (!best || r.effectiveFrom > best.effectiveFrom || (r.effectiveFrom === best.effectiveFrom && r.id > best.id)) best = r
    }
    return best
  }

  createRate(body: Partial<MetalRateRequest>, actor: DemoUser, at: Date): MetalRate {
    const errors: Record<string, string> = {}
    const rate = Number(body.ratePerGram)
    if (!body.metalType) errors.metalType = 'Metal type is required'
    if (!body.purity) errors.purity = 'Purity is required'
    else if (body.metalType && PURITY_METAL[body.purity] !== body.metalType)
      errors.purity = `Purity ${body.purity} does not belong to ${body.metalType}`
    if (!(rate > 0)) errors.ratePerGram = 'Rate per gram must be greater than 0'
    if (Object.keys(errors).length) throw invalid('Validation failed', errors)
    const effective = body.effectiveFrom ? parseTime(body.effectiveFrom) : at
    if (Number.isNaN(effective.getTime())) throw invalid('Validation failed', { effectiveFrom: 'Enter a valid date and time' })
    const r: MetalRate = {
      id: this.nextId('rate'),
      metalType: body.metalType!,
      purity: body.purity!,
      ratePerGram: r2(rate),
      currency: 'INR',
      effectiveFrom: ts(effective),
      remarks: body.remarks?.trim() || null,
      createdBy: actor.email,
      createdAt: ts(at),
    }
    this.s.rates.push(r)
    this.log('METAL_RATE_CREATED', actor, 'METAL_RATE', r.id, `${r.purity} ${r.ratePerGram} INR/g from ${r.effectiveFrom}`, at)
    return r
  }

  deleteRate(id: number, actor: DemoUser, at: Date) {
    const r = this.s.rates.find((x) => x.id === id)
    if (!r) throw notFound('Metal rate', id)
    if (r.effectiveFrom <= ts(at)) throw invalid('Only scheduled rates that have not taken effect yet can be deleted')
    this.s.rates = this.s.rates.filter((x) => x.id !== id)
    this.log('METAL_RATE_DELETED', actor, 'METAL_RATE', id, `${r.purity} ${r.ratePerGram} INR/g from ${r.effectiveFrom}`, at)
  }

  // ----- inventory -----

  inv(productId: number): InventoryRecord | undefined {
    return this.s.inventory.find((i) => i.productId === productId)
  }

  invOr404(productId: number): InventoryRecord {
    const i = this.inv(productId)
    if (!i) throw new ApiFail(404, `Inventory not found for product ${productId}`)
    return i
  }

  private move(
    i: InventoryRecord,
    type: MovementType,
    change: number,
    at: Date,
    by: DemoUser | null,
    reason: string | null,
    ref: { type: string; id: string } | null = null,
  ) {
    i.availableQuantity += change
    i.updatedAt = ts(at)
    this.s.movements.push({
      id: this.nextId('movement'),
      productId: i.productId,
      movementType: type,
      quantityChange: change,
      balanceAfter: i.availableQuantity,
      referenceType: ref?.type ?? null,
      referenceId: ref?.id ?? null,
      reason,
      createdBy: by?.email ?? null,
      createdAt: ts(at),
    })
    if (change < 0 && i.availableQuantity <= i.reorderLevel) {
      const p = this.product(i.productId)
      this.notify(
        SHOP_ADMIN_EMAIL,
        'LOW_STOCK',
        `Low stock: ${p.name} (${p.sku}) has ${i.availableQuantity} left, reorder level ${i.reorderLevel}`,
        at,
        `low-stock-${i.productId}-${this.s.seq.movement}`,
      )
    }
  }

  createInventory(body: { productId?: number; initialQuantity?: number; reorderLevel?: number }, by: DemoUser, at: Date) {
    const productId = Number(body.productId)
    this.product(productId)
    const qty = Number(body.initialQuantity ?? 0)
    const reorder = Number(body.reorderLevel ?? 0)
    const errors: Record<string, string> = {}
    if (!Number.isInteger(qty) || qty < 0) errors.initialQuantity = 'Initial quantity must be 0 or more'
    if (!Number.isInteger(reorder) || reorder < 0) errors.reorderLevel = 'Reorder level must be 0 or more'
    if (Object.keys(errors).length) throw invalid('Validation failed', errors)
    if (this.inv(productId)) throw conflict(`Inventory already exists for product ${productId}`)
    const i: InventoryRecord = { productId, availableQuantity: 0, reorderLevel: reorder, updatedAt: ts(at) }
    this.s.inventory.push(i)
    if (qty > 0) this.move(i, 'STOCK_IN', qty, at, by, 'Opening stock')
    return i
  }

  stockIn(productId: number, body: { quantity?: number; reason?: string }, by: DemoUser, at: Date) {
    const i = this.invOr404(productId)
    const qty = Number(body.quantity)
    if (!Number.isInteger(qty) || qty < 1) throw invalid('Validation failed', { quantity: 'Quantity must be at least 1' })
    this.move(i, 'STOCK_IN', qty, at, by, body.reason?.trim() || null)
    return i
  }

  adjust(productId: number, body: { quantityChange?: number; reason?: string }, by: DemoUser, at: Date) {
    const i = this.invOr404(productId)
    const change = Number(body.quantityChange)
    if (!Number.isInteger(change) || change === 0)
      throw invalid('Validation failed', { quantityChange: 'Quantity change must be a non-zero whole number' })
    if (!body.reason?.trim()) throw invalid('Validation failed', { reason: 'A reason is required for an adjustment' })
    if (i.availableQuantity + change < 0)
      throw conflict(`Adjustment would make stock negative (available ${i.availableQuantity})`)
    this.move(i, 'ADJUSTMENT', change, at, by, body.reason.trim())
    return i
  }

  setReorderLevel(productId: number, level: number, at: Date) {
    const i = this.invOr404(productId)
    if (!Number.isInteger(level) || level < 0) throw invalid('Validation failed', { reorderLevel: 'Reorder level must be 0 or more' })
    i.reorderLevel = level
    i.updatedAt = ts(at)
    return i
  }

  // ----- customers -----

  customer(id: number): Customer {
    const c = this.s.customers.find((x) => x.id === id)
    if (!c) throw notFound('Customer', id)
    return c
  }

  saveCustomer(id: number | null, body: Partial<CustomerRequest>, at: Date): Customer {
    const name = (body.name ?? '').trim()
    const phone = (body.phone ?? '').trim()
    const email = (body.email ?? '').trim().toLowerCase()
    const address = (body.address ?? '').trim()
    const errors: Record<string, string> = {}
    if (!name) errors.name = 'Name is required'
    if (!/^\d{10}$/.test(phone)) errors.phone = 'Phone must be exactly 10 digits'
    if (email && !/^\S+@\S+\.\S+$/.test(email)) errors.email = 'Enter a valid email address'
    if (Object.keys(errors).length) throw invalid('Validation failed', errors)
    if (this.s.customers.some((c) => c.phone === phone && c.id !== id))
      throw conflict(`A customer with phone ${phone} already exists`)
    if (email && this.s.customers.some((c) => c.email === email && c.id !== id))
      throw conflict(`A customer with email ${email} already exists`)
    if (id != null) {
      const c = this.customer(id)
      Object.assign(c, { name, phone, email, address })
      return c
    }
    const c: Customer = { id: this.nextId('customer'), name, phone, email, address, createdAt: ts(at), active: true }
    this.s.customers.push(c)
    return c
  }

  // ----- orders -----

  order(id: number): Order {
    const o = this.s.orders.find((x) => x.id === id)
    if (!o) throw notFound('Order', id)
    return o
  }

  private newOrderNumber(at: Date): string {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
    const day = isoDay(at).replaceAll('-', '')
    for (;;) {
      let suffix = ''
      for (let i = 0; i < 8; i++) suffix += alphabet[Math.floor(Math.random() * alphabet.length)]
      const n = `ORD-${day}-${suffix}`
      if (!this.s.orders.some((o) => o.orderNumber === n)) return n
    }
  }

  private priceLine(productId: number, quantity: number, at: Date): OrderItem {
    const p = this.product(productId)
    if (!p.active) throw invalid(`Product ${p.id} is inactive and cannot be ordered`)
    if (!Number.isInteger(quantity) || quantity < 1) throw invalid('Validation failed', { 'items.quantity': 'Quantity must be at least 1' })
    const i = this.inv(p.id)
    if (!i || i.availableQuantity < quantity)
      throw conflict(`Insufficient stock for ${p.name} (requested ${quantity}, available ${i?.availableQuantity ?? 0})`)
    const rate = this.rateAt(p.purity, at)
    if (!rate) throw invalid(`No current ${p.metalType} ${p.purity} rate is set. Add today's rate first.`)
    const metalValue = r2(p.netWeight * rate.ratePerGram)
    const makingCharge = r2(
      p.makingChargeType === 'PER_GRAM'
        ? p.netWeight * p.makingChargeValue
        : p.makingChargeType === 'PERCENTAGE'
          ? (metalValue * p.makingChargeValue) / 100
          : p.makingChargeValue,
    )
    return {
      id: this.nextId('orderItem'),
      productId: p.id,
      productSku: p.sku,
      productName: p.name,
      quantity,
      netWeight: p.netWeight,
      metalRateId: rate.id,
      ratePerGram: rate.ratePerGram,
      metalValue,
      makingCharge,
      lineTotal: r2((metalValue + makingCharge) * quantity),
    }
  }

  createOrder(
    body: { customerId?: number; discountAmount?: number; items?: { productId: number; quantity: number }[] },
    by: DemoUser,
    at: Date,
  ): Order {
    const customer = this.customer(Number(body.customerId))
    if (!customer.active) throw invalid(`Customer ${customer.id} is inactive and cannot place orders`)
    const lines = body.items ?? []
    if (lines.length === 0) throw invalid('Validation failed', { items: 'An order needs at least one item' })
    const seen = new Set<number>()
    for (const l of lines) {
      if (seen.has(l.productId)) throw invalid(`Product ${l.productId} is listed more than once; use quantity instead`)
      seen.add(l.productId)
    }
    const items = lines.map((l) => this.priceLine(Number(l.productId), Number(l.quantity), at))
    const subtotal = r2(items.reduce((a, x) => a + x.lineTotal, 0))
    const discount = r2(Number(body.discountAmount ?? 0))
    if (discount < 0) throw invalid('Validation failed', { discountAmount: 'Discount cannot be negative' })
    if (discount > subtotal) throw invalid(`discountAmount ${discount.toFixed(2)} must not exceed the order subtotal ${subtotal.toFixed(2)}`)
    const taxable = r2(subtotal - discount)
    const tax = r2((taxable * TAX_RATE) / 100)
    const o: Order = {
      id: this.nextId('order'),
      orderNumber: this.newOrderNumber(at),
      customerId: customer.id,
      orderStatus: 'PENDING',
      paymentStatus: 'UNPAID',
      subtotalAmount: subtotal,
      discountAmount: discount,
      taxRatePercent: TAX_RATE,
      taxAmount: tax,
      totalAmount: r2(taxable + tax),
      items,
      createdBy: by.email,
      createdAt: ts(at),
      updatedBy: by.email,
      updatedAt: ts(at),
    }
    this.s.orders.push(o)
    this.log('ORDER_CREATED', by, 'ORDER', o.id, `${o.orderNumber} for customer ${o.customerId}, ${items.length} item(s), total ${o.totalAmount.toFixed(2)}`, at)
    return o
  }

  setOrderStatus(id: number, next: OrderStatus, by: DemoUser, at: Date): Order {
    const o = this.order(id)
    const current = o.orderStatus
    if (!ORDER_STATUS_NEXT[current]?.includes(next))
      throw invalid(`Order ${o.orderNumber} cannot move from ${current} to ${next}`)
    const customer = this.customer(o.customerId)
    if (next === 'CONFIRMED') {
      if (!customer.active) throw invalid(`Customer ${customer.id} is inactive and cannot place orders`)
      // Check every line first, so a refusal leaves the stock untouched.
      for (const item of o.items) {
        const i = this.inv(item.productId)
        if (!i || i.availableQuantity < item.quantity)
          throw conflict(
            `Insufficient stock for ${item.productName} (requested ${item.quantity}, available ${i?.availableQuantity ?? 0}). Add stock or change the order.`,
          )
      }
      for (const item of o.items)
        this.move(this.inv(item.productId)!, 'SALE', -item.quantity, at, by, `Order ${o.orderNumber} confirmed`, { type: 'ORDER', id: o.orderNumber })
    }
    if (next === 'CANCELLED') {
      const active = this.s.invoices.find((v) => v.orderId === o.id && v.status !== 'CANCELLED')
      if (active?.status === 'PAID')
        throw invalid(`Order ${o.orderNumber} cannot be cancelled because invoice ${active.invoiceNumber} is PAID. Refund the payment first`)
      if (active) this.cancelInvoice(active.id)
      if (HOLDS_STOCK.includes(current))
        for (const item of o.items) {
          const i = this.inv(item.productId)
          if (i) this.move(i, 'RETURN', item.quantity, at, by, `Order ${o.orderNumber} cancelled`, { type: 'ORDER', id: o.orderNumber })
        }
    }
    o.orderStatus = next
    o.updatedBy = by.email
    o.updatedAt = ts(at)
    this.log('ORDER_STATUS_CHANGED', by, 'ORDER', o.id, `${o.orderNumber} ${current} -> ${next}`, at)
    if (next === 'CONFIRMED' || next === 'CANCELLED')
      this.notify(
        customer.email || SHOP_ADMIN_EMAIL,
        `ORDER_${next}`,
        `Order ${o.orderNumber} for ${customer.name} was ${next === 'CONFIRMED' ? 'confirmed' : 'cancelled'} (${o.items.length} item(s), total ${inr.format(o.totalAmount)})`,
        at,
        `${o.orderNumber}-${next}`,
      )
    return o
  }

  setOrderPaymentStatus(id: number, next: OrderPaymentStatus, by: DemoUser | null, at: Date, checkMove = true): Order {
    const o = this.order(id)
    const current = o.paymentStatus
    if (current === next) return o
    if (checkMove && !ORDER_PAYMENT_STATUS_NEXT[current]?.includes(next))
      throw invalid(`Payment of order ${o.orderNumber} cannot move from ${current} to ${next}`)
    if ((o.orderStatus === 'CANCELLED' || o.orderStatus === 'REJECTED') && next !== 'REFUNDED')
      throw invalid(`Order ${o.orderNumber} is ${o.orderStatus}; only a refund can be recorded`)
    o.paymentStatus = next
    o.updatedBy = by?.email ?? o.updatedBy
    o.updatedAt = ts(at)
    this.log('ORDER_PAYMENT_STATUS_CHANGED', by, 'ORDER', o.id, `${o.orderNumber} payment ${current} -> ${next}`, at)
    return o
  }

  private closedForCollection(o: Order) {
    return o.paymentStatus === 'REFUNDED' || o.orderStatus === 'CANCELLED' || o.orderStatus === 'REJECTED'
  }

  // ----- billing -----

  invoice(id: number): Invoice {
    const v = this.s.invoices.find((x) => x.id === id)
    if (!v) throw notFound('Invoice', id)
    return v
  }

  createInvoice(orderId: number, at: Date): Invoice {
    const o = this.order(orderId)
    if (o.orderStatus !== 'CONFIRMED' && o.orderStatus !== 'READY_FOR_BILLING')
      throw invalid(
        `Order ${o.id} has status ${o.orderStatus} and cannot be invoiced. Only CONFIRMED or READY_FOR_BILLING orders can be invoiced`,
      )
    if (this.s.invoices.some((v) => v.orderId === o.id && v.status !== 'CANCELLED'))
      throw conflict(`An active invoice already exists for order ${o.id}`)
    const c = this.customer(o.customerId)
    const id = this.nextId('invoice')
    const v: Invoice = {
      id,
      invoiceNumber: `INV-${pad(id, 6)}`,
      customerId: c.id,
      orderId: o.id,
      status: 'GENERATED',
      createdAt: ts(at),
      items: o.items.map((i) => ({
        productId: i.productId,
        quantity: i.quantity,
        netWeight: i.netWeight,
        ratePerGram: i.ratePerGram,
        metalValue: i.metalValue,
        makingCharge: i.makingCharge,
        lineTotal: i.lineTotal,
      })),
      subtotal: o.subtotalAmount,
      discount: o.discountAmount,
      taxableAmount: r2(o.subtotalAmount - o.discountAmount),
      tax: o.taxAmount,
      grandTotal: o.totalAmount,
      customerName: c.name,
      customerPhone: c.phone,
      customerEmail: c.email || null,
      customerAddress: c.address || null,
    }
    this.s.invoices.push(v)
    return v
  }

  cancelInvoice(id: number): Invoice {
    const v = this.invoice(id)
    if (v.status === 'CANCELLED') return v
    const blocking = this.s.payments.some(
      (p) => p.invoiceId === v.id && (p.status === 'PENDING' || p.status === 'COMPLETED' || p.status === 'PARTIALLY_REFUNDED'),
    )
    if (blocking)
      throw invalid(`Invoice ${v.id} has payments that are pending, completed or partly refunded; cancel or refund them first`)
    v.status = 'CANCELLED'
    return v
  }

  calculate(body: BillCalculationRequest): BillCalculationResponse {
    if (!body.items?.length) throw invalid('Validation failed', { items: 'At least one item is required' })
    const items = body.items.map((i) => {
      const metalValue = r2(Number(i.netWeight) * Number(i.ratePerGram))
      const v = Number(i.makingChargeValue)
      const makingCharge = r2(
        i.makingChargeType === 'PER_GRAM' ? Number(i.netWeight) * v : i.makingChargeType === 'PERCENTAGE' ? (metalValue * v) / 100 : v,
      )
      return { productId: i.productId ?? null, metalValue, makingCharge, lineTotal: r2(metalValue + makingCharge) }
    })
    const subtotal = r2(items.reduce((a, x) => a + x.lineTotal, 0))
    const dv = Number(body.discountValue ?? 0)
    const discount = r2(
      Math.min(subtotal, body.discountType === 'PERCENTAGE' ? (subtotal * dv) / 100 : body.discountType === 'FLAT' ? dv : 0),
    )
    const taxable = r2(subtotal - discount)
    const tax = r2((taxable * TAX_RATE) / 100)
    return { items, subtotal, discount, taxableAmount: taxable, tax, grandTotal: r2(taxable + tax) }
  }

  // ----- payments -----

  payment(id: number): Payment {
    const p = this.s.payments.find((x) => x.id === id)
    if (!p) throw notFound('Payment', id)
    return p
  }

  private net(invoiceId: number, statuses: PaymentStatus[]) {
    return r2(
      this.s.payments
        .filter((p) => p.invoiceId === invoiceId && statuses.includes(p.status))
        .reduce((a, p) => a + p.amount - (p.refundedAmount ?? 0), 0),
    )
  }

  createPayment(
    body: { orderId?: number; amount?: number; paymentMethod?: PaymentMethod; externalReference?: string },
    by: DemoUser,
    at: Date,
  ): Payment {
    const orderId = Number(body.orderId)
    if (!(orderId > 0)) throw invalid('Order ID must be greater than zero')
    const amount = Number(body.amount)
    if (!(amount >= 0.01)) throw invalid('Payment amount must be at least 0.01')
    if (Math.abs(Math.round(amount * 100) - amount * 100) > 1e-6)
      throw invalid('Payment amount cannot have more than 2 decimal places')
    if (!body.paymentMethod) throw invalid('Payment method is required')
    const o = this.order(orderId)
    const v = this.s.invoices.find((x) => x.orderId === orderId && x.status !== 'CANCELLED')
    if (!v) throw new ApiFail(404, `No active invoice found for order ${orderId}`)
    if (v.status !== 'GENERATED')
      throw invalid(`Payments are accepted only for GENERATED invoices; invoice ${v.id} is ${v.status}`)
    if (this.closedForCollection(o)) throw invalid('This order is closed for collections')
    const outstanding = r2(v.grandTotal - this.net(v.id, RESERVED))
    if (amount > outstanding + 1e-9)
      throw invalid(`Payment exceeds the outstanding invoice amount: ${Math.max(0, outstanding).toFixed(2)}`)
    const p: Payment = {
      id: this.nextId('payment'),
      test: false,
      invoiceId: v.id,
      amount: r2(amount),
      paymentMethod: body.paymentMethod,
      status: 'PENDING',
      refundedAmount: null,
      currency: 'INR',
      createdBy: by.email,
      externalReference: body.externalReference?.trim() || null,
      refundReason: null,
      paymentDate: null,
      createdAt: ts(at),
      updatedAt: ts(at),
    }
    this.s.payments.push(p)
    return p
  }

  private syncOrder(v: Invoice, by: DemoUser | null, at: Date) {
    const received = this.net(v.id, SUCCESSFUL)
    const status: OrderPaymentStatus = received >= v.grandTotal ? 'PAID' : received > 0 ? 'PARTIALLY_PAID' : 'REFUNDED'
    this.setOrderPaymentStatus(v.orderId, status, by, at, false)
  }

  confirmPayment(id: number, by: DemoUser, at: Date): Payment {
    const p = this.payment(id)
    if (p.status !== 'PENDING') throw invalid(`Cannot change payment status from ${p.status} to COMPLETED`)
    const v = this.invoice(p.invoiceId)
    if (v.status !== 'GENERATED')
      throw invalid(`Payments are accepted only for GENERATED invoices; invoice ${v.id} is ${v.status}`)
    p.status = 'COMPLETED'
    p.paymentDate = ts(at)
    p.updatedAt = ts(at)
    if (this.net(v.id, SUCCESSFUL) >= v.grandTotal) v.status = 'PAID'
    this.syncOrder(v, by, at)
    return p
  }

  closePending(id: number, status: 'FAILED' | 'CANCELLED', at: Date): Payment {
    const p = this.payment(id)
    if (p.status !== 'PENDING') throw invalid(`Cannot change payment status from ${p.status} to ${status}`)
    p.status = status
    p.updatedAt = ts(at)
    return p
  }

  refundPayment(id: number, body: { amount?: number; reason?: string }, by: DemoUser, at: Date): Payment {
    const p = this.payment(id)
    if (p.status !== 'COMPLETED' && p.status !== 'PARTIALLY_REFUNDED')
      throw invalid(`Only completed payments can be refunded; payment ${p.id} is ${p.status}`)
    const amount = Number(body.amount)
    if (!(amount >= 0.01)) throw invalid('Refund amount must be at least 0.01')
    const reason = (body.reason ?? '').trim()
    if (!reason) throw invalid('Validation failed', { reason: 'A refund reason is required' })
    const refundable = r2(p.amount - (p.refundedAmount ?? 0))
    if (amount > refundable + 1e-9) throw invalid('Refund exceeds the remaining refundable amount')
    p.refundedAmount = r2((p.refundedAmount ?? 0) + amount)
    p.refundReason = p.refundReason ? `${p.refundReason}; ${reason}` : reason
    p.status = p.refundedAmount >= p.amount ? 'REFUNDED' : 'PARTIALLY_REFUNDED'
    p.updatedAt = ts(at)
    const v = this.invoice(p.invoiceId)
    if (v.status === 'PAID' && this.net(v.id, SUCCESSFUL) < v.grandTotal) v.status = 'GENERATED'
    this.syncOrder(v, by, at)
    return p
  }

  // ----- reports -----

  private summary(orders: Order[]): SalesSummary {
    const sale = orders.filter((o) => SALE_STATUSES.includes(o.orderStatus))
    const refunded = sale.filter((o) => o.paymentStatus === 'REFUNDED')
    const sum = (list: Order[], f: (o: Order) => number) => r2(list.reduce((a, o) => a + f(o), 0))
    const total = sum(sale, (o) => o.totalAmount)
    const refundedAmount = sum(refunded, (o) => o.totalAmount)
    return {
      orderCount: sale.length,
      subtotalAmount: sum(sale, (o) => o.subtotalAmount),
      discountAmount: sum(sale, (o) => o.discountAmount),
      taxAmount: sum(sale, (o) => o.taxAmount),
      totalAmount: total,
      refundedCount: refunded.length,
      refundedAmount,
      netAmount: r2(total - refundedAmount),
      cancelledCount: orders.filter((o) => o.orderStatus === 'CANCELLED').length,
    }
  }

  private ordersOn(day: string) {
    return this.s.orders.filter((o) => o.createdAt.slice(0, 10) === day)
  }

  dailySales(date: string): DailySales {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) throw invalid('date must be in yyyy-MM-dd format')
    return { date, summary: this.summary(this.ordersOn(date)) }
  }

  private checkRange(from: string, to: string): string[] {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) throw invalid('from and to must be in yyyy-MM-dd format')
    if (from > to) throw invalid('from must not be after to')
    const days: string[] = []
    const d = parseTime(from)
    while (isoDay(d) <= to) {
      days.push(isoDay(d))
      d.setDate(d.getDate() + 1)
      if (days.length > 366) throw invalid('Date range must not exceed 366 days')
    }
    return days
  }

  salesRange(from: string, to: string): SalesRange {
    const days = this.checkRange(from, to)
    const inRange = this.s.orders.filter((o) => o.createdAt.slice(0, 10) >= from && o.createdAt.slice(0, 10) <= to)
    return {
      from,
      to,
      totals: this.summary(inRange),
      days: days.map((day) => ({ date: day, summary: this.summary(this.ordersOn(day)) })),
    }
  }

  productSales(from: string, to: string, limit: number): ProductSales {
    this.checkRange(from, to)
    const lim = Math.min(100, Math.max(1, Math.floor(limit) || 10))
    const rows = new Map<number, { quantitySold: number; weightSold: number; revenue: number }>()
    for (const o of this.s.orders) {
      const day = o.createdAt.slice(0, 10)
      if (day < from || day > to || !SALE_STATUSES.includes(o.orderStatus) || o.paymentStatus === 'REFUNDED') continue
      for (const i of o.items) {
        const r = rows.get(i.productId) ?? { quantitySold: 0, weightSold: 0, revenue: 0 }
        r.quantitySold += i.quantity
        r.weightSold = r3(r.weightSold + i.netWeight * i.quantity)
        r.revenue = r2(r.revenue + i.lineTotal)
        rows.set(i.productId, r)
      }
    }
    const products = Array.from(rows.entries())
      .sort((a, b) => b[1].revenue - a[1].revenue || a[0] - b[0])
      .slice(0, lim)
      .map(([productId, r], idx) => {
        const p = this.s.products.find((x) => x.id === productId)
        return { rank: idx + 1, productId, sku: p?.sku ?? '', name: p?.name ?? `Product ${productId}`, category: p?.category ?? '', ...r }
      })
    return { from, to, limit: lim, products }
  }

  inventoryReport(lowOnly: boolean): InventorySummary {
    const all = this.s.inventory
      .map((i) => {
        const p = this.product(i.productId)
        return {
          productId: p.id,
          sku: p.sku,
          name: p.name,
          category: p.category,
          availableQuantity: i.availableQuantity,
          reorderLevel: i.reorderLevel,
          lowStock: i.availableQuantity <= i.reorderLevel,
        }
      })
      .sort((a, b) => a.name.localeCompare(b.name))
    const items = lowOnly ? all.filter((x) => x.lowStock) : all
    return {
      totalProducts: all.length,
      totalUnits: all.reduce((a, x) => a + x.availableQuantity, 0),
      lowStockCount: all.filter((x) => x.lowStock).length,
      items,
    }
  }
}
