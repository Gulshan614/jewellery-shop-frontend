import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query'
import { BellRing, ChevronDown, PackagePlus, ScrollText, SlidersHorizontal, type LucideIcon } from 'lucide-react'
import { useEffect, useId, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { inventoryApi, productsApi } from '../api/catalog'
import { parseError } from '../api/errors'
import { useAuth } from '../auth/AuthContext'
import {
  Badge,
  EmptyState,
  ErrorState,
  Modal,
  PageHeader,
  Pagination,
  Section,
  Spinner,
  Tabs,
} from '../components/ui'
import type { Inventory, Product } from '../types/api'
import { label } from '../types/enums'
import { count, dateTime, weight } from '../utils/format'
import { purityText } from '../utils/bullion'
import { useAction } from '../utils/hooks'

type Action = 'create' | 'stock-in' | 'adjust' | 'reorder' | 'movements'

const MAX_QTY = 100_000

export function InventoryPage() {
  const [tab, setTab] = useState<'all' | 'low'>('all')
  return (
    <>
      <PageHeader
        title="Inventory"
        description="Pieces in stock for each product. Confirming an order takes stock out; cancelling it puts the stock back."
      />
      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { value: 'all', label: 'All products' },
          { value: 'low', label: 'Low stock' },
        ]}
      />
      {tab === 'all' ? <AllStock /> : <LowStock />}
    </>
  )
}

/** Inventory has no list endpoint, so this pages through products and loads each one's stock. */
function AllStock() {
  const [keyword, setKeyword] = useState('')
  const [page, setPage] = useState(0)
  const products = useQuery({
    queryKey: ['products', 'search', 'inventory', keyword, page],
    queryFn: () => productsApi.search({ keyword, page, size: 20, sortBy: 'name', direction: 'ASC' }),
    placeholderData: keepPreviousData,
  })
  const items = products.data?.items ?? []
  const stock = useQueries({
    queries: items.map((p) => ({
      queryKey: ['inventory', p.id],
      queryFn: () => inventoryApi.get(p.id).catch((err) => {
        if (parseError(err).status === 404) return null
        throw err
      }),
    })),
  })

  return (
    <Section>
      <div className="border-b border-line p-4">
        <input
          className="input max-w-md"
          placeholder="Search by product name or SKU"
          aria-label="Search products"
          value={keyword}
          onChange={(e) => {
            setKeyword(e.target.value)
            setPage(0)
          }}
        />
      </div>
      {products.isLoading ? (
        <Spinner />
      ) : products.error ? (
        <ErrorState error={products.error} onRetry={products.refetch} />
      ) : items.length === 0 ? (
        <EmptyState title="No products found">Add products first, then set up their stock here.</EmptyState>
      ) : (
        <>
          <StockTable
            rows={items.map((p, i) => ({
              product: p,
              inventory: stock[i]?.data,
              loading: stock[i]?.isLoading ?? true,
              error: stock[i]?.error,
            }))}
          />
          <Pagination {...products.data!} onChange={setPage} />
        </>
      )}
    </Section>
  )
}

function LowStock() {
  const low = useQuery({ queryKey: ['inventory', 'low-stock'], queryFn: inventoryApi.lowStock })
  const ids = (low.data ?? []).map((i) => i.productId)
  const products = useQueries({
    queries: ids.map((id) => ({ queryKey: ['products', id], queryFn: () => productsApi.get(id), staleTime: 60_000 })),
  })
  if (low.isLoading) return <Spinner />
  if (low.error) return <ErrorState error={low.error} onRetry={low.refetch} />
  if (!low.data?.length)
    return (
      <Section>
        <EmptyState title="Nothing is running low">Every tracked product is above its reorder level.</EmptyState>
      </Section>
    )
  return (
    <Section>
      <StockTable
        rows={low.data.map((inv, i) => ({
          product: products[i]?.data,
          productId: inv.productId,
          inventory: inv,
          loading: false,
        }))}
      />
    </Section>
  )
}

interface Row {
  product?: Product
  productId?: number
  inventory?: Inventory | null
  loading: boolean
  error?: unknown
}

function StockTable({ rows }: { rows: Row[] }) {
  const { isAdmin } = useAuth()
  const [action, setAction] = useState<{ type: Action; productId: number; product?: Product; inventory?: Inventory } | null>(
    null,
  )
  return (
    <>
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>Product</th>
              <th>Purity</th>
              <th className="num">Net weight</th>
              <th className="num">In stock</th>
              <th className="num">Reorder at</th>
              <th>Status</th>
              <th>Updated</th>
              <th className="relative">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody className="stagger-rows">
            {rows.map((r) => {
              const id = r.product?.id ?? r.productId!
              const inv = r.inventory
              const open = (type: Action) => setAction({ type, productId: id, product: r.product, inventory: inv ?? undefined })
              return (
                <tr key={id}>
                  <td className="min-w-[15rem]">
                    <p className="font-medium leading-snug">{r.product?.name ?? `Product #${id}`}</p>
                    <p className="text-xs text-ink-soft">{r.product?.sku}</p>
                  </td>
                  <td className="whitespace-nowrap">{r.product ? purityText(r.product.purity) : '—'}</td>
                  <td className="num">{r.product ? weight(r.product.netWeight) : '—'}</td>
                  {r.loading ? (
                    <td colSpan={4} className="text-ink-soft">
                      Loading…
                    </td>
                  ) : r.error ? (
                    <td colSpan={4} className="text-ruby">
                      Could not load stock
                    </td>
                  ) : !inv ? (
                    <td colSpan={4} className="text-ink-soft">
                      Stock not set up yet
                    </td>
                  ) : (
                    <>
                      <td className="num text-base font-semibold">{count(inv.availableQuantity)}</td>
                      <td className="num text-ink-soft">{count(inv.reorderLevel)}</td>
                      <td>{inv.lowStock ? <Badge tone="ruby">Low stock</Badge> : <Badge tone="leaf">OK</Badge>}</td>
                      <td className="whitespace-nowrap text-ink-soft">{dateTime(inv.updatedAt)}</td>
                    </>
                  )}
                  <td className="whitespace-nowrap text-right">
                    {isAdmin && !r.loading && !r.error && !inv && (
                      <button className="btn btn-secondary btn-sm" onClick={() => open('create')}>
                        Set up stock
                      </button>
                    )}
                    {inv && (
                      <ManageMenu
                        label={`Manage stock for ${r.product?.name ?? `product #${id}`}`}
                        items={[
                          { label: 'Stock history', icon: ScrollText, onSelect: () => open('movements') },
                          ...(isAdmin
                            ? [
                                { label: 'Stock in', icon: PackagePlus, onSelect: () => open('stock-in') },
                                { label: 'Adjust stock', icon: SlidersHorizontal, onSelect: () => open('adjust') },
                                { label: 'Change reorder level', icon: BellRing, onSelect: () => open('reorder') },
                              ]
                            : []),
                        ]}
                      />
                    )}
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      <Modal
        open={action !== null && action.type !== 'movements'}
        title={
          action?.type === 'create'
            ? 'Set up stock'
            : action?.type === 'stock-in'
              ? 'Stock in'
              : action?.type === 'adjust'
                ? 'Adjust stock'
                : 'Change reorder level'
        }
        onClose={() => setAction(null)}
      >
        {action && action.type !== 'movements' && (
          <StockForm
            type={action.type}
            productId={action.productId}
            productName={action.product?.name}
            inventory={action.inventory}
            onDone={() => setAction(null)}
          />
        )}
      </Modal>
      <Modal
        open={action?.type === 'movements'}
        title={`Stock history${action?.product ? ` · ${action.product.name}` : ''}`}
        onClose={() => setAction(null)}
        wide
      >
        {action?.type === 'movements' && <Movements productId={action.productId} />}
      </Modal>
    </>
  )
}

interface MenuItem {
  label: string
  icon: LucideIcon
  onSelect: () => void
}

const MENU_WIDTH = 216 // px, matches w-54
const MENU_GAP = 4

/**
 * A small action menu for one table row. It is rendered in a portal with fixed coordinates so the
 * table's overflow-x wrapper cannot clip it, and closes on outside click, Escape, Tab, scroll or resize.
 */
function ManageMenu({ label: accessibleLabel, items }: { label: string; items: MenuItem[] }) {
  const [pos, setPos] = useState<{ top?: number; bottom?: number; left: number } | null>(null)
  const button = useRef<HTMLButtonElement>(null)
  const menu = useRef<HTMLDivElement>(null)
  const menuId = useId()
  const open = pos !== null

  const show = () => {
    const r = button.current?.getBoundingClientRect()
    if (!r) return
    const estimatedHeight = items.length * 40 + 12
    const left = Math.max(8, Math.min(r.right - MENU_WIDTH, window.innerWidth - MENU_WIDTH - 8))
    const fitsBelow = r.bottom + MENU_GAP + estimatedHeight <= window.innerHeight - 8
    setPos(
      fitsBelow ? { top: r.bottom + MENU_GAP, left } : { bottom: window.innerHeight - r.top + MENU_GAP, left },
    )
  }

  useEffect(() => {
    if (!open) return
    menu.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus()
    const close = () => setPos(null)
    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node
      if (!menu.current?.contains(target) && !button.current?.contains(target)) close()
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        close()
        button.current?.focus()
      } else if (e.key === 'Tab') {
        close()
      }
    }
    // Fixed coordinates would drift away from the button, so any scroll closes the menu.
    const onScroll = (e: Event) => {
      if (!menu.current?.contains(e.target as Node)) close()
    }
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', close)
    }
  }, [open])

  const onMenuKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    const buttons = Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])
    if (!buttons.length) return
    const i = buttons.indexOf(document.activeElement as HTMLButtonElement)
    let next: number | null = null
    if (e.key === 'ArrowDown') next = (i + 1) % buttons.length
    else if (e.key === 'ArrowUp') next = (i - 1 + buttons.length) % buttons.length
    else if (e.key === 'Home') next = 0
    else if (e.key === 'End') next = buttons.length - 1
    if (next !== null) {
      e.preventDefault()
      buttons[next].focus()
    }
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        className="btn btn-secondary btn-sm gap-1"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={accessibleLabel}
        onClick={() => (open ? setPos(null) : show())}
        onKeyDown={(e) => {
          if (!open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
            e.preventDefault()
            show()
          }
        }}
      >
        Manage
        <ChevronDown
          className={`h-3.5 w-3.5 transition-transform duration-150 ${open ? 'rotate-180' : ''}`}
          aria-hidden="true"
        />
      </button>
      {open &&
        createPortal(
          <div
            ref={menu}
            id={menuId}
            role="menu"
            aria-label={accessibleLabel}
            onKeyDown={onMenuKeyDown}
            style={{ top: pos.top, bottom: pos.bottom, left: pos.left, width: MENU_WIDTH }}
            className="fixed z-50 animate-scale-in rounded-xl border border-gold/25 bg-surface p-1.5 text-left text-sm text-ink shadow-float"
          >
            {items.map((item) => (
              <button
                key={item.label}
                type="button"
                role="menuitem"
                className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left outline-none hover:bg-gold-wash focus:bg-gold-wash focus:text-brand"
                onClick={() => {
                  setPos(null)
                  item.onSelect()
                }}
              >
                <item.icon className="h-4 w-4 shrink-0 text-gold" aria-hidden="true" />
                {item.label}
              </button>
            ))}
          </div>,
          document.body,
        )}
    </>
  )
}

function StockForm({
  type,
  productId,
  productName,
  inventory,
  onDone,
}: {
  type: Exclude<Action, 'movements'>
  productId: number
  productName?: string
  inventory?: Inventory
  onDone: () => void
}) {
  const [quantity, setQuantity] = useState(type === 'reorder' ? String(inventory?.reorderLevel ?? '') : '')
  const [reorder, setReorder] = useState('2')
  const [reason, setReason] = useState('')
  const [error, setError] = useState<string | null>(null)

  const save = useAction(
    async () => {
      const q = Number(quantity)
      if (type === 'create')
        return inventoryApi.create({ productId, initialQuantity: q, reorderLevel: Number(reorder) })
      if (type === 'stock-in') return inventoryApi.stockIn(productId, { quantity: q, reason: reason.trim() })
      if (type === 'adjust') return inventoryApi.adjust(productId, { quantityChange: q, reason: reason.trim() })
      return inventoryApi.setReorderLevel(productId, q)
    },
    {
      success: (inv) => `${productName ?? 'Product'}: ${inv.availableQuantity} in stock`,
      invalidate: [['inventory'], ['reports']],
      onSuccess: onDone,
    },
  )

  const validate = (): string | null => {
    const q = Number(quantity)
    if (quantity.trim() === '' || !Number.isInteger(q)) return 'Enter a whole number'
    if (type === 'create' && (q < 0 || q > MAX_QTY)) return `Opening stock must be between 0 and ${MAX_QTY}`
    if (type === 'create' && !(Number.isInteger(Number(reorder)) && Number(reorder) >= 0))
      return 'Reorder level must be 0 or more'
    if (type === 'stock-in' && (q < 1 || q > MAX_QTY)) return `Quantity must be between 1 and ${MAX_QTY}`
    if (type === 'adjust' && (q === 0 || Math.abs(q) > MAX_QTY)) return 'Enter a change other than zero'
    if (type === 'adjust' && inventory && inventory.availableQuantity + q < 0)
      return `Only ${inventory.availableQuantity} in stock, so you can remove at most that many`
    if (type === 'reorder' && q < 0) return 'Reorder level must be 0 or more'
    if ((type === 'stock-in' || type === 'adjust') && !reason.trim()) return 'Enter a reason'
    return null
  }

  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        const msg = validate()
        setError(msg)
        if (!msg) save.mutate(undefined)
      }}
    >
      <p className="text-sm text-ink-soft">
        {productName ?? `Product #${productId}`}
        {inventory && ` · ${inventory.availableQuantity} in stock now`}
      </p>
      <div>
        <label className="label" htmlFor="qty">
          {type === 'create'
            ? 'Opening stock (pieces)'
            : type === 'stock-in'
              ? 'Pieces received'
              : type === 'adjust'
                ? 'Change in pieces'
                : 'Warn when stock falls to'}
        </label>
        <input
          id="qty"
          type="number"
          step="1"
          className="input"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          autoFocus
        />
        {type === 'adjust' && (
          <p className="mt-1 text-xs text-ink-soft">Use a minus sign to remove pieces, for example −1 for a damaged piece.</p>
        )}
      </div>
      {type === 'create' && (
        <div>
          <label className="label" htmlFor="reorder">
            Warn when stock falls to
          </label>
          <input
            id="reorder"
            type="number"
            min="0"
            step="1"
            className="input"
            value={reorder}
            onChange={(e) => setReorder(e.target.value)}
          />
        </div>
      )}
      {(type === 'stock-in' || type === 'adjust') && (
        <div>
          <label className="label" htmlFor="reason">
            Reason
          </label>
          <input
            id="reason"
            className="input"
            maxLength={255}
            placeholder={type === 'stock-in' ? 'New stock from karigar' : 'Stock count correction'}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </div>
      )}
      {error && <p className="text-sm text-ruby">{error}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-secondary" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="btn btn-primary" disabled={save.isPending}>
          {save.isPending ? 'Saving…' : 'Save'}
        </button>
      </div>
    </form>
  )
}

function Movements({ productId }: { productId: number }) {
  const [page, setPage] = useState(0)
  const q = useQuery({
    queryKey: ['inventory', productId, 'movements', page],
    queryFn: () => inventoryApi.movements(productId, page, 15),
    placeholderData: keepPreviousData,
  })
  if (q.isLoading) return <Spinner />
  if (q.error) return <ErrorState error={q.error} onRetry={q.refetch} />
  if (!q.data?.items.length) return <EmptyState title="No stock movements yet" />
  return (
    <div className="-mx-6 -my-5">
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>When</th>
              <th>Type</th>
              <th className="num">Change</th>
              <th className="num">Balance</th>
              <th>Reason / reference</th>
              <th>By</th>
            </tr>
          </thead>
          <tbody>
            {q.data.items.map((m) => (
              <tr key={m.id}>
                <td className="whitespace-nowrap">{dateTime(m.createdAt)}</td>
                <td>{label(m.movementType)}</td>
                <td className={`num font-medium ${m.quantityChange < 0 ? 'text-ruby' : 'text-leaf'}`}>
                  {m.quantityChange > 0 ? `+${m.quantityChange}` : m.quantityChange}
                </td>
                <td className="num">{m.balanceAfter}</td>
                <td className="text-ink-soft">
                  {m.reason || '—'}
                  {m.referenceType && (
                    <span className="block text-xs">
                      {label(m.referenceType)} {m.referenceId}
                    </span>
                  )}
                </td>
                <td className="text-ink-soft">{m.createdBy ?? '—'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Pagination {...q.data} onChange={setPage} />
    </div>
  )
}
