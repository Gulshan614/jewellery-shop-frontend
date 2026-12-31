/**
 * Data for the modules the backend has no API for yet (repairs, custom orders, old gold,
 * suppliers, purchases, expenses, wishlists). It lives in this browser's localStorage and starts
 * with sample records. When an endpoint exists, move that table to `src/api` and a query hook.
 */
import { create } from 'zustand'
import { persist } from 'zustand/middleware'
import type { Purity } from '../types/enums'
import { daysAgoIso } from '../utils/format'

export const REPAIR_STAGES = ['Received', 'In workshop', 'Ready', 'Delivered'] as const
export const CUSTOM_STAGES = ['Design', 'Approved', 'Casting', 'Stone setting', 'Finishing', 'Delivered'] as const
export const PURCHASE_STAGES = ['Ordered', 'Received'] as const
export const EXCHANGE_STAGES = ['Quoted', 'Accepted', 'Adjusted'] as const
export const EXPENSE_CATEGORIES = ['Rent', 'Salaries', 'Utilities', 'Marketing', 'Packaging', 'Insurance', 'Karigar charges', 'Other'] as const

interface Row {
  id: string
}
export interface Repair extends Row {
  customer: string
  phone: string
  item: string
  issue: string
  staff: string
  charge: number
  received: string
  due: string
  stage: (typeof REPAIR_STAGES)[number]
}
export interface CustomOrder extends Row {
  customer: string
  phone: string
  design: string
  requirements: string
  reference: string
  estimate: number
  advance: number
  due: string
  stage: (typeof CUSTOM_STAGES)[number]
}
export interface OldGold extends Row {
  customer: string
  item: string
  purity: Purity
  grossWeight: number
  stoneWeight: number
  /** Melting loss and testing deduction, as % of net weight. */
  deductionPercent: number
  ratePerGram: number
  value: number
  date: string
  stage: (typeof EXCHANGE_STAGES)[number]
}
export interface Supplier extends Row {
  name: string
  contact: string
  phone: string
  speciality: string
  city: string
}
export interface Purchase extends Row {
  supplierId: string
  description: string
  weight: number
  amount: number
  paid: number
  date: string
  stage: (typeof PURCHASE_STAGES)[number]
}
export interface Expense extends Row {
  category: (typeof EXPENSE_CATEGORIES)[number]
  note: string
  amount: number
  date: string
  method: string
}

/** Hallmark and tag details of a product, which the backend has no fields for. */
export interface PieceTag {
  huid: string
  barcode: string
  hallmarked: boolean
  wastagePercent: number
  stoneCharge: number
}

export interface StudioTables {
  repairs: Repair[]
  customOrders: CustomOrder[]
  oldGold: OldGold[]
  suppliers: Supplier[]
  purchases: Purchase[]
  expenses: Expense[]
}
export type StudioTable = keyof StudioTables

const day = (offset: number) => daysAgoIso(-offset)

function sample(): StudioTables {
  return {
    repairs: [
      { id: 'REP-1004', customer: 'Kavita Joshi', phone: '9822056789', item: '22K jhumka pair', issue: 'Hook broken, re-solder', staff: 'Ravi Verma', charge: 1200, received: day(-3), due: day(1), stage: 'In workshop' },
      { id: 'REP-1003', customer: 'Vikram Singh', phone: '9839045678', item: 'Signet ring', issue: 'Resize from 18 to 20', staff: 'Meena Iyer', charge: 850, received: day(-4), due: day(0), stage: 'Ready' },
      { id: 'REP-1002', customer: 'Priya Sharma', phone: '9829012345', item: 'Kundan choker', issue: 'Two stones missing', staff: 'Ravi Verma', charge: 4600, received: day(-6), due: day(-1), stage: 'In workshop' },
      { id: 'REP-1001', customer: 'Rahul Mehta', phone: '9820154321', item: 'Rope chain', issue: 'Clasp replacement and polish', staff: 'Meena Iyer', charge: 950, received: day(-12), due: day(-7), stage: 'Delivered' },
    ],
    customOrders: [
      { id: 'CUS-2003', customer: 'Sneha Patel', phone: '9824034567', design: 'Emerald halo engagement ring', requirements: '18K yellow gold, 1.2 ct emerald, size 12', reference: '', estimate: 185000, advance: 60000, due: day(9), stage: 'Stone setting' },
      { id: 'CUS-2002', customer: 'Lakshmi Narayanan', phone: '9840023456', design: 'Temple haar, Lakshmi motif', requirements: '22K, about 60 g, antique finish', reference: '', estimate: 540000, advance: 200000, due: day(21), stage: 'Casting' },
      { id: 'CUS-2001', customer: 'Arjun Reddy', phone: '9848067890', design: 'Platinum couple bands', requirements: 'Engraved inside with the wedding date', reference: '', estimate: 96000, advance: 30000, due: day(4), stage: 'Finishing' },
    ],
    oldGold: [
      { id: 'OGX-3002', customer: 'Farhan Qureshi', item: 'Broken bangles', purity: 'K22', grossWeight: 24.6, stoneWeight: 0, deductionPercent: 2.5, ratePerGram: 7150, value: 171493, date: day(0), stage: 'Quoted' },
      { id: 'OGX-3001', customer: 'Kavita Joshi', item: 'Old chain', purity: 'K22', grossWeight: 12.2, stoneWeight: 0.2, deductionPercent: 3, ratePerGram: 7120, value: 82877, date: day(-5), stage: 'Adjusted' },
    ],
    suppliers: [
      { id: 'SUP-01', name: 'Zaveri Bullion House', contact: 'Hitesh Zaveri', phone: '9821100001', speciality: '24K bars and coins', city: 'Mumbai' },
      { id: 'SUP-02', name: 'Johari Gems', contact: 'Ankit Johari', phone: '9829100002', speciality: 'Emeralds, rubies, polki', city: 'Jaipur' },
      { id: 'SUP-03', name: 'Surat Diamond Co.', contact: 'Bhavna Shah', phone: '9825100003', speciality: 'Certified diamonds', city: 'Surat' },
      { id: 'SUP-04', name: 'Thrissur Gold Works', contact: 'Joseph Mathew', phone: '9847100004', speciality: 'Temple and antique casting', city: 'Thrissur' },
    ],
    purchases: [
      { id: 'PO-5004', supplierId: 'SUP-02', description: 'Emerald cabochons, 14 pieces', weight: 6.2, amount: 312000, paid: 100000, date: day(-1), stage: 'Ordered' },
      { id: 'PO-5003', supplierId: 'SUP-01', description: '24K bar, 100 g', weight: 100, amount: 781000, paid: 781000, date: day(-4), stage: 'Received' },
      { id: 'PO-5002', supplierId: 'SUP-04', description: 'Temple necklace castings', weight: 84, amount: 615000, paid: 400000, date: day(-9), stage: 'Received' },
      { id: 'PO-5001', supplierId: 'SUP-03', description: 'Round brilliants, VS1, 2.4 ct', weight: 0.48, amount: 268000, paid: 268000, date: day(-15), stage: 'Received' },
    ],
    expenses: [
      { id: 'EXP-7006', category: 'Packaging', note: 'Velvet boxes and ribbon', amount: 14500, date: day(0), method: 'UPI' },
      { id: 'EXP-7005', category: 'Karigar charges', note: 'Stone setting, two pieces', amount: 22000, date: day(-2), method: 'Bank transfer' },
      { id: 'EXP-7004', category: 'Utilities', note: 'Electricity', amount: 18600, date: day(-5), method: 'Bank transfer' },
      { id: 'EXP-7003', category: 'Marketing', note: 'Wedding season photo shoot', amount: 45000, date: day(-8), method: 'Card' },
      { id: 'EXP-7002', category: 'Salaries', note: 'Counter staff', amount: 128000, date: day(-14), method: 'Bank transfer' },
      { id: 'EXP-7001', category: 'Rent', note: 'Boutique', amount: 95000, date: day(-20), method: 'Bank transfer' },
    ],
  }
}

const PREFIX: Record<StudioTable, string> = {
  repairs: 'REP',
  customOrders: 'CUS',
  oldGold: 'OGX',
  suppliers: 'SUP',
  purchases: 'PO',
  expenses: 'EXP',
}

interface StudioState extends StudioTables {
  /** customerId -> product ids */
  wishlists: Record<string, number[]>
  /** productId -> tag */
  tags: Record<string, PieceTag>
  setTag: (productId: number, tag: PieceTag) => void
  add: <K extends StudioTable>(table: K, row: Omit<StudioTables[K][number], 'id'>) => string
  update: <K extends StudioTable>(table: K, id: string, patch: Partial<StudioTables[K][number]>) => void
  remove: (table: StudioTable, id: string) => void
  toggleWish: (customerId: number, productId: number) => void
  resetSample: () => void
  clearAll: () => void
}

export const useStudio = create<StudioState>()(
  persist(
    (set, get) => ({
      ...sample(),
      wishlists: {},
      tags: {},
      setTag: (productId, tag) => set((s) => ({ tags: { ...s.tags, [productId]: tag } })),
      add: (table, row) => {
        const last = get()[table].reduce((m, r) => Math.max(m, Number(r.id.split('-')[1]) || 0), 0)
        const id = `${PREFIX[table]}-${String(last + 1).padStart(2, '0')}`
        set((s) => ({ [table]: [{ ...row, id }, ...s[table]] }) as Partial<StudioState>)
        return id
      },
      update: (table, id, patch) =>
        set((s) => ({ [table]: s[table].map((r) => (r.id === id ? { ...r, ...patch } : r)) }) as Partial<StudioState>),
      remove: (table, id) => set((s) => ({ [table]: s[table].filter((r) => r.id !== id) }) as Partial<StudioState>),
      toggleWish: (customerId, productId) =>
        set((s) => {
          const list = s.wishlists[customerId] ?? []
          return {
            wishlists: {
              ...s.wishlists,
              [customerId]: list.includes(productId) ? list.filter((p) => p !== productId) : [...list, productId],
            },
          }
        }),
      resetSample: () => set({ ...sample(), wishlists: {}, tags: {} }),
      clearAll: () =>
        set({ repairs: [], customOrders: [], oldGold: [], suppliers: [], purchases: [], expenses: [], wishlists: {}, tags: {} }),
    }),
    { name: 'aurelle.studio', version: 1 },
  ),
)
