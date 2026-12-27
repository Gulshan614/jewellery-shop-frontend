import { useMutation, useQuery, useQueryClient, type QueryKey } from '@tanstack/react-query'
import { useMemo } from 'react'
import toast from 'react-hot-toast'
import { productsApi } from '../api/catalog'
import { errorMessage } from '../api/errors'
import { customersApi } from '../api/sales'
import type { Customer, Product } from '../types/api'

/** All customers (the API returns a plain list) plus an id -> customer lookup. */
export function useCustomers() {
  const query = useQuery({ queryKey: ['customers'], queryFn: customersApi.list, staleTime: 60_000 })
  const byId = useMemo(() => {
    const map = new Map<number, Customer>()
    for (const c of query.data ?? []) map.set(c.id, c)
    return map
  }, [query.data])
  return { ...query, byId }
}

/** Every active product, for pickers. */
export function useActiveProducts() {
  const query = useQuery({ queryKey: ['products', 'all-active'], queryFn: productsApi.allActive, staleTime: 60_000 })
  const byId = useMemo(() => {
    const map = new Map<number, Product>()
    for (const p of query.data ?? []) map.set(p.id, p)
    return map
  }, [query.data])
  return { ...query, byId }
}

/**
 * A mutation that shows a success toast, an error toast with the backend message,
 * and refreshes the given queries afterwards.
 */
export function useAction<TVars, TResult = unknown>(
  fn: (vars: TVars) => Promise<TResult>,
  opts: { success?: string | ((r: TResult) => string); invalidate?: QueryKey[]; onSuccess?: (r: TResult) => void } = {},
) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (result) => {
      if (opts.success) toast.success(typeof opts.success === 'function' ? opts.success(result) : opts.success)
      for (const key of opts.invalidate ?? []) qc.invalidateQueries({ queryKey: key })
      opts.onSuccess?.(result)
    },
    onError: (err) => toast.error(errorMessage(err)),
  })
}
