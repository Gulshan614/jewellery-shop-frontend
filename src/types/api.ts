import type {
  AuditAction,
  DiscountType,
  InvoiceStatus,
  MakingChargeType,
  MetalType,
  MovementType,
  OrderPaymentStatus,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  Purity,
  Role,
} from './enums'

// Money and weights arrive as JSON numbers (BigDecimal). Timestamps are ISO strings.

/** Normalised page used by every list screen (see utils/page.ts). */
export interface Paged<T> {
  items: T[]
  page: number
  size: number
  totalPages: number
  totalElements: number
}

// ---------- Auth & staff ----------
export interface LoginRequest {
  email: string
  password: string
}
export interface LoginResponse {
  accessToken: string
  tokenType: string
  userId: number
  name: string
  email: string
  role: Role
}
export interface SalesStaff {
  id: number
  name: string
  email: string
  role: Role
  active: boolean
}
export interface CreateSalesStaffRequest {
  name: string
  email: string
  password: string
}

// ---------- Products ----------
export interface Product {
  id: number
  sku: string
  name: string
  category: string
  metalType: MetalType
  purity: Purity
  grossWeight: number
  stoneWeight: number
  netWeight: number
  makingChargeType: MakingChargeType
  makingChargeValue: number
  active: boolean
  createdAt: string
  updatedAt: string
}
export interface ProductRequest {
  name: string
  category: string
  metalType: MetalType
  purity: Purity
  grossWeight: number
  stoneWeight: number
  makingChargeType: MakingChargeType
  makingChargeValue: number
}
export interface ProductSearch {
  keyword?: string
  category?: string
  metalType?: MetalType | ''
  purity?: Purity | ''
  active?: boolean | ''
  page?: number
  size?: number
  sortBy?: 'name' | 'sku' | 'createdAt' | 'netWeight'
  direction?: 'ASC' | 'DESC'
}

// ---------- Metal rates ----------
export interface MetalRate {
  id: number
  metalType: MetalType
  purity: Purity
  ratePerGram: number
  currency: string
  effectiveFrom: string
  remarks: string | null
  createdBy: string | null
  createdAt: string
}
export interface MetalRateRequest {
  metalType: MetalType
  purity: Purity
  ratePerGram: number
  effectiveFrom?: string
  remarks?: string
}
export interface MetalValueResponse {
  metalType: MetalType
  purity: Purity
  netWeight: number
  rateId: number
  ratePerGram: number
  currency: string
  rateEffectiveFrom: string
  metalValue: number
}

// ---------- Inventory ----------
export interface Inventory {
  productId: number
  availableQuantity: number
  reorderLevel: number
  lowStock: boolean
  updatedAt: string
}
export interface StockMovement {
  id: number
  productId: number
  movementType: MovementType
  quantityChange: number
  balanceAfter: number
  referenceType: string | null
  referenceId: string | null
  reason: string | null
  createdBy: string | null
  createdAt: string
}

// ---------- Customers ----------
export interface Customer {
  id: number
  name: string
  phone: string
  email: string
  address: string
  createdAt: string
  active: boolean
}
export interface CustomerRequest {
  name: string
  phone: string
  email: string
  address: string
}

// ---------- Orders ----------
export interface OrderItem {
  id: number
  productId: number
  productSku: string
  productName: string
  quantity: number
  netWeight: number
  metalRateId: number
  ratePerGram: number
  metalValue: number
  makingCharge: number
  lineTotal: number
}
export interface Order {
  id: number
  orderNumber: string
  customerId: number
  orderStatus: OrderStatus
  paymentStatus: OrderPaymentStatus
  subtotalAmount: number
  discountAmount: number
  taxRatePercent: number
  taxAmount: number
  totalAmount: number
  items: OrderItem[]
  createdBy: string | null
  createdAt: string
  updatedBy: string | null
  updatedAt: string
}
export interface CreateOrderRequest {
  customerId: number
  discountAmount?: number
  items: { productId: number; quantity: number }[]
}

// ---------- Billing ----------
export interface InvoiceItem {
  productId: number
  quantity: number
  netWeight: number
  ratePerGram: number
  metalValue: number
  makingCharge: number
  lineTotal: number
}
export interface Invoice {
  id: number
  invoiceNumber: string
  customerId: number
  orderId: number
  status: InvoiceStatus
  createdAt: string
  items: InvoiceItem[]
  subtotal: number
  discount: number
  taxableAmount: number
  tax: number
  grandTotal: number
  customerName: string | null
  customerPhone: string | null
  customerEmail: string | null
  customerAddress: string | null
}
export interface BillItemRequest {
  productId?: number
  netWeight: number
  ratePerGram: number
  makingChargeType: MakingChargeType
  makingChargeValue: number
}
export interface BillCalculationRequest {
  items: BillItemRequest[]
  discountType?: DiscountType
  discountValue?: number
}
export interface BillCalculationResponse {
  items: { productId: number | null; metalValue: number; makingCharge: number; lineTotal: number }[]
  subtotal: number
  discount: number
  taxableAmount: number
  tax: number
  grandTotal: number
}

// ---------- Payments ----------
export interface Payment {
  id: number
  test: boolean
  invoiceId: number
  amount: number
  paymentMethod: PaymentMethod
  status: PaymentStatus
  refundedAmount: number | null
  currency: string
  createdBy: string | null
  externalReference: string | null
  refundReason: string | null
  paymentDate: string | null
  createdAt: string
  updatedAt: string
}
export interface CreatePaymentRequest {
  orderId: number
  amount: number
  paymentMethod: PaymentMethod
  externalReference?: string
}

// ---------- Reports ----------
export interface StockLevel {
  productId: number
  sku: string
  name: string
  category: string
  availableQuantity: number
  reorderLevel: number
  lowStock: boolean
}
export interface InventorySummary {
  totalProducts: number
  totalUnits: number
  lowStockCount: number
  items: StockLevel[]
}
export interface SalesSummary {
  orderCount: number
  subtotalAmount: number
  discountAmount: number
  taxAmount: number
  totalAmount: number
  refundedCount: number
  refundedAmount: number
  netAmount: number
  cancelledCount: number
}
export interface DailySales {
  date: string
  summary: SalesSummary
}
export interface SalesRange {
  from: string
  to: string
  totals: SalesSummary
  days: DailySales[]
}
export interface ProductSalesRow {
  rank: number
  productId: number
  sku: string
  name: string
  category: string
  quantitySold: number
  weightSold: number
  revenue: number
}
export interface ProductSales {
  from: string
  to: string
  limit: number
  products: ProductSalesRow[]
}

// ---------- Notifications & audit ----------
export interface Notification {
  id: number
  eventId: string | null
  recipient: string
  type: string
  message: string
  status: string
  attemptCount: number | null
  lastError: string | null
  nextAttemptAt: string | null
  sentAt: string | null
  createdAt: string
}
export interface NotificationRequest {
  recipient: string
  type: string
  message: string
}
export interface AuditLog {
  id: number
  actorUserId: number | null
  actorEmail: string | null
  action: AuditAction
  targetType: string | null
  targetId: number | null
  details: string | null
  createdAt: string
}
