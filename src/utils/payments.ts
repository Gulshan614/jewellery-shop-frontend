import type { Payment } from '../types/api'

/** Money actually kept from a payment: confirmed amount minus anything refunded. */
export function netReceived(p: Payment): number {
  if (p.status === 'COMPLETED' || p.status === 'PARTIALLY_REFUNDED' || p.status === 'REFUNDED') {
    return p.amount - (p.refundedAmount ?? 0)
  }
  return 0
}
