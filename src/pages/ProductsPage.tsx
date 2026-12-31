import { zodResolver } from '@hookform/resolvers/zod'
import { keepPreviousData, useQueries, useQuery } from '@tanstack/react-query'
import { LayoutGrid, List, Search, ShoppingBag, X } from 'lucide-react'
import { useMemo, useState, type CSSProperties } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { Link, useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { inventoryApi, metalRatesApi, productsApi } from '../api/catalog'
import { parseError } from '../api/errors'
import { useAuth } from '../auth/AuthContext'
import { AdminOnly } from '../auth/guards'
import { JewelBadge } from '../components/Jewel'
import { Tilt } from '../components/motion'
import {
  ActiveBadge,
  ConfirmDialog,
  EmptyState,
  EnumOptions,
  ErrorState,
  Field,
  FormActions,
  Modal,
  PageHeader,
  Pagination,
  Section,
  Spinner,
} from '../components/ui'
import type { Inventory, MetalRate, Product, ProductSearch } from '../types/api'
import {
  MAKING_CHARGE_TYPES,
  METAL_TYPES,
  PURITIES,
  PURITY_METAL,
  label,
  type MetalType,
  type Purity,
} from '../types/enums'
import { makingChargeText, moneyWhole, weight } from '../utils/format'
import { purityText } from '../utils/bullion'
import { applyServerErrors } from '../utils/forms'
import { photoFor } from '../utils/photos'
import { useAction, useActiveProducts } from '../utils/hooks'

const purityFor = (metal: MetalType | '' | undefined) =>
  PURITIES.filter((p) => !metal || PURITY_METAL[p] === metal)

export function ProductsPage() {
  const { isAdmin } = useAuth()
  const [params] = useSearchParams()
  const [view, setView] = useState<'grid' | 'table'>('grid')
  const [search, setSearch] = useState<ProductSearch>({
    keyword: params.get('keyword') ?? '',
    category: params.get('category') ?? '',
    metalType: '',
    purity: '',
    active: isAdmin ? '' : true,
    page: 0,
    size: 20,
    sortBy: 'name',
    direction: 'ASC',
  })
  const [editing, setEditing] = useState<Product | 'new' | null>(isAdmin && params.has('new') ? 'new' : null)
  const [toggling, setToggling] = useState<Product | null>(null)

  const products = useQuery({
    queryKey: ['products', 'search', search],
    queryFn: () => productsApi.search(search),
    placeholderData: keepPreviousData,
  })

  const rates = useQuery({ queryKey: ['metal-rates', 'current'], queryFn: metalRatesApi.currentAll })
  const rateByPurity = useMemo(() => {
    const m = new Map<Purity, MetalRate>()
    for (const r of rates.data ?? []) m.set(r.purity, r)
    return m
  }, [rates.data])

  // Category chips come from the pieces on sale, with how many designs each has.
  const allActive = useActiveProducts()
  const categories = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of allActive.data ?? []) m.set(p.category, (m.get(p.category) ?? 0) + 1)
    return Array.from(m.entries()).sort((a, b) => b[1] - a[1])
  }, [allActive.data])

  // Stock for the pieces on this page (inventory has no list endpoint). 404 = stock not set up.
  const pageItems = products.data?.items ?? []
  const stockQueries = useQueries({
    queries: pageItems.map((p) => ({
      queryKey: ['inventory', p.id],
      queryFn: () =>
        inventoryApi.get(p.id).catch((err) => {
          if (parseError(err).status === 404) return null
          throw err
        }),
      staleTime: 30_000,
    })),
  })
  const stockById = new Map<number, Inventory | null | undefined>()
  pageItems.forEach((p, i) => stockById.set(p.id, stockQueries[i]?.data))

  const filtersActive =
    !!search.keyword || !!search.category || !!search.metalType || !!search.purity || search.active !== (isAdmin ? '' : true)
  const clearFilters = () =>
    setSearch((s) => ({ ...s, page: 0, keyword: '', category: '', metalType: '', purity: '', active: isAdmin ? '' : true }))

  const toggle = useAction((p: Product) => productsApi.setActive(p.id, !p.active), {
    success: (p) => `${p.name} is now ${p.active ? 'on sale' : 'off sale'}`,
    invalidate: [['products']],
    onSuccess: () => setToggling(null),
  })

  const set = (patch: Partial<ProductSearch>) => setSearch((s) => ({ ...s, page: 0, ...patch }))

  return (
    <>
      <PageHeader
        title="Products"
        description="Every design the shop sells. Prices are worked out from weight, purity and making charge when an order is placed."
        actions={
          <>
            <div className="flex rounded-full border border-line bg-surface p-1" role="group" aria-label="View">
              {(
                [
                  ['grid', LayoutGrid, 'Cards'],
                  ['table', List, 'Table'],
                ] as const
              ).map(([v, Icon, text]) => (
                <button
                  key={v}
                  onClick={() => setView(v)}
                  aria-pressed={view === v}
                  className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-medium ${
                    view === v ? 'bg-brand-solid text-white' : 'text-ink-soft hover:text-brand'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {text}
                </button>
              ))}
            </div>
            <AdminOnly>
              <button className="btn btn-primary" onClick={() => setEditing('new')}>
                Add product
              </button>
            </AdminOnly>
          </>
        }
      />

      <Section>
        <div className="space-y-4 border-b border-line p-5">
          {/* Row 1: search, metal, sort */}
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-60 flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-soft" aria-hidden="true" />
              <input
                className="input pl-10"
                placeholder="Search by name or SKU"
                aria-label="Search products"
                value={search.keyword}
                onChange={(e) => set({ keyword: e.target.value })}
              />
            </div>
            <div className="flex rounded-full border border-line bg-paper p-1" role="group" aria-label="Metal">
              {(['', ...METAL_TYPES] as const).map((m) => (
                <button
                  key={m || 'all'}
                  onClick={() => set({ metalType: m, purity: '' })}
                  aria-pressed={search.metalType === m}
                  className={`rounded-full px-3.5 py-1.5 text-sm transition-colors ${
                    search.metalType === m ? 'bg-surface font-medium text-brand shadow-card' : 'text-ink-soft hover:text-brand'
                  }`}
                >
                  {m ? label(m) : 'All metals'}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                className="input w-auto "
                aria-label="Purity"
                value={search.purity}
                onChange={(e) => set({ purity: e.target.value as Purity | '' })}
              >
                <EnumOptions values={purityFor(search.metalType)} any="Any purity" />
              </select>
              {isAdmin && (
                <select
                  className="input w-auto "
                  aria-label="Status"
                  value={String(search.active)}
                  onChange={(e) => set({ active: e.target.value === '' ? '' : e.target.value === 'true' })}
                >
                  <option value="">On and off sale</option>
                  <option value="true">On sale</option>
                  <option value="false">Off sale</option>
                </select>
              )}
            </div>
          </div>

          {/* Row 2: category chips, one scrollable row (scrollbar hidden; the edge fade hints at more) */}
          <div className="-mx-5 flex items-center gap-2 overflow-x-auto px-5 [mask-image:linear-gradient(to_right,black_92%,transparent)] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
            <button
              onClick={() => set({ category: '' })}
              aria-pressed={!search.category}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm transition-colors ${
                !search.category ? 'border-brand bg-brand-solid text-white' : 'border-line bg-surface text-ink hover:border-gold/60'
              }`}
            >
              All designs
            </button>
            {categories.map(([name, n]) => (
              <button
                key={name}
                onClick={() => set({ category: search.category === name ? '' : name })}
                aria-pressed={search.category === name}
                className={`flex shrink-0 items-center gap-2 rounded-full border py-1 pr-3.5 pl-1 text-sm transition-colors ${
                  search.category === name ? 'border-brand bg-brand-solid text-white' : 'border-line bg-surface text-ink hover:border-gold/60'
                }`}
              >
                <JewelBadge category={name} size="xs" />
                {name}
                <span className={search.category === name ? 'text-white/70' : 'text-ink-soft'}>{n}</span>
              </button>
            ))}
          </div>
        </div>

        {/* Result summary */}
        {products.data && (
          <div className="flex items-center justify-between gap-3 px-5 pt-4 text-sm text-ink-soft">
            <p>
              <span className="font-display text-lg font-semibold text-ink">{products.data.totalElements}</span>{' '}
              {products.data.totalElements === 1 ? 'design' : 'designs'}
              {search.category && <> in {search.category}</>}
              {search.metalType && <> · {label(search.metalType)}</>}
              {search.purity && <> · {label(search.purity)}</>}
            </p>
            <div className="flex items-center gap-4">
              {filtersActive && (
                <button onClick={clearFilters} className="inline-flex items-center gap-1 text-brand underline-offset-4 hover:underline">
                  <X className="h-3.5 w-3.5" aria-hidden="true" /> Clear filters
                </button>
              )}
              <select
                className="input w-auto py-1.5 text-sm"
                aria-label="Sort"
                value={`${search.sortBy}:${search.direction}`}
                onChange={(e) => {
                  const [sortBy, direction] = e.target.value.split(':') as [ProductSearch['sortBy'], 'ASC' | 'DESC']
                  set({ sortBy, direction })
                }}
              >
                <option value="name:ASC">Name, A to Z</option>
                <option value="name:DESC">Name, Z to A</option>
                <option value="netWeight:DESC">Heaviest first</option>
                <option value="netWeight:ASC">Lightest first</option>
                <option value="createdAt:DESC">Newest first</option>
                <option value="sku:ASC">SKU</option>
              </select>
            </div>
          </div>
        )}

        {products.isLoading ? (
          <Spinner />
        ) : products.error ? (
          <ErrorState error={products.error} onRetry={products.refetch} />
        ) : products.data && products.data.items.length > 0 ? (
          <>
            {view === 'grid' ? (
              <ul className="stagger-items grid grid-cols-1 gap-5 p-5 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-4">
                {products.data.items.map((p) => (
                  <ProductCard
                    key={p.id}
                    product={p}
                    rate={rateByPurity.get(p.purity)}
                    stock={stockById.get(p.id)}
                    isAdmin={isAdmin}
                    onEdit={() => setEditing(p)}
                    onToggle={() => setToggling(p)}
                  />
                ))}
              </ul>
            ) : (
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>SKU</th>
                    <th>Name</th>
                    <th>Category</th>
                    <th>Metal</th>
                    <th className="num">Gross</th>
                    <th className="num">Stone</th>
                    <th className="num">Net</th>
                    <th>Making charge</th>
                    <th>Stock</th>
                    <th>Status</th>
                    {isAdmin && <th />}
                  </tr>
                </thead>
                <tbody>
                  {products.data.items.map((p) => (
                    <tr key={p.id}>
                      <td className="whitespace-nowrap text-ink-soft">{p.sku}</td>
                      <td>
                        <span className="flex items-center gap-3">
                          <JewelBadge category={p.category} size="sm" />
                          <span className="font-medium">{p.name}</span>
                        </span>
                      </td>
                      <td>{p.category}</td>
                      <td className="whitespace-nowrap">{purityText(p.purity)}</td>
                      <td className="num">{weight(p.grossWeight)}</td>
                      <td className="num">{weight(p.stoneWeight)}</td>
                      <td className="num font-medium">{weight(p.netWeight)}</td>
                      <td className="whitespace-nowrap">{makingChargeText(p.makingChargeType, p.makingChargeValue)}</td>
                      <td>
                        <StockBadge stock={stockById.get(p.id)} />
                      </td>
                      <td>
                        <ActiveBadge active={p.active} />
                      </td>
                      {isAdmin && (
                        <td className="whitespace-nowrap text-right">
                          <button className="btn btn-ghost btn-sm" onClick={() => setEditing(p)}>
                            Edit
                          </button>
                          <button className="btn btn-ghost btn-sm" onClick={() => setToggling(p)}>
                            {p.active ? 'Take off sale' : 'Put on sale'}
                          </button>
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            )}
            <Pagination {...products.data} onChange={(page) => setSearch((s) => ({ ...s, page }))} />
          </>
        ) : (
          <EmptyState title="No products found">
            {filtersActive ? (
              <button onClick={clearFilters} className="text-brand underline-offset-4 hover:underline">
                Clear the filters
              </button>
            ) : isAdmin ? (
              'Add a product to start selling it.'
            ) : (
              'Nothing is on sale yet.'
            )}
          </EmptyState>
        )}
      </Section>

      <Modal
        open={editing !== null}
        title={editing === 'new' ? 'Add product' : 'Edit product'}
        onClose={() => setEditing(null)}
        wide
      >
        {editing !== null && (
          <ProductForm product={editing === 'new' ? null : editing} onDone={() => setEditing(null)} />
        )}
      </Modal>

      <ConfirmDialog
        open={!!toggling}
        title={toggling?.active ? 'Take product off sale?' : 'Put product on sale?'}
        message={
          toggling?.active
            ? `${toggling.name} will no longer be offered in new orders. Existing orders are not affected.`
            : `${toggling?.name} can be added to new orders again.`
        }
        confirmLabel={toggling?.active ? 'Take off sale' : 'Put on sale'}
        danger={toggling?.active}
        busy={toggle.isPending}
        onConfirm={() => toggling && toggle.mutate(toggling)}
        onClose={() => setToggling(null)}
      />
    </>
  )
}

/** Rough price before tax at today's rate; the order sets the exact price. */
function estimate(p: Product, rate?: MetalRate): number | null {
  if (!rate) return null
  const metal = p.netWeight * rate.ratePerGram
  const making =
    p.makingChargeType === 'PER_GRAM'
      ? p.netWeight * p.makingChargeValue
      : p.makingChargeType === 'PERCENTAGE'
        ? (metal * p.makingChargeValue) / 100
        : p.makingChargeValue
  return metal + making
}

/** "4 in stock" / "Low stock" / "Out of stock" for the counter. */
function StockBadge({ stock, overlay = false }: { stock: Inventory | null | undefined; overlay?: boolean }) {
  if (stock === undefined) return <span className="text-xs text-ink-soft">…</span>
  const base = overlay ? 'shadow-sm backdrop-blur-sm' : ''
  if (stock === null)
    return <span className={`rounded-full bg-surface/85 px-2.5 py-0.5 text-xs text-ink-soft ring-1 ring-line ${base}`}>Stock not set up</span>
  if (stock.availableQuantity === 0)
    return <span className={`rounded-full bg-ruby px-2.5 py-0.5 text-xs font-medium text-white ${base}`}>Out of stock</span>
  if (stock.lowStock)
    return (
      <span className={`rounded-full bg-amber-wash px-2.5 py-0.5 text-xs font-medium text-amber ring-1 ring-amber/30 ${base}`}>
        Low stock · {stock.availableQuantity} left
      </span>
    )
  return (
    <span className={`rounded-full bg-leaf-wash px-2.5 py-0.5 text-xs font-medium text-leaf ring-1 ring-leaf/25 ${base}`}>
      {stock.availableQuantity} in stock
    </span>
  )
}

function ProductCard({
  product: p,
  rate,
  stock,
  isAdmin,
  onEdit,
  onToggle,
}: {
  product: Product
  rate?: MetalRate
  stock: Inventory | null | undefined
  isAdmin: boolean
  onEdit: () => void
  onToggle: () => void
}) {
  const price = estimate(p, rate)
  const photo = photoFor(p)
  return (
    <li className="flex">
      {/* Off-sale pieces stay flat: no tilt, no sheen. */}
      <Tilt
        disabled={!p.active}
        className={`group/card flex w-full flex-col rounded-2xl border border-line bg-surface shadow-card hover:shadow-float ${
          p.active ? '' : 'opacity-70'
        }`}
      >
        <div
          className={`tilt-3d relative flex items-center justify-center rounded-t-[15px] bg-linear-to-br from-gold-wash via-paper to-brand-wash h-52`}
        >
          {photo ? (
            <>
              {/* Category photo; the clip lives on this inner layer so the card itself keeps its 3D. */}
              <div className="absolute inset-0 overflow-hidden rounded-t-[15px]">
                <img
                  src={photo}
                  alt={`${p.category} from the collection`}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-700 ease-out group-hover/card:scale-105"
                />
                <div className="absolute inset-0 bg-linear-to-t from-brand-deep/45 via-transparent to-transparent" />
              </div>
              <span className="tilt-pop absolute right-3 bottom-3" style={{ '--pop': '40px' } as CSSProperties}>
                <JewelBadge category={p.category} size="sm" />
              </span>
            </>
          ) : (
            <>
              {/* Soft shadow under the jewel; it spreads and fades as the jewel lifts. */}
              <span
                className="tilt-shadow absolute inset-x-0 bottom-5 mx-auto h-3 w-20 rounded-[50%] bg-brand-deep/30 blur-md"
                aria-hidden="true"
              />
              <span className="tilt-pop relative" style={{ '--pop': '44px' } as CSSProperties}>
                <JewelBadge category={p.category} size="lg" />
              </span>
            </>
          )}
          <span
            className="tilt-pop absolute top-3 left-3 rounded-full bg-surface/85 px-2.5 py-0.5 text-xs font-medium text-brand ring-1 ring-gold/25"
            style={{ '--pop': '18px' } as CSSProperties}
          >
            {purityText(p.purity)}
          </span>
          <span className="tilt-pop absolute top-3 right-3" style={{ '--pop': '18px' } as CSSProperties}>
            {p.active ? (
              <StockBadge stock={stock} overlay />
            ) : (
              <span className="rounded-full bg-ink/75 px-2.5 py-0.5 text-xs text-white">Off sale</span>
            )}
          </span>
        </div>
        <div className="flex flex-1 flex-col p-5">
          <p className="text-xs tracking-wide text-ink-soft">
            {p.category} · {p.sku}
          </p>
          <h3 className="mt-1 font-display text-xl font-semibold leading-snug text-ink">{p.name}</h3>
          <p className="mt-2 text-sm text-ink-soft">
            Net {weight(p.netWeight)}
            {p.stoneWeight > 0 && <> · stones {weight(p.stoneWeight)}</>}
          </p>
          <p className="pb-4 text-sm text-ink-soft">Making {makingChargeText(p.makingChargeType, p.makingChargeValue)}</p>
          <div className="mt-auto flex items-end justify-between gap-3 border-t border-line pt-4">
            <div>
              <p className="text-xs text-ink-soft">{price !== null ? 'About, before tax' : 'Price'}</p>
              <p className="font-display text-2xl font-semibold text-brand">
                {price !== null ? moneyWhole(price) : <span className="text-base italic text-ink-soft">rate not set</span>}
              </p>
            </div>
            {p.active && stock && stock.availableQuantity > 0 && (
              <Link to={`/orders/new?productId=${p.id}`} className="btn btn-primary btn-sm gap-1.5">
                <ShoppingBag className="h-3.5 w-3.5" aria-hidden="true" /> Order this
              </Link>
            )}
          </div>
          {isAdmin && (
            <div className="mt-3 flex gap-1 border-t border-dashed border-line pt-2">
              <button className="btn btn-ghost btn-sm" onClick={onEdit}>
                Edit
              </button>
              <button className="btn btn-ghost btn-sm" onClick={onToggle}>
                {p.active ? 'Take off sale' : 'Put on sale'}
              </button>
            </div>
          )}
        </div>
      </Tilt>
    </li>
  )
}

const productSchema = z
  .object({
    name: z.string().trim().min(1, 'Enter a name').max(150),
    category: z.string().trim().min(1, 'Enter a category, such as Ring or Necklace').max(80),
    metalType: z.enum(METAL_TYPES),
    purity: z.enum(PURITIES),
    grossWeight: z.number({ error: 'Enter the gross weight' }).positive('Must be more than zero'),
    stoneWeight: z.number({ error: 'Enter the stone weight (0 if none)' }).min(0, 'Cannot be negative'),
    makingChargeType: z.enum(MAKING_CHARGE_TYPES),
    makingChargeValue: z.number({ error: 'Enter the making charge' }).min(0, 'Cannot be negative'),
  })
  .refine((v) => PURITY_METAL[v.purity] === v.metalType, {
    path: ['purity'],
    message: 'This purity does not belong to the chosen metal',
  })
  .refine((v) => v.stoneWeight < v.grossWeight, {
    path: ['stoneWeight'],
    message: 'Stone weight must be less than gross weight',
  })
type ProductValues = z.infer<typeof productSchema>

function ProductForm({ product, onDone }: { product: Product | null; onDone: () => void }) {
  const {
    register,
    handleSubmit,
    control,
    setValue,
    setError,
    formState: { errors },
  } = useForm<ProductValues>({
    resolver: zodResolver(productSchema),
    defaultValues: product
      ? {
          name: product.name,
          category: product.category,
          metalType: product.metalType,
          purity: product.purity,
          grossWeight: product.grossWeight,
          stoneWeight: product.stoneWeight,
          makingChargeType: product.makingChargeType,
          makingChargeValue: product.makingChargeValue,
        }
      : { metalType: 'GOLD', purity: 'K22', stoneWeight: 0, makingChargeType: 'PER_GRAM' },
  })
  const [metal, chargeType, gross, stone] = useWatch({
    control,
    name: ['metalType', 'makingChargeType', 'grossWeight', 'stoneWeight'],
  })
  const net = Number.isFinite(gross) && Number.isFinite(stone) ? Math.max(0, gross - stone) : null

  const save = useAction(
    (v: ProductValues) => (product ? productsApi.update(product.id, v) : productsApi.create(v)),
    {
      success: (p) => (product ? `${p.name} saved` : `${p.name} added as ${p.sku}`),
      invalidate: [['products']],
      onSuccess: onDone,
    },
  )

  return (
    <form
      onSubmit={handleSubmit((v) => save.mutate(v, { onError: (err) => applyServerErrors(err, setError) }))}
      noValidate
      className="grid gap-4 sm:grid-cols-2"
    >
      <Field label="Name" error={errors.name?.message} className="sm:col-span-2">
        {(id) => <input id={id} className="input" aria-invalid={!!errors.name} {...register('name')} />}
      </Field>
      <Field label="Category" error={errors.category?.message}>
        {(id) => (
          <input
            id={id}
            className="input"
            list="category-suggestions"
            aria-invalid={!!errors.category}
            {...register('category')}
          />
        )}
      </Field>
      <datalist id="category-suggestions">
        {['Ring', 'Necklace', 'Chain', 'Bangle', 'Bracelet', 'Earrings', 'Pendant', 'Anklet', 'Coin'].map((c) => (
          <option key={c} value={c} />
        ))}
      </datalist>
      <div className="grid grid-cols-2 gap-3">
        <Field label="Metal" error={errors.metalType?.message}>
          {(id) => (
            <select
              id={id}
              className="input"
              {...register('metalType', {
                onChange: (e) => setValue('purity', purityFor(e.target.value as MetalType)[0]),
              })}
            >
              <EnumOptions values={METAL_TYPES} />
            </select>
          )}
        </Field>
        <Field label="Purity" error={errors.purity?.message}>
          {(id) => (
            <select id={id} className="input" {...register('purity')}>
              <EnumOptions values={purityFor(metal)} />
            </select>
          )}
        </Field>
      </div>
      <Field label="Gross weight (g)" error={errors.grossWeight?.message}>
        {(id) => (
          <input
            id={id}
            type="number"
            step="0.001"
            min="0"
            className="input"
            aria-invalid={!!errors.grossWeight}
            {...register('grossWeight', { valueAsNumber: true })}
          />
        )}
      </Field>
      <Field
        label="Stone weight (g)"
        error={errors.stoneWeight?.message}
        hint={net !== null ? `Net metal weight: ${net.toFixed(3)} g` : undefined}
      >
        {(id) => (
          <input
            id={id}
            type="number"
            step="0.001"
            min="0"
            className="input"
            aria-invalid={!!errors.stoneWeight}
            {...register('stoneWeight', { valueAsNumber: true })}
          />
        )}
      </Field>
      <Field label="Making charge type" error={errors.makingChargeType?.message}>
        {(id) => (
          <select id={id} className="input" {...register('makingChargeType')}>
            <EnumOptions values={MAKING_CHARGE_TYPES} />
          </select>
        )}
      </Field>
      <Field
        label={chargeType === 'PERCENTAGE' ? 'Making charge (%)' : 'Making charge (₹)'}
        error={errors.makingChargeValue?.message}
        hint={
          chargeType === 'PER_GRAM'
            ? 'Charged for each gram of net weight'
            : chargeType === 'PERCENTAGE'
              ? 'Percentage of the metal value'
              : 'One fixed amount per piece'
        }
      >
        {(id) => (
          <input
            id={id}
            type="number"
            step="0.01"
            min="0"
            className="input"
            aria-invalid={!!errors.makingChargeValue}
            {...register('makingChargeValue', { valueAsNumber: true })}
          />
        )}
      </Field>
      <div className="sm:col-span-2">
        <FormActions onCancel={onDone} submitLabel={product ? 'Save changes' : 'Add product'} busy={save.isPending} />
      </div>
    </form>
  )
}
