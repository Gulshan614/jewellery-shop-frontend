import type { Paged } from '../types/api'

/**
 * The backend returns three page shapes:
 *  - PageResponse:          { content, page, size, totalElements, totalPages, first, last }
 *  - MetalRatePageResponse: { content, page, size, totalElements, totalPages }
 *  - raw Spring Page:       { content, page: { number, size, totalElements, totalPages } }
 *                        or { content, number, size, totalElements, totalPages, ... } (PageImpl)
 * This turns any of them into one Paged<T>.
 */
export function toPaged<T>(raw: unknown): Paged<T> {
  const r = (raw ?? {}) as Record<string, unknown>
  const items = (Array.isArray(r.content) ? r.content : []) as T[]
  const meta = (r.page && typeof r.page === 'object' ? r.page : r) as Record<string, unknown>
  const page = typeof meta.page === 'number' ? meta.page : Number(meta.number ?? 0)
  return {
    items,
    page,
    size: Number(meta.size ?? items.length),
    totalPages: Math.max(1, Number(meta.totalPages ?? 1)),
    totalElements: Number(meta.totalElements ?? items.length),
  }
}

/** Page a plain array in the browser (for endpoints that return full lists). */
export function pageArray<T>(all: T[], page: number, size: number): Paged<T> {
  const totalPages = Math.max(1, Math.ceil(all.length / size))
  const safe = Math.min(page, totalPages - 1)
  return {
    items: all.slice(safe * size, safe * size + size),
    page: safe,
    size,
    totalPages,
    totalElements: all.length,
  }
}
