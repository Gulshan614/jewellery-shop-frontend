/**
 * Demo mode only: sample data for "today". Everything is dated relative to the moment the demo
 * starts, so the counter always looks like it is mid-way through the current business day.
 * History is replayed through the same rules the handlers use (DemoDb), so orders, stock,
 * invoices, payments, notifications and the audit log all agree with each other.
 */
import type { ProductRequest } from '../types/api'
import type { MetalType, OrderStatus, PaymentMethod, Purity } from '../types/enums'
import { DemoDb, isoDay, r2, SHOP_ADMIN_EMAIL, ts, type DemoState, type DemoUser } from './db'

const MIN = 60_000
const DAY = 86_400_000

/** Small deterministic PRNG so the rate history looks the same on every start. */
function mulberry32(seed: number) {
  let a = seed
  return () => {
    a |= 0
    a = (a + 0x6d2b79f5) | 0
    let t = Math.imul(a ^ (a >>> 15), 1 | a)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

type P = [name: string, category: string, metal: MetalType, purity: Purity, gross: number, stone: number, making: ProductRequest['makingChargeType'], value: number]

const PRODUCTS: P[] = [
  ['Lakshmi Temple Necklace', 'Necklace', 'GOLD', 'K22', 38.5, 2.1, 'PERCENTAGE', 14],
  ['Bridal Kundan Choker Set', 'Necklace', 'GOLD', 'K22', 52.4, 6.8, 'PERCENTAGE', 16],
  ['Peacock Jhumka Earrings', 'Earrings', 'GOLD', 'K22', 12.6, 0.8, 'PER_GRAM', 650],
  ['Diamond Stud Earrings', 'Earrings', 'GOLD', 'K18', 3.2, 0.4, 'FIXED', 8500],
  ['Classic Plain Kada', 'Bangle', 'GOLD', 'K22', 24.8, 0, 'PER_GRAM', 550],
  ['Antique Bangle Pair', 'Bangle', 'GOLD', 'K22', 31.2, 1.5, 'PERCENTAGE', 12],
  ['Solitaire Engagement Ring', 'Ring', 'PLATINUM', 'PLATINUM_950', 5.6, 0.5, 'FIXED', 12000],
  ['Navratna Cocktail Ring', 'Ring', 'GOLD', 'K22', 6.4, 1.2, 'PER_GRAM', 700],
  ["Men's Signet Ring", 'Ring', 'GOLD', 'K22', 9.8, 0, 'PER_GRAM', 480],
  ['Rope Chain 20 inch', 'Chain', 'GOLD', 'K22', 15.2, 0, 'PERCENTAGE', 8],
  ['Italian Box Chain', 'Chain', 'GOLD', 'K18', 8.4, 0, 'PER_GRAM', 420],
  ['Om Pendant', 'Pendant', 'GOLD', 'K22', 4.2, 0, 'FIXED', 1800],
  ['Emerald Drop Pendant', 'Pendant', 'GOLD', 'K18', 5.1, 1.0, 'PERCENTAGE', 15],
  ['Silver Ghungroo Anklet Pair', 'Anklet', 'SILVER', 'SILVER_925', 42, 0, 'PER_GRAM', 35],
  ['Lakshmi Gold Coin 10 g', 'Coin', 'GOLD', 'K24', 10, 0, 'FIXED', 450],
  ['Silver Coin 20 g', 'Coin', 'SILVER', 'SILVER_925', 20, 0, 'FIXED', 150],
]

/** Stock at the end of the replay: [available, reorder level]; product 13 has no stock record. */
const STOCK: Record<number, [number, number]> = {
  1: [3, 2], 2: [0, 1], 3: [2, 3], 4: [6, 2], 5: [5, 2], 6: [4, 2], 7: [1, 2], 8: [7, 3],
  9: [2, 1], 10: [9, 3], 11: [6, 3], 12: [14, 5], 14: [11, 4], 15: [3, 5], 16: [18, 5],
}
const NOT_SET_UP = 13
const OFF_SALE = [9, 16]

const CUSTOMERS: [string, string, string, string][] = [
  ['Priya Sharma', '9829012345', 'priya.sharma@example.com', '14 Civil Lines, Jaipur, Rajasthan 302006'],
  ['Rahul Mehta', '9820154321', 'rahul.mehta@example.com', '7 Carter Road, Bandra West, Mumbai 400050'],
  ['Lakshmi Narayanan', '9840023456', 'lakshmi.n@example.com', '22 TTK Road, Alwarpet, Chennai 600018'],
  ['Arjun Reddy', '9848067890', 'arjun.reddy@example.com', 'Plot 41, Jubilee Hills, Hyderabad 500033'],
  ['Sneha Patel', '9824034567', 'sneha.patel@example.com', '9 C G Road, Navrangpura, Ahmedabad 380009'],
  ['Vikram Singh', '9839045678', 'vikram.singh@example.com', '3 Hazratganj, Lucknow, Uttar Pradesh 226001'],
  ['Kavita Joshi', '9822056789', 'kavita.joshi@example.com', '18 FC Road, Shivajinagar, Pune 411005'],
  ['Farhan Qureshi', '9811067890', 'farhan.q@example.com', '56 Chandni Chowk, Delhi 110006'],
]

type Step =
  | OrderStatus
  | 'invoice'
  | { pay: 'full' | number; method: PaymentMethod; confirm: boolean }
  | { refund: string }

interface OrderSpec {
  /** 0 = today (time picked inside today's opening hours), negative = days ago at `hour`. */
  day: number
  at: number
  customer: number
  items: [product: number, qty: number][]
  discount?: number
  by: 'admin' | 'ravi' | 'meera'
  steps: Step[]
}

const FULL_FLOW = (method: PaymentMethod): Step[] => [
  'CONFIRMED',
  'invoice',
  { pay: 'full', method, confirm: true },
  'IN_PROGRESS',
  'READY_FOR_BILLING',
  'COMPLETED',
  'DELIVERED',
]

const ORDERS: OrderSpec[] = [
  // Last week
  { day: -6, at: 11.2, customer: 7, items: [[16, 3], [12, 1]], by: 'meera', steps: FULL_FLOW('CASH').slice(0, 6) },
  { day: -5, at: 12.0, customer: 4, items: [[9, 1]], by: 'ravi', steps: FULL_FLOW('UPI') },
  {
    day: -4, at: 16.3, customer: 6, items: [[7, 1]], by: 'admin',
    steps: ['CONFIRMED', 'invoice', { pay: 'full', method: 'CARD', confirm: true }, { refund: 'Ring size not available in time; customer cancelled' }, 'CANCELLED'],
  },
  {
    day: -3, at: 13.2, customer: 1, items: [[5, 2]], by: 'ravi',
    steps: ['CONFIRMED', 'invoice', { pay: 0.5, method: 'CASH', confirm: true }, { pay: 'full', method: 'UPI', confirm: true }, 'IN_PROGRESS', 'READY_FOR_BILLING', 'COMPLETED', 'DELIVERED'],
  },
  { day: -2, at: 11.5, customer: 4, items: [[3, 1]], by: 'meera', steps: FULL_FLOW('CARD') },
  { day: -2, at: 17.1, customer: 3, items: [[11, 1]], by: 'ravi', steps: ['CONFIRMED', 'IN_PROGRESS', 'READY_FOR_BILLING'] },
  // Yesterday
  {
    day: -1, at: 10.7, customer: 8, items: [[2, 1]], discount: 5000, by: 'admin',
    steps: ['CONFIRMED', 'invoice', { pay: 0.6, method: 'BANK_TRANSFER', confirm: true }, { pay: 'full', method: 'CASH', confirm: true }, 'IN_PROGRESS', 'READY_FOR_BILLING', 'COMPLETED', 'DELIVERED'],
  },
  { day: -1, at: 12.25, customer: 2, items: [[6, 1]], by: 'ravi', steps: ['CONFIRMED', 'invoice', { pay: 0.3, method: 'CASH', confirm: true }, 'IN_PROGRESS'] },
  { day: -1, at: 15.5, customer: 3, items: [[7, 1]], by: 'meera', steps: ['REJECTED'] },
  { day: -1, at: 17.8, customer: 5, items: [[10, 1]], by: 'ravi', steps: FULL_FLOW('UPI').slice(0, 6) },
  // Today (at = position within today's opening hours so far, 0..1)
  {
    day: 0, at: 0.08, customer: 8, items: [[10, 1]], by: 'admin',
    steps: [...FULL_FLOW('UPI').slice(0, 6), { refund: 'Customer exchanged it for a heavier chain' }],
  },
  { day: 0, at: 0.18, customer: 6, items: [[8, 1]], by: 'meera', steps: ['CANCELLED'] },
  { day: 0, at: 0.3, customer: 4, items: [[14, 1]], by: 'ravi', steps: FULL_FLOW('CASH') },
  {
    day: 0, at: 0.45, customer: 7, items: [[15, 2]], by: 'meera',
    steps: ['CONFIRMED', 'invoice', { pay: 0.5, method: 'CASH', confirm: true }, { pay: 0.2, method: 'UPI', confirm: false }],
  },
  {
    day: 0, at: 0.6, customer: 2, items: [[4, 1], [11, 1]], by: 'admin',
    steps: ['CONFIRMED', 'invoice', { pay: 'full', method: 'CARD', confirm: true }, 'IN_PROGRESS', 'READY_FOR_BILLING', 'COMPLETED'],
  },
  {
    day: 0, at: 0.74, customer: 1, items: [[1, 1]], discount: 2000, by: 'ravi',
    steps: ['CONFIRMED', 'IN_PROGRESS', 'READY_FOR_BILLING', 'invoice', { pay: 'full', method: 'UPI', confirm: false }],
  },
  { day: 0, at: 0.88, customer: 5, items: [[5, 1]], by: 'meera', steps: ['CONFIRMED'] },
  { day: 0, at: 0.96, customer: 3, items: [[3, 1], [12, 1]], by: 'ravi', steps: [] },
]

/** Quieter older weeks, so 30-day reports and charts have a history behind this week. */
const HISTORY_PRODUCTS = [5, 10, 12, 14, 11, 8, 3, 6, 15, 4, 1, 16, 9]
const HISTORY_METHODS: PaymentMethod[] = ['CASH', 'UPI', 'CARD', 'UPI', 'BANK_TRANSFER']
for (let n = 0, day = -8; day >= -29; n++, day -= n % 3 === 0 ? 1 : 2) {
  ORDERS.push({
    day,
    at: 11 + ((n * 2.3) % 7),
    customer: (n % 8) + 1,
    items: [[HISTORY_PRODUCTS[n % HISTORY_PRODUCTS.length], n % 5 === 0 ? 2 : 1]],
    discount: n % 4 === 0 ? 1000 : undefined,
    by: n % 3 === 0 ? 'meera' : 'ravi',
    steps: FULL_FLOW(HISTORY_METHODS[n % HISTORY_METHODS.length]),
  })
}

export function buildSeed(now = new Date()): DemoState {
  const state: DemoState = {
    seededOn: isoDay(now),
    seq: {},
    users: [],
    products: [],
    rates: [],
    inventory: [],
    movements: [],
    customers: [],
    orders: [],
    invoices: [],
    payments: [],
    notifications: [],
    audit: [],
  }
  const db = new DemoDb(state)
  const rand = mulberry32(20261228)
  const todayStart = new Date(now)
  todayStart.setHours(0, 0, 0, 0)
  const dayAt = (offset: number, hour: number) => new Date(todayStart.getTime() + offset * DAY + hour * 3_600_000)
  const ago = (days: number) => new Date(now.getTime() - days * DAY)

  // Today's "opening hours so far": from 10 am, or the last 90 minutes when it is early.
  let openAt = dayAt(0, 10).getTime()
  if (now.getTime() - openAt < 90 * MIN) openAt = Math.max(todayStart.getTime() + 2 * MIN, now.getTime() - 90 * MIN)
  const closeAt = Math.max(openAt + MIN, now.getTime() - 8 * MIN)
  const rateTime = new Date(Math.max(todayStart.getTime() + MIN, Math.min(dayAt(0, 9.5).getTime(), openAt - 20 * MIN)))

  // ----- staff -----
  const mkUser = (name: string, email: string, role: DemoUser['role'], created: Date): DemoUser => {
    const u: DemoUser = { id: db.nextId('user'), name, email, password: 'demo1234', role, active: true, createdAt: ts(created) }
    state.users.push(u)
    return u
  }
  const admin = mkUser('Anita Sharma', SHOP_ADMIN_EMAIL, 'ADMIN', ago(180))
  const ravi = mkUser('Ravi Verma', 'ravi@demo.shop', 'SALES_STAFF', ago(120))
  const meera = mkUser('Meera Iyer', 'meera@demo.shop', 'SALES_STAFF', ago(45))
  db.log('SALES_STAFF_CREATED', admin, 'USER', ravi.id, `Created sales staff ${ravi.email}`, ago(120))
  db.log('SALES_STAFF_CREATED', admin, 'USER', meera.id, `Created sales staff ${meera.email}`, ago(45))
  const staff = { admin, ravi, meera }

  // ----- metal rates: 30 days of history plus this morning's, and one scheduled for tomorrow -----
  const walk = (target: number, step: number) => {
    const v = [target]
    for (let k = 1; k <= 30; k++) v.push(v[k - 1] * (1 - 0.0016 - (rand() - 0.5) * 0.011))
    return v.map((x) => Math.round(x / step) * step)
  }
  const gold24 = walk(7850, 1)
  const silver = walk(92, 0.5)
  const platinum = walk(3150, 1)
  for (let k = 30; k >= 0; k--) {
    const at = k === 0 ? rateTime : dayAt(-k, 9.5 + Math.floor(rand() * 20) / 60)
    const remarks = k === 0 ? 'Morning rate, IBJA opening' : 'Daily opening rate'
    const add = (metalType: MetalType, purity: Purity, ratePerGram: number) =>
      db.createRate({ metalType, purity, ratePerGram, effectiveFrom: ts(at), remarks }, admin, at)
    add('GOLD', 'K24', gold24[k])
    add('GOLD', 'K22', Math.round(gold24[k] * 0.9172))
    add('GOLD', 'K18', Math.round(gold24[k] * 0.7503))
    add('SILVER', 'SILVER_925', silver[k])
    add('PLATINUM', 'PLATINUM_950', platinum[k])
  }
  const scheduleAt = new Date(Math.max(rateTime.getTime(), now.getTime() - 25 * MIN))
  db.createRate(
    { metalType: 'GOLD', purity: 'K22', ratePerGram: 7235, effectiveFrom: ts(dayAt(1, 9.5)), remarks: 'Scheduled: tomorrow opening' },
    admin,
    scheduleAt,
  )

  // ----- products, customers, stock -----
  PRODUCTS.forEach(([name, category, metalType, purity, grossWeight, stoneWeight, makingChargeType, makingChargeValue], i) => {
    const created = i + 1 === NOT_SET_UP ? ago(1) : ago(90 - i * 3)
    db.createProduct({ name, category, metalType, purity, grossWeight, stoneWeight, makingChargeType, makingChargeValue }, created)
  })
  CUSTOMERS.forEach(([name, phone, email, address], i) => db.saveCustomer(null, { name, phone, email, address }, ago(150 - i * 12)))
  for (const id of Object.keys(STOCK).map(Number))
    db.createInventory({ productId: id, initialQuantity: 50, reorderLevel: STOCK[id][1] }, admin, ago(35))
  db.stockIn(1, { quantity: 2, reason: 'Karigar delivery' }, admin, ago(9))
  db.stockIn(12, { quantity: 6, reason: 'Karigar delivery' }, admin, ago(9))

  // ----- orders, replayed in time order -----
  const timed = ORDERS.map((o) => ({
    ...o,
    time: o.day === 0 ? new Date(openAt + o.at * (closeAt - openAt)) : dayAt(o.day, o.at),
  })).sort((a, b) => a.time.getTime() - b.time.getTime())

  const reference = (method: PaymentMethod) => {
    const digits = (n: number) => Array.from({ length: n }, () => Math.floor(rand() * 10)).join('')
    if (method === 'UPI') return `UPI${digits(12)}`
    if (method === 'CARD') return `CARD-xx${digits(4)}`
    if (method === 'BANK_TRANSFER') return `NEFT-HDFC${digits(8)}`
    return undefined
  }

  for (const spec of timed) {
    const by = staff[spec.by]
    const gap = spec.day === 0 ? 4 * MIN : 22 * MIN
    let k = 0
    const stepTime = () => {
      k++
      const t = spec.time.getTime() + k * gap
      return new Date(spec.day === 0 ? Math.min(t, now.getTime() - 60_000 + k * 1000) : t)
    }
    const order = db.createOrder(
      { customerId: spec.customer, discountAmount: spec.discount, items: spec.items.map(([productId, quantity]) => ({ productId, quantity })) },
      by,
      spec.time,
    )
    let lastPayment = 0
    for (const step of spec.steps) {
      const at = stepTime()
      if (typeof step === 'string') {
        if (step === 'invoice') db.createInvoice(order.id, at)
        else db.setOrderStatus(order.id, step, by, at)
      } else if ('pay' in step) {
        const inv = state.invoices.find((v) => v.orderId === order.id && v.status !== 'CANCELLED')!
        const reserved = state.payments
          .filter((p) => p.invoiceId === inv.id && p.status !== 'FAILED' && p.status !== 'CANCELLED')
          .reduce((a, p) => a + p.amount - (p.refundedAmount ?? 0), 0)
        const amount = step.pay === 'full' ? r2(inv.grandTotal - reserved) : Math.round((inv.grandTotal * step.pay) / 100) * 100
        const p = db.createPayment(
          { orderId: order.id, amount, paymentMethod: step.method, externalReference: reference(step.method) },
          by,
          at,
        )
        lastPayment = p.id
        if (step.confirm) db.confirmPayment(p.id, admin, new Date(at.getTime() + (spec.day === 0 ? 500 : 3 * MIN)))
      } else {
        const p = db.payment(lastPayment)
        db.refundPayment(p.id, { amount: p.amount, reason: step.refund }, admin, at)
      }
    }
  }

  // ----- settle stock at the intended levels by sizing the opening stock -----
  for (const [idText, [target]] of Object.entries(STOCK)) {
    const id = Number(idText)
    const inv = db.inv(id)!
    const delta = target - inv.availableQuantity
    const moves = state.movements.filter((m) => m.productId === id)
    moves[0].quantityChange += delta
    for (const m of moves) m.balanceAfter += delta
    inv.availableQuantity = target
    if (target <= inv.reorderLevel) {
      const p = db.product(id)
      const lastSale = [...moves].reverse().find((m) => m.movementType === 'SALE')
      db.notify(
        SHOP_ADMIN_EMAIL,
        'LOW_STOCK',
        `Low stock: ${p.name} (${p.sku}) has ${target} left, reorder level ${inv.reorderLevel}`,
        lastSale ? new Date(lastSale.createdAt) : rateTime,
        `low-stock-${id}`,
      )
    }
  }
  for (const id of OFF_SALE) {
    const p = db.product(id)
    p.active = false
    p.updatedAt = ts(ago(1))
  }

  // Chronological ids for the logs, as a real database would have them.
  const renumber = <T extends { id: number; createdAt: string }>(list: T[], key: string) => {
    list.sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.id - b.id))
    list.forEach((x, i) => (x.id = i + 1))
    state.seq[key] = list.length
  }
  renumber(state.audit, 'audit')
  renumber(state.notifications, 'notification')
  renumber(state.payments, 'payment')
  return state
}
