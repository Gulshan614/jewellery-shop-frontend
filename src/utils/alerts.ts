import { useQuery } from '@tanstack/react-query'
import { CreditCard, PackageMinus, PencilRuler, Wrench, type LucideIcon } from 'lucide-react'
import { useMemo } from 'react'
import { inventoryApi } from '../api/catalog'
import { paymentsApi } from '../api/sales'
import { useStudio } from '../stores/studio'
import { dateOnly, daysAgoIso, money, todayIso } from './format'
import { useActiveProducts } from './hooks'

export interface Alert {
  id: string
  kind: 'Stock' | 'Payments' | 'Repairs' | 'Custom orders'
  icon: LucideIcon
  text: string
  note: string
  to: string
  urgent: boolean
  demo: boolean
}

/** What needs attention: stock and payments from the backend, workshop deadlines from the demo modules. */
export function useAlerts(): Alert[] {
  const stock = useQuery({ queryKey: ['inventory', 'low-stock'], queryFn: inventoryApi.lowStock, staleTime: 60_000 })
  const pending = useQuery({ queryKey: ['payments', 'pending'], queryFn: paymentsApi.pending, staleTime: 60_000 })
  const products = useActiveProducts()
  const repairs = useStudio((s) => s.repairs)
  const customOrders = useStudio((s) => s.customOrders)

  return useMemo(() => {
    const soon = daysAgoIso(-5)
    const today = todayIso()
    const due = (d: string) => (d < today ? `Overdue since ${dateOnly(d)}` : d === today ? 'Due today' : `Due ${dateOnly(d)}`)
    const list: Alert[] = [
      ...(stock.data ?? []).map((i) => ({
        id: `stock-${i.productId}-${i.availableQuantity}`,
        kind: 'Stock' as const,
        icon: PackageMinus,
        text: products.byId.get(i.productId)?.name ?? `Product #${i.productId}`,
        note: i.availableQuantity === 0 ? 'Out of stock' : `${i.availableQuantity} left, reorder at ${i.reorderLevel}`,
        to: '/inventory',
        urgent: i.availableQuantity === 0,
        demo: false,
      })),
      ...(pending.data ?? []).map((p) => ({
        id: `pay-${p.id}`,
        kind: 'Payments' as const,
        icon: CreditCard,
        text: `${money(p.amount)} to confirm`,
        note: `Payment #${p.id}, recorded ${dateOnly(p.createdAt)}`,
        to: '/payments',
        urgent: false,
        demo: false,
      })),
      ...repairs
        .filter((r) => r.stage !== 'Delivered' && r.due <= soon)
        .map((r) => ({
          id: `rep-${r.id}-${r.stage}`,
          kind: 'Repairs' as const,
          icon: Wrench,
          text: `${r.item} for ${r.customer}`,
          note: r.stage === 'Ready' ? 'Ready to collect' : due(r.due),
          to: '/repairs',
          urgent: r.due < today && r.stage !== 'Ready',
          demo: true,
        })),
      ...customOrders
        .filter((c) => c.stage !== 'Delivered' && c.due <= soon)
        .map((c) => ({
          id: `cus-${c.id}-${c.stage}`,
          kind: 'Custom orders' as const,
          icon: PencilRuler,
          text: `${c.design} for ${c.customer}`,
          note: `${c.stage}. ${due(c.due)}`,
          to: '/custom-orders',
          urgent: c.due < today,
          demo: true,
        })),
    ]
    return list.sort((a, b) => Number(b.urgent) - Number(a.urgent))
  }, [stock.data, pending.data, products.byId, repairs, customOrders])
}
