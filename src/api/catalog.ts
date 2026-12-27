import type {
  Inventory,
  MetalRate,
  MetalRateRequest,
  MetalValueResponse,
  Product,
  ProductRequest,
  ProductSearch,
  StockMovement,
} from '../types/api'
import type { MetalType, Purity } from '../types/enums'
import { toPaged } from '../utils/page'
import { api, cleanParams } from './client'

export const productsApi = {
  search: (params: ProductSearch) =>
    api.get('/api/products', { params: cleanParams(params) }).then((r) => toPaged<Product>(r.data)),
  /** Every active product, for pickers (pages through the API at the max size of 100). */
  allActive: async (): Promise<Product[]> => {
    const all: Product[] = []
    for (let page = 0; page < 50; page++) {
      const res = await productsApi.search({ active: true, page, size: 100, sortBy: 'name' })
      all.push(...res.items)
      if (page + 1 >= res.totalPages) break
    }
    return all
  },
  get: (id: number) => api.get<Product>(`/api/products/${id}`).then((r) => r.data),
  create: (body: ProductRequest) => api.post<Product>('/api/products', body).then((r) => r.data),
  update: (id: number, body: ProductRequest) =>
    api.put<Product>(`/api/products/${id}`, body).then((r) => r.data),
  setActive: (id: number, active: boolean) =>
    api.patch<Product>(`/api/products/${id}/status`, { active }).then((r) => r.data),
}

export const metalRatesApi = {
  currentAll: () => api.get<MetalRate[]>('/api/metal-rates/current/all').then((r) => r.data),
  current: (metalType: MetalType, purity: Purity) =>
    api.get<MetalRate>('/api/metal-rates/current', { params: { metalType, purity } }).then((r) => r.data),
  history: (params: {
    metalType?: MetalType | ''
    purity?: Purity | ''
    from?: string
    to?: string
    page: number
    size: number
  }) =>
    api
      .get('/api/metal-rates/history', { params: cleanParams(params) })
      .then((r) => toPaged<MetalRate>(r.data)),
  create: (body: MetalRateRequest) => api.post<MetalRate>('/api/metal-rates', body).then((r) => r.data),
  remove: (id: number) => api.delete(`/api/metal-rates/${id}`).then(() => undefined),
  metalValue: (body: { metalType: MetalType; purity: Purity; netWeight: number; at?: string }) =>
    api.post<MetalValueResponse>('/api/metal-rates/metal-value', body).then((r) => r.data),
}

export const inventoryApi = {
  get: (productId: number) => api.get<Inventory>(`/api/inventory/${productId}`).then((r) => r.data),
  lowStock: () => api.get<Inventory[]>('/api/inventory/low-stock').then((r) => r.data),
  movements: (productId: number, page: number, size: number) =>
    api
      .get(`/api/inventory/${productId}/movements`, { params: { page, size } })
      .then((r) => toPaged<StockMovement>(r.data)),
  create: (body: { productId: number; initialQuantity: number; reorderLevel: number }) =>
    api.post<Inventory>('/api/inventory', body).then((r) => r.data),
  stockIn: (productId: number, body: { quantity: number; reason: string }) =>
    api.post<Inventory>(`/api/inventory/${productId}/stock-in`, body).then((r) => r.data),
  adjust: (productId: number, body: { quantityChange: number; reason: string }) =>
    api.post<Inventory>(`/api/inventory/${productId}/adjust`, body).then((r) => r.data),
  setReorderLevel: (productId: number, reorderLevel: number) =>
    api.patch<Inventory>(`/api/inventory/${productId}/reorder-level`, { reorderLevel }).then((r) => r.data),
}
