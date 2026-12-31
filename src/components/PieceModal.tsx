import { useQuery } from '@tanstack/react-query'
import { ChevronDown, Plus } from 'lucide-react'
import { useState } from 'react'
import toast from 'react-hot-toast'
import { Link } from 'react-router-dom'
import { inventoryApi } from '../api/catalog'
import { parseError } from '../api/errors'
import { useCart } from '../stores/cart'
import { useStudio } from '../stores/studio'
import type { Product } from '../types/api'
import { HUID_RE, purityText } from '../utils/bullion'
import { makingChargeText, moneyWhole, weight } from '../utils/format'
import { useCurrentRates } from '../utils/hooks'
import { photoFor } from '../utils/photos'
import { estimate } from '../utils/pricing'
import { JewelBadge } from './Jewel'
import { Facts, Field, Modal } from './ui'

/** Quick view of one piece: zoomable photo, weights, today's price and stock. */
export function PieceModal({ product, onClose }: { product: Product | null; onClose: () => void }) {
  return (
    <Modal open={!!product} title={product?.name ?? ''} onClose={onClose} wide>
      {product && <Piece key={product.id} product={product} onClose={onClose} />}
    </Modal>
  )
}

function Piece({ product: p, onClose }: { product: Product; onClose: () => void }) {
  const { byPurity } = useCurrentRates()
  const add = useCart((s) => s.add)
  const stock = useQuery({
    queryKey: ['inventory', p.id],
    queryFn: () => inventoryApi.get(p.id).catch((err) => (parseError(err).status === 404 ? null : Promise.reject(err))),
  })
  const [origin, setOrigin] = useState<string | null>(null)
  const photo = photoFor(p)
  const price = estimate(p, 1, byPurity)
  const left = stock.data?.availableQuantity

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <div>
        <div
          className="relative aspect-square cursor-zoom-in overflow-hidden rounded-2xl bg-ivory"
          onPointerMove={(e) => {
            const r = e.currentTarget.getBoundingClientRect()
            setOrigin(`${((e.clientX - r.left) / r.width) * 100}% ${((e.clientY - r.top) / r.height) * 100}%`)
          }}
          onPointerLeave={() => setOrigin(null)}
        >
          {photo ? (
            <img
              src={photo}
              alt={`${p.category}, representative photo`}
              className="h-full w-full object-cover transition-transform duration-300 ease-silk"
              style={{ transform: origin ? 'scale(1.9)' : 'none', transformOrigin: origin ?? 'center' }}
            />
          ) : (
            <span className="flex h-full items-center justify-center">
              <JewelBadge category={p.category} size="lg" />
            </span>
          )}
        </div>
        {photo && <p className="mt-2 text-xs text-ink-soft">A representative photo, not this exact piece.</p>}
      </div>
      <div>
        <p className="text-sm text-ink-soft">{p.sku}</p>
        <p className="mt-1 font-display text-4xl font-semibold text-brand">{moneyWhole(price)}</p>
        <p className="text-xs text-ink-soft">{price === null ? `Set the ${purityText(p.purity)} rate to see a price` : "At today's rate, before tax"}</p>
        <div className="-mx-5">
          <Facts
            items={[
              ['Purity', purityText(p.purity)],
              ['Net weight', weight(p.netWeight)],
              ['Gross weight', weight(p.grossWeight)],
              ['Stone weight', weight(p.stoneWeight)],
              ['Making', makingChargeText(p.makingChargeType, p.makingChargeValue)],
              ['In stock', stock.isLoading ? 'Checking…' : left === undefined ? 'Not set up' : String(left)],
            ]}
          />
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className="btn btn-primary"
            disabled={!p.active || !left}
            onClick={() => {
              add(p.id)
              toast.success(`${p.name} added to the sale`)
              onClose()
            }}
          >
            <Plus className="h-4 w-4" aria-hidden="true" /> Add to sale
          </button>
          <Link to={`/products?keyword=${encodeURIComponent(p.sku)}`} className="btn btn-secondary">
            Open in products
          </Link>
        </div>
        <TagDetails productId={p.id} />
      </div>
    </div>
  )
}

/** Hallmark, HUID and barcode, kept in this browser until the backend has fields for them. */
function TagDetails({ productId }: { productId: number }) {
  const saved = useStudio((s) => s.tags[productId])
  const tags = useStudio((s) => s.tags)
  const setTag = useStudio((s) => s.setTag)
  const [tag, setLocal] = useState(() => ({
    huid: saved?.huid ?? '',
    barcode: saved?.barcode ?? '',
    hallmarked: saved?.hallmarked ?? false,
    wastage: String(saved?.wastagePercent ?? 0),
    stone: String(saved?.stoneCharge ?? 0),
  }))
  const [errors, setErrors] = useState<Record<string, string>>({})
  const put = (patch: Partial<typeof tag>) => setLocal((t) => ({ ...t, ...patch }))
  const save = (e: React.FormEvent) => {
    e.preventDefault()
    const huid = tag.huid.trim().toUpperCase()
    const barcode = tag.barcode.trim()
    const bad: Record<string, string> = {}
    if (huid && !HUID_RE.test(huid)) bad.huid = 'A HUID has 6 letters or digits.'
    if (barcode && Object.entries(tags).some(([id, t]) => Number(id) !== productId && t.barcode === barcode)) bad.barcode = 'Another piece has this barcode.'
    if (!(Number(tag.wastage) >= 0 && Number(tag.wastage) <= 100)) bad.wastage = 'Enter 0 to 100.'
    if (!(Number(tag.stone) >= 0)) bad.stone = 'Enter 0 or more.'
    setErrors(bad)
    if (Object.keys(bad).length) return
    setTag(productId, { huid, barcode, hallmarked: tag.hallmarked, wastagePercent: Number(tag.wastage), stoneCharge: Number(tag.stone) })
    toast.success('Tag details saved')
  }
  return (
    <details className="group mt-6 border-t border-line pt-4">
      <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-medium">
        Hallmark and tag (demo)
        <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden="true" />
      </summary>
      <form noValidate onSubmit={save} className="mt-4 grid grid-cols-2 gap-3">
        <Field label="HUID" error={errors.huid}>
          {(id) => <input id={id} className="input uppercase" maxLength={6} value={tag.huid} onChange={(e) => put({ huid: e.target.value })} />}
        </Field>
        <Field label="Barcode" error={errors.barcode}>
          {(id) => <input id={id} className="input" value={tag.barcode} onChange={(e) => put({ barcode: e.target.value })} />}
        </Field>
        <Field label="Wastage (%)" error={errors.wastage}>
          {(id) => <input id={id} type="number" min="0" className="input" value={tag.wastage} onChange={(e) => put({ wastage: e.target.value })} />}
        </Field>
        <Field label="Stone charges (₹)" error={errors.stone}>
          {(id) => <input id={id} type="number" min="0" className="input" value={tag.stone} onChange={(e) => put({ stone: e.target.value })} />}
        </Field>
        <label className="col-span-2 flex items-center gap-2.5 text-sm">
          <input type="checkbox" className="h-4 w-4 accent-brand-solid" checked={tag.hallmarked} onChange={(e) => put({ hallmarked: e.target.checked })} />
          BIS hallmarked
        </label>
        <p className="col-span-2 text-xs text-ink-soft">Saved in this browser only. The point of sale can scan this barcode or HUID. Wastage and stone charges are for reference and do not change the price.</p>
        <button type="submit" className="btn btn-secondary col-span-2">
          Save tag details
        </button>
      </form>
    </details>
  )
}
