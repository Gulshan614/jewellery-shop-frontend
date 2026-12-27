import { zodResolver } from '@hookform/resolvers/zod'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'
import { productsApi } from '../api/catalog'
import { useAuth } from '../auth/AuthContext'
import { AdminOnly } from '../auth/guards'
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
import type { Product, ProductSearch } from '../types/api'
import {
  MAKING_CHARGE_TYPES,
  METAL_TYPES,
  PURITIES,
  PURITY_METAL,
  label,
  type MetalType,
  type Purity,
} from '../types/enums'
import { makingChargeText, weight } from '../utils/format'
import { applyServerErrors } from '../utils/forms'
import { useAction } from '../utils/hooks'

const purityFor = (metal: MetalType | '' | undefined) =>
  PURITIES.filter((p) => !metal || PURITY_METAL[p] === metal)

export function ProductsPage() {
  const { isAdmin } = useAuth()
  const [search, setSearch] = useState<ProductSearch>({
    keyword: '',
    category: '',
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
          <AdminOnly>
            <button className="btn btn-primary" onClick={() => setEditing('new')}>
              Add product
            </button>
          </AdminOnly>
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
                      <td className="font-medium">{p.name}</td>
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
