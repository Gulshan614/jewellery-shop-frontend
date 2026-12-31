// Enum values are part of the backend API contract. Keep them in sync with the
// Java enums in com.myhourly.jewellery.*.enums.

export const ROLES = ['ADMIN', 'SALES_STAFF'] as const
export type Role = (typeof ROLES)[number]

export const METAL_TYPES = ['GOLD', 'SILVER', 'PLATINUM'] as const
export type MetalType = (typeof METAL_TYPES)[number]

export const PURITIES = ['K18', 'K22', 'K24', 'SILVER_925', 'PLATINUM_950'] as const
export type Purity = (typeof PURITIES)[number]

/** Each purity belongs to exactly one metal (backend PurityRules). */
export const PURITY_METAL: Record<Purity, MetalType> = {
  K18: 'GOLD',
  K22: 'GOLD',
  K24: 'GOLD',
  SILVER_925: 'SILVER',
  PLATINUM_950: 'PLATINUM',
}

export const MAKING_CHARGE_TYPES = ['FIXED', 'PER_GRAM', 'PERCENTAGE'] as const
export type MakingChargeType = (typeof MAKING_CHARGE_TYPES)[number]

export const DISCOUNT_TYPES = ['NONE', 'PERCENTAGE', 'FLAT'] as const
export type DiscountType = (typeof DISCOUNT_TYPES)[number]

export const ORDER_STATUSES = [
  'PENDING',
  'CONFIRMED',
  'IN_PROGRESS',
  'READY_FOR_BILLING',
  'COMPLETED',
  'DELIVERED',
  'CANCELLED',
  'REJECTED',
] as const
export type OrderStatus = (typeof ORDER_STATUSES)[number]

/** An order counts as a sale once it is confirmed. The backend's reports use the same rule. */
export const SALE_STATUSES: readonly OrderStatus[] = ['CONFIRMED', 'IN_PROGRESS', 'READY_FOR_BILLING', 'COMPLETED', 'DELIVERED']

/** Allowed order status moves (backend OrderStatus.NEXT). */
export const ORDER_STATUS_NEXT: Record<OrderStatus, OrderStatus[]> = {
  PENDING: ['CONFIRMED', 'REJECTED', 'CANCELLED'],
  CONFIRMED: ['IN_PROGRESS', 'CANCELLED'],
  IN_PROGRESS: ['READY_FOR_BILLING', 'CANCELLED'],
  READY_FOR_BILLING: ['COMPLETED', 'CANCELLED'],
  COMPLETED: ['DELIVERED'],
  DELIVERED: [],
  CANCELLED: [],
  REJECTED: [],
}

export const ORDER_PAYMENT_STATUSES = ['UNPAID', 'PARTIALLY_PAID', 'PAID', 'REFUNDED'] as const
export type OrderPaymentStatus = (typeof ORDER_PAYMENT_STATUSES)[number]

export const ORDER_PAYMENT_STATUS_NEXT: Record<OrderPaymentStatus, OrderPaymentStatus[]> = {
  UNPAID: ['PARTIALLY_PAID', 'PAID'],
  PARTIALLY_PAID: ['PAID', 'REFUNDED'],
  PAID: ['PARTIALLY_PAID', 'REFUNDED'],
  REFUNDED: [],
}

export const INVOICE_STATUSES = ['GENERATED', 'PAID', 'CANCELLED'] as const
export type InvoiceStatus = (typeof INVOICE_STATUSES)[number]

export const PAYMENT_STATUSES = [
  'PENDING',
  'COMPLETED',
  'FAILED',
  'CANCELLED',
  'PARTIALLY_REFUNDED',
  'REFUNDED',
] as const
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

export const PAYMENT_METHODS = ['CASH', 'UPI', 'CARD', 'BANK_TRANSFER'] as const
export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

export const MOVEMENT_TYPES = ['STOCK_IN', 'SALE', 'RETURN', 'ADJUSTMENT'] as const
export type MovementType = (typeof MOVEMENT_TYPES)[number]

export const AUDIT_ACTIONS = [
  'SALES_STAFF_CREATED',
  'SALES_STAFF_UPDATED',
  'SALES_STAFF_ACTIVATED',
  'SALES_STAFF_DEACTIVATED',
  'METAL_RATE_CREATED',
  'METAL_RATE_DELETED',
  'ORDER_CREATED',
  'ORDER_STATUS_CHANGED',
  'ORDER_PAYMENT_STATUS_CHANGED',
] as const
export type AuditAction = (typeof AUDIT_ACTIONS)[number]

/** Human-readable labels for enum values shown in the UI. */
const LABELS: Record<string, string> = {
  ADMIN: 'Admin',
  SALES_STAFF: 'Sales staff',
  GOLD: 'Gold',
  SILVER: 'Silver',
  PLATINUM: 'Platinum',
  K18: '18K',
  K22: '22K',
  K24: '24K',
  SILVER_925: 'Silver 925',
  PLATINUM_950: 'Platinum 950',
  FIXED: 'Fixed amount',
  PER_GRAM: 'Per gram',
  PERCENTAGE: 'Percentage',
  NONE: 'No discount',
  FLAT: 'Flat amount',
  PENDING: 'Pending',
  CONFIRMED: 'Confirmed',
  IN_PROGRESS: 'In progress',
  READY_FOR_BILLING: 'Ready for billing',
  COMPLETED: 'Completed',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
  REJECTED: 'Rejected',
  UNPAID: 'Unpaid',
  PARTIALLY_PAID: 'Partly paid',
  PAID: 'Paid',
  REFUNDED: 'Refunded',
  GENERATED: 'Generated',
  FAILED: 'Failed',
  PARTIALLY_REFUNDED: 'Partly refunded',
  CASH: 'Cash',
  UPI: 'UPI',
  CARD: 'Card',
  BANK_TRANSFER: 'Bank transfer',
  STOCK_IN: 'Stock in',
  SALE: 'Sale',
  RETURN: 'Return',
  ADJUSTMENT: 'Adjustment',
  SALES_STAFF_CREATED: 'Staff created',
  SALES_STAFF_UPDATED: 'Staff updated',
  SALES_STAFF_ACTIVATED: 'Staff activated',
  SALES_STAFF_DEACTIVATED: 'Staff deactivated',
  METAL_RATE_CREATED: 'Metal rate added',
  METAL_RATE_DELETED: 'Metal rate deleted',
  ORDER_CREATED: 'Order created',
  ORDER_STATUS_CHANGED: 'Order status changed',
  ORDER_PAYMENT_STATUS_CHANGED: 'Order payment status changed',
}

export function label(value: string | null | undefined): string {
  if (!value) return '—'
  return LABELS[value] ?? value.charAt(0) + value.slice(1).toLowerCase().replaceAll('_', ' ')
}
