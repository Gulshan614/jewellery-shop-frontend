import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { motion, useReducedMotion } from 'framer-motion'
import { ChevronLeft, ChevronRight, Plus } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import toast from 'react-hot-toast'
import { reportsApi } from '../../api/admin'
import { useCart } from '../../stores/cart'
import type { Product, ProductSalesRow } from '../../types/api'
import { label } from '../../types/enums'
import { count, daysAgoIso, moneyWhole, todayIso, weight } from '../../utils/format'
import { useActiveProducts, useCurrentRates } from '../../utils/hooks'
import { useStockValue } from '../../utils/insights'
import { photoFor } from '../../utils/photos'
import { estimate } from '../../utils/pricing'
import { JewelBadge } from '../Jewel'
import { PieceModal } from '../PieceModal'
import { EmptyState, ErrorState } from '../ui'
import { Card, Segments } from './bits'

const PERIODS = [
  { id: 30, text: '30 days' },
  { id: 90, text: '90 days' },
  { id: 365, text: '1 year' },
] as const
const MEASURES = [
  { id: 'revenue', text: 'Revenue' },
  { id: 'quantitySold', text: 'Units' },
] as const
type Measure = (typeof MEASURES)[number]['id']

const SHOWN = 10
/** The most rows the backend gives. It ranks by revenue only, so ranking by units needs them all. */
const MOST = 100
const EASE = [0.22, 0.8, 0.24, 1] as const

/** Whole columns at every width, so no piece is cut off; phones show part of the next one instead. */
const COLUMN =
  'w-[62%] @lg:w-[calc((100%-2rem)/3)] @4xl:w-[calc((100%-3rem)/4)] @5xl:w-[calc((100%-4rem)/5)] @7xl:w-[calc((100%-5rem)/6)] @min-[96rem]:w-[calc((100%-6rem)/7)]'

/** What sells, in order, with today's price, what is left, and one tap to start a sale. */
export function BestSellers({ className }: { className?: string }) {
  const [days, setDays] = useState<(typeof PERIODS)[number]['id']>(90)
  const [by, setBy] = useState<Measure>('revenue')
  const [view, setView] = useState<Product | null>(null)
  const from = daysAgoIso(days - 1)
  const to = todayIso()
  const sales = useQuery({
    queryKey: ['reports', 'product-sales', from, to, MOST],
    queryFn: () => reportsApi.productSales(from, to, MOST),
    staleTime: 60_000,
    placeholderData: keepPreviousData,
  })
  const products = useActiveProducts()
  const { byPurity } = useCurrentRates()
  const { stockById } = useStockValue()
  const all = sales.data?.products
  const rows = useMemo(() => [...(all ?? [])].sort((a, b) => b[by] - a[by] || a.rank - b.rank).slice(0, SHOWN), [all, by])

  return (
    <Card
      className={className}
      title="Best sellers"
      note={by === 'quantitySold' && all?.length === MOST ? `Counted among the ${MOST} top earners. Photos are representative.` : 'Photos are representative, not the exact pieces.'}
      action={
        <div className="flex flex-wrap gap-2">
          <Segments label="Rank by" options={MEASURES} value={by} onPick={setBy} />
          <Segments label="Period" options={PERIODS} value={days} onPick={setDays} />
        </div>
      }
    >
      {sales.isLoading || products.isLoading ? (
        <Rail count={0}>
          {Array.from({ length: 7 }, (_, i) => (
            <li key={i} className={`shrink-0 ${COLUMN}`}>
              <span className="skeleton block aspect-[4/5] rounded-2xl!" />
              <span className="skeleton mt-4 block h-4 w-4/5" />
              <span className="skeleton mt-2 block h-3 w-1/2" />
            </li>
          ))}
        </Rail>
      ) : sales.error ? (
        <ErrorState error={sales.error} onRetry={sales.refetch} />
      ) : !rows.length ? (
        <EmptyState title="No sales in this period">Pieces appear here once orders are placed.</EmptyState>
      ) : (
        <Rail key={`${by}-${sales.data?.from}`} count={rows.length} faded={sales.isPlaceholderData}>
          {rows.map((row, i) => {
            const product = products.byId.get(row.productId)
            return (
              <Piece
                key={row.productId}
                row={row}
                place={i + 1}
                by={by}
                share={row[by] / (rows[0][by] || 1)}
                product={product}
                price={product ? estimate(product, 1, byPurity) : null}
                left={stockById.get(row.productId)}
                onView={setView}
              />
            )
          })}
        </Rail>
      )}
      <PieceModal product={view} onClose={() => setView(null)} />
    </Card>
  )
}

interface PieceProps {
  row: ProductSalesRow
  place: number
  by: Measure
  /** Compared with the top seller, 0 to 1. */
  share: number
  /** Missing when the piece is no longer on sale. */
  product: Product | undefined
  price: number | null
  /** Missing when stock was never set up. */
  left: number | undefined
  onView: (p: Product) => void
}

function Piece({ row, place, by, share, product, price, left, onView }: PieceProps) {
  const inSale = useCart((s) => s.lines[row.productId] ?? 0)
  const add = useCart((s) => s.add)
  const photo = photoFor({ ...row, metalType: product?.metalType })
  const chip = !product ? 'Off sale' : left === 0 ? 'Out of stock' : left !== undefined && left <= 2 ? `Only ${left} left` : null
  const sold = `${count(row.quantitySold)} sold`
  const name = <span className="line-clamp-2 text-balance">{row.name}</span>
  const tag = 'absolute inset-x-2 bottom-2 z-10 flex h-9 items-center justify-between rounded-full bg-surface/94 pl-3.5 text-[0.82rem] font-semibold text-ink tabular-nums shadow-card'

  return (
    <motion.li variants={{ hidden: { opacity: 0, y: 12 }, show: { opacity: 1, y: 0, transition: { duration: 0.4, ease: EASE } } }} className={`group relative flex shrink-0 snap-start flex-col ${COLUMN}`}>
      <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-ivory">
        {photo ? (
          <img src={photo} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-700 ease-silk group-hover:scale-105" />
        ) : (
          <span className="flex h-full items-center justify-center pb-6">
            <JewelBadge category={row.category} size="lg" />
          </span>
        )}
        <span
          aria-hidden="true"
          className={`absolute top-2 left-2 flex h-8 w-8 items-center justify-center rounded-full font-display text-[0.95rem] font-semibold lining-nums shadow-card ${place <= 3 ? 'bg-gold-sheen text-[var(--on-gold)] ring-1 ring-white/50' : 'bg-surface/94 text-ink ring-1 ring-line'}`}
        >
          {place}
        </span>
        {chip && <span className={`absolute top-2.5 right-2 rounded-full bg-surface/94 px-2.5 py-1 text-[0.7rem] font-semibold shadow-card ${left === 0 ? 'text-ruby' : product ? 'text-amber' : 'text-ink-soft'}`}>{chip}</span>}
        {product && left && price !== null ? (
          <button
            type="button"
            disabled={inSale >= left}
            onClick={() => {
              add(row.productId)
              toast.success(`${row.name} added to the sale`)
            }}
            aria-label={inSale >= left ? `All ${left} of ${row.name} are in the sale` : `Add ${row.name} to the sale, ${moneyWhole(price)}`}
            title={inSale >= left ? 'Every piece in stock is in the sale' : 'Add to the sale'}
            className={`${tag} group/add pr-1 transition-colors duration-200 hover:bg-surface disabled:cursor-default`}
          >
            {moneyWhole(price)}
            <span className={`flex h-7 min-w-7 items-center justify-center rounded-full px-1.5 text-xs transition-transform duration-200 group-enabled/add:group-hover/add:scale-110 ${inSale ? 'bg-gold-sheen text-[var(--on-gold)]' : 'bg-brand-solid text-white'}`}>
              {inSale || <Plus className="h-4 w-4" aria-hidden="true" />}
            </span>
          </button>
        ) : (
          product && <span className={`${tag} pr-3.5`}>{price === null ? 'No rate set' : moneyWhole(price)}</span>
        )}
      </div>
      <h3 className="mt-3 font-display text-[1.06rem] leading-snug font-semibold text-ink">
        {product ? (
          // The whole card opens the quick view; the price tag sits above it.
          <button type="button" onClick={() => onView(product)} className="block w-full text-left outline-none after:absolute after:inset-0 after:rounded-2xl focus-visible:after:outline-2 focus-visible:after:outline-offset-2 focus-visible:after:outline-gold">
            {name}
          </button>
        ) : (
          name
        )}
      </h3>
      <p className="mt-0.5 text-xs text-ink-soft">{product ? `${label(product.purity)}, ${weight(product.netWeight)}` : row.sku}</p>
      <div className="mt-auto pt-3">
        <div className="h-[3px] overflow-hidden rounded-full bg-line/70">
          <motion.div className="h-full origin-left rounded-full bg-gold-sheen" initial={{ scaleX: 0 }} animate={{ scaleX: Math.max(0.03, share) }} transition={{ duration: 0.7, delay: 0.04 * place, ease: EASE }} />
        </div>
        <p className="mt-2 flex items-baseline justify-between gap-2 text-sm tabular-nums">
          <span className="font-semibold">{by === 'revenue' ? moneyWhole(row.revenue) : sold}</span>
          <span className="text-xs text-ink-soft">{by === 'revenue' ? `from ${sold}` : moneyWhole(row.revenue)}</span>
        </p>
      </div>
    </motion.li>
  )
}

const FADE = '[mask-image:linear-gradient(90deg,transparent,#000_1.25rem,#000_calc(100%-1.25rem),transparent)] sm:[mask-image:linear-gradient(90deg,transparent,#000_1.5rem,#000_calc(100%-1.5rem),transparent)]'

/** A ranked row that scrolls sideways, with a line showing how far along it is. */
function Rail({ count: items, faded, children }: { count: number; faded?: boolean; children: ReactNode }) {
  const list = useRef<HTMLOListElement>(null)
  const line = useRef<HTMLDivElement>(null)
  const calm = useReducedMotion()
  const [at, setAt] = useState({ start: true, end: false })

  useEffect(() => {
    const el = list.current
    if (!el) return
    const read = () => {
      const { scrollLeft, clientWidth, scrollWidth } = el
      line.current?.style.setProperty('width', `${(clientWidth / scrollWidth) * 100}%`)
      line.current?.style.setProperty('left', `${(scrollLeft / scrollWidth) * 100}%`)
      const next = { start: scrollLeft < 2, end: scrollLeft > scrollWidth - clientWidth - 2 }
      setAt((now) => (now.start === next.start && now.end === next.end ? now : next))
    }
    read()
    el.addEventListener('scroll', read, { passive: true })
    const resized = new ResizeObserver(read)
    resized.observe(el)
    return () => {
      el.removeEventListener('scroll', read)
      resized.disconnect()
    }
  }, [items])

  const slide = (dir: number) => list.current?.scrollBy({ left: dir * list.current.clientWidth * 0.95, behavior: calm ? 'auto' : 'smooth' })
  const arrow = 'btn btn-secondary px-2.5 disabled:opacity-40'

  return (
    <div className={`@container transition-opacity duration-300 ${faded ? 'opacity-50' : ''}`}>
      <motion.ol
        ref={list}
        initial="hidden"
        animate="show"
        variants={{ hidden: {}, show: { transition: { staggerChildren: 0.04 } } }}
        className={`scrollbar-none flex snap-x snap-mandatory scroll-px-5 gap-4 overflow-x-auto px-5 pt-1 pb-5 sm:scroll-px-6 sm:px-6 ${FADE}`}
      >
        {children}
      </motion.ol>
      <div className={`flex items-center gap-5 px-5 pb-5 sm:px-6 ${at.start && at.end ? 'hidden' : ''}`}>
        <div className="relative h-px flex-1 bg-line" aria-hidden="true">
          <div ref={line} className="absolute -top-px h-[3px] rounded-full bg-gold-bright" />
        </div>
        <div className="hidden gap-2 sm:flex">
          <button type="button" className={arrow} disabled={at.start} onClick={() => slide(-1)} aria-label="Scroll back">
            <ChevronLeft className="h-4 w-4" />
          </button>
          <button type="button" className={arrow} disabled={at.end} onClick={() => slide(1)} aria-label="Scroll forward">
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
