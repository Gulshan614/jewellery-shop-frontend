import { zodResolver } from '@hookform/resolvers/zod'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { LayoutGrid, List } from 'lucide-react'
import { useMemo, useState, type CSSProperties } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { metalRatesApi, productsApi } from '../api/catalog'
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
import type { MetalRate, Product, ProductSearch } from '../types/api'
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
import { applyServerErrors } from '../utils/forms'
import { photoForCategory } from '../utils/photos'
import { useAction } from '../utils/hooks'

const purityFor = (metal: MetalType | '' | undefined) =>
  PURITIES.filter((p) => !metal || PURITY_METAL[p] === metal)

export function ProductsPage() {
  const { isAdmin } = useAuth()
  const [params] = useSearchParams()
  const [view, setView] = useState<'grid' | 'table'>('grid')
  const [search, setSearch] = useState<ProductSearch>({
    keyword: '',
    category: params.get('category') ?? '',
    metalType: '',
    purity: '',
    active: isAdmin ? '' : true,
    page: 0,
    size: 20,
    sortBy: 'name',
    direction: 'ASC',
  })
  const [editing, setEditing] = useState<Product | 'new' | null>(null)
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
            <div className="flex rounded-full border border-line bg-white p-1" role="group" aria-label="View">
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
                    view === v ? 'bg-maroon text-white' : 'text-ink-soft hover:text-maroon'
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
        <div className="grid grid-cols-2 gap-3 border-b border-line p-4 md:grid-cols-3 xl:grid-cols-6">
          <input
            className="input col-span-2"
            placeholder="Search by name or SKU"
            aria-label="Search"
            value={search.keyword}
            onChange={(e) => set({ keyword: e.target.value })}
          />
          <input
            className="input"
            placeholder="Category"
            aria-label="Category"
            value={search.category}
            onChange={(e) => set({ category: e.target.value })}
          />
          <select
            className="input"
            aria-label="Metal"
            value={search.metalType}
            onChange={(e) => set({ metalType: e.target.value as MetalType | '', purity: '' })}
          >
            <EnumOptions values={METAL_TYPES} any="All metals" />
          </select>
          <select
            className="input"
            aria-label="Purity"
            value={search.purity}
            onChange={(e) => set({ purity: e.target.value as Purity | '' })}
          >
            <EnumOptions values={purityFor(search.metalType)} any="All purities" />
          </select>
          <select
            className="input"
            aria-label="Status"
            value={String(search.active)}
            onChange={(e) => set({ active: e.target.value === '' ? '' : e.target.value === 'true' })}
          >
            <option value="">On and off sale</option>
            <option value="true">On sale</option>
            <option value="false">Off sale</option>
          </select>
          <select
            className="input col-span-2 md:col-span-1"
            aria-label="Sort"
            value={`${search.sortBy}:${search.direction}`}
            onChange={(e) => {
              const [sortBy, direction] = e.target.value.split(':') as [ProductSearch['sortBy'], 'ASC' | 'DESC']
              set({ sortBy, direction })
            }}
          >
            <option value="name:ASC">Name, A to Z</option>
            <option value="name:DESC">Name, Z to A</option>
            <option value="sku:ASC">SKU</option>
            <option value="netWeight:DESC">Heaviest first</option>
            <option value="netWeight:ASC">Lightest first</option>
            <option value="createdAt:DESC">Newest first</option>
          </select>
        </div>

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
                      <td className="whitespace-nowrap">{label(p.purity)}</td>
                      <td className="num">{weight(p.grossWeight)}</td>
                      <td className="num">{weight(p.stoneWeight)}</td>
                      <td className="num font-medium">{weight(p.netWeight)}</td>
                      <td className="whitespace-nowrap">{makingChargeText(p.makingChargeType, p.makingChargeValue)}</td>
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
            {isAdmin ? 'Change the filters, or add a product to start selling it.' : 'Change the filters and try again.'}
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

function ProductCard({
  product: p,
  rate,
  isAdmin,
  onEdit,
  onToggle,
}: {
  product: Product
  rate?: MetalRate
  isAdmin: boolean
  onEdit: () => void
  onToggle: () => void
}) {
  const price = estimate(p, rate)
  const photo = photoForCategory(p.category)
  return (
    <li className="flex">
      {/* Off-sale pieces stay flat: no tilt, no sheen. */}
      <Tilt
        disabled={!p.active}
        className={`group/card flex w-full flex-col rounded-2xl border border-line bg-white shadow-card hover:shadow-float ${
          p.active ? '' : 'opacity-70'
        }`}
      >
        <div
          className={`tilt-3d relative flex items-center justify-center rounded-t-[15px] bg-gradient-to-br from-gold-wash via-paper to-maroon-wash h-52`}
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
                <div className="absolute inset-0 bg-gradient-to-t from-maroon-deep/45 via-transparent to-transparent" />
              </div>
              <span className="tilt-pop absolute right-3 bottom-3" style={{ '--pop': '40px' } as CSSProperties}>
                <JewelBadge category={p.category} size="sm" />
              </span>
            </>
          ) : (
            <>
              {/* Soft shadow under the jewel; it spreads and fades as the jewel lifts. */}
              <span
                className="tilt-shadow absolute inset-x-0 bottom-5 mx-auto h-3 w-20 rounded-[50%] bg-maroon-deep/30 blur-md"
                aria-hidden="true"
              />
              <span className="tilt-pop relative" style={{ '--pop': '44px' } as CSSProperties}>
                <JewelBadge category={p.category} size="lg" />
              </span>
            </>
          )}
          <span
            className="tilt-pop absolute top-3 left-3 rounded-full bg-white/85 px-2.5 py-0.5 text-xs font-medium text-maroon ring-1 ring-gold/25"
            style={{ '--pop': '18px' } as CSSProperties}
          >
            {label(p.purity)}
          </span>
          {!p.active && (
            <span className="absolute top-3 right-3 rounded-full bg-ink/75 px-2.5 py-0.5 text-xs text-white">Off sale</span>
          )}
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
              <p className="font-display text-2xl font-semibold text-maroon">
                {price !== null ? moneyWhole(price) : <span className="text-base italic text-ink-soft">rate not set</span>}
              </p>
            </div>
            {isAdmin && (
              <div className="flex gap-1">
                <button className="btn btn-ghost btn-sm" onClick={onEdit}>
                  Edit
                </button>
                <button className="btn btn-ghost btn-sm" onClick={onToggle}>
                  {p.active ? 'Off sale' : 'On sale'}
                </button>
              </div>
            )}
          </div>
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
