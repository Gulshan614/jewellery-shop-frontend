import type {
  AuditLog,
  DailySales,
  InventorySummary,
  Notification,
  NotificationRequest,
  ProductSales,
  SalesRange,
} from '../types/api'
import type { AuditAction } from '../types/enums'
import { toPaged } from '../utils/page'
import { api, cleanParams } from './client'

export const reportsApi = {
  inventory: (lowStockOnly = false) =>
    api.get<InventorySummary>('/api/reports/inventory', { params: { lowStockOnly } }).then((r) => r.data),
  dailySales: (date: string) =>
    api.get<DailySales>('/api/reports/daily-sales', { params: { date } }).then((r) => r.data),
  sales: (from: string, to: string) =>
    api.get<SalesRange>('/api/reports/sales', { params: { from, to } }).then((r) => r.data),
  productSales: (from: string, to: string, limit = 10) =>
    api.get<ProductSales>('/api/reports/product-sales', { params: { from, to, limit } }).then((r) => r.data),
}

export const notificationsApi = {
  list: () => api.get<Notification[]>('/api/notifications').then((r) => r.data),
  byRecipient: (email: string) =>
    api.get<Notification[]>('/api/notifications/recipient', { params: { email } }).then((r) => r.data),
  byType: (type: string) =>
    api.get<Notification[]>('/api/notifications/type', { params: { type } }).then((r) => r.data),
  create: (body: NotificationRequest) =>
    api.post<Notification>('/api/notifications', body).then((r) => r.data),
}

export const auditApi = {
  search: (params: {
    action?: AuditAction | ''
    actorUserId?: number | ''
    targetId?: number | ''
    fromDate?: string
    toDate?: string
    page: number
    size: number
    sortBy?: string
    direction?: 'ASC' | 'DESC'
  }) =>
    api.get('/api/admin/audit-logs', { params: cleanParams(params) }).then((r) => toPaged<AuditLog>(r.data)),
}
