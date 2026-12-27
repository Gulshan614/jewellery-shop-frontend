import type {
  BillCalculationRequest,
  BillCalculationResponse,
  CreateOrderRequest,
  CreatePaymentRequest,
  Customer,
  CustomerRequest,
  Invoice,
  Order,
  Payment,
} from '../types/api'
import type { OrderPaymentStatus, OrderStatus } from '../types/enums'
import { toPaged } from '../utils/page'
import { api, cleanParams } from './client'

export const customersApi = {
  list: () => api.get<Customer[]>('/api/customers').then((r) => r.data),
  get: (id: number) => api.get<Customer>(`/api/customers/${id}`).then((r) => r.data),
  create: (body: CustomerRequest) => api.post<Customer>('/api/customers', body).then((r) => r.data),
  update: (id: number, body: CustomerRequest) =>
    api.put<Customer>(`/api/customers/${id}`, body).then((r) => r.data),
  activate: (id: number) => api.patch(`/api/customers/${id}/activate`).then(() => undefined),
  deactivate: (id: number) => api.patch(`/api/customers/${id}/deactivate`).then(() => undefined),
}

export const ordersApi = {
  search: (params: { customerId?: number | ''; status?: OrderStatus | ''; page: number; size: number }) =>
    api.get('/api/orders', { params: cleanParams(params) }).then((r) => toPaged<Order>(r.data)),
  get: (id: number) => api.get<Order>(`/api/orders/${id}`).then((r) => r.data),
  byNumber: (orderNumber: string) =>
    api.get<Order>(`/api/orders/number/${encodeURIComponent(orderNumber)}`).then((r) => r.data),
  create: (body: CreateOrderRequest) => api.post<Order>('/api/orders', body).then((r) => r.data),
  setStatus: (id: number, status: OrderStatus) =>
    api.patch<Order>(`/api/orders/${id}/status`, { status }).then((r) => r.data),
  setPaymentStatus: (id: number, paymentStatus: OrderPaymentStatus) =>
    api.patch<Order>(`/api/orders/${id}/payment-status`, { paymentStatus }).then((r) => r.data),
}

export const billingApi = {
  calculate: (body: BillCalculationRequest) =>
    api.post<BillCalculationResponse>('/api/billing/calculate', body).then((r) => r.data),
  createInvoice: (orderId: number) =>
    api.post<Invoice>('/api/billing/invoices', { orderId }).then((r) => r.data),
  get: (id: number) => api.get<Invoice>(`/api/billing/invoices/${id}`).then((r) => r.data),
  byNumber: (invoiceNumber: string) =>
    api
      .get<Invoice>(`/api/billing/invoices/by-number/${encodeURIComponent(invoiceNumber)}`)
      .then((r) => r.data),
  forOrder: (orderId: number) =>
    api.get<Invoice[]>('/api/billing/invoices', { params: { orderId } }).then((r) => r.data),
  cancel: (id: number) =>
    api.patch<Invoice>(`/api/billing/invoices/${id}/status`, { status: 'CANCELLED' }).then((r) => r.data),
  /** The print view is HTML behind auth, so it is fetched as text and opened from a Blob URL. */
  printHtml: (id: number) =>
    api
      .get<string>(`/api/billing/invoices/${id}/print`, {
        responseType: 'text',
        headers: { Accept: 'text/html' },
      })
      .then((r) => r.data),
}

export const paymentsApi = {
  list: () => api.get<Payment[]>('/api/payments').then((r) => r.data),
  pending: () => api.get<Payment[]>('/api/payments/pending').then((r) => r.data),
  get: (id: number) => api.get<Payment>(`/api/payments/${id}`).then((r) => r.data),
  forInvoice: (invoiceId: number) =>
    api.get<Payment[]>(`/api/payments/invoice/${invoiceId}`).then((r) => r.data),
  create: (body: CreatePaymentRequest) => api.post<Payment>('/api/payments', body).then((r) => r.data),
  confirm: (id: number) => api.post<Payment>(`/api/payments/${id}/confirm`).then((r) => r.data),
  fail: (id: number) => api.post<Payment>(`/api/payments/${id}/fail`).then((r) => r.data),
  cancel: (id: number) => api.post<Payment>(`/api/payments/${id}/cancel`).then((r) => r.data),
  refund: (id: number, body: { amount: number; reason: string }) =>
    api.post<Payment>(`/api/payments/${id}/refund`, body).then((r) => r.data),
}
