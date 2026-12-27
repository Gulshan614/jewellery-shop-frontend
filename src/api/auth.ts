import type { CreateSalesStaffRequest, LoginRequest, LoginResponse, Paged, SalesStaff } from '../types/api'
import { toPaged } from '../utils/page'
import { api } from './client'

export const authApi = {
  login: (body: LoginRequest) => api.post<LoginResponse>('/api/auth/login', body).then((r) => r.data),
  logout: () => api.post('/api/auth/logout').then(() => undefined),
}

export const staffApi = {
  list: (params: { page: number; size: number; sortBy?: string; direction?: string }) =>
    api.get('/api/admin/sales_staff', { params }).then((r) => toPaged<SalesStaff>(r.data) as Paged<SalesStaff>),
  get: (id: number) => api.get<SalesStaff>(`/api/admin/sales_staff/${id}`).then((r) => r.data),
  create: (body: CreateSalesStaffRequest) =>
    api.post<SalesStaff>('/api/admin/sales_staff', body).then((r) => r.data),
  update: (id: number, body: { name: string; email: string }) =>
    api.put<SalesStaff>(`/api/admin/sales_staff/${id}`, body).then((r) => r.data),
  setActive: (id: number, active: boolean) =>
    api.patch<SalesStaff>(`/api/admin/sales_staff/${id}/status`, { active }).then((r) => r.data),
}
