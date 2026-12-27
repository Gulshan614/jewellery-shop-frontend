import { Keyboard, Plus, Printer, ReceiptText, RotateCcw, Trash2 } from 'lucide-react'
import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import { JewelBadge } from '../components/Jewel'
import { StaleRateBanner } from '../components/StaleRateBanner'
import { PageHeader, Section } from '../components/ui'
import type { Product } from '../types/api'
import type { MakingChargeType } from '../types/enums'
import {
  ESTIMATE_PURITIES,
  HUID_RE,
  estimateLine,
  estimatePurityText,
  estimateTotals,
  isStaleRate,
  liveRate,
  n,
  round2,
  type EstimateLine,
  type EstimatePurity,
  type EstimateTotals,
  type RateMap,
} from '../utils/bullion'
import { money, weight } from '../utils/format'
import { useActiveProducts, useCurrentRates } from '../utils/hooks'
import { photoForCategory } from '../utils/photos'

interface Line {
  key: number
  tag: string
  huid: string
  name: string
  productId: number | null
  category: string | null
  purity: EstimatePurity
  /** Blank = use the live rate for the purity. */
  rate: string
  gross: string
  stone: string
  makingType: MakingChargeType
  makingValue: string
}

let nextKey = 1
const blank = (): Line => ({
  key: nextKey++,
  tag: '',
  huid: '',
  name: '',
  productId: null,
  category: null,
  purity: 'K22',
  rate: '',
  gross: '',
  stone: '',
  makingType: 'PERCENTAGE',
  makingValue: '',
})

const MAKING_SHORT: Record<MakingChargeType, string> = { PERCENTAGE: '% of metal', PER_GRAM: '₹ per gram', FIXED: 'Flat ₹' }

/** Keep only digits and one decimal point, so number fields stay text inputs (no wheel/spinner surprises). */
const decimal = (v: string) => {
  const clean = v.replace(/[^0-9.]/g, '')
  const i = clean.indexOf('.')
  return i === -1 ? clean : clean.slice(0, i + 1) + clean.slice(i + 1).replaceAll('.', '')
}
const grams3 = (v: string) => (v === '' ? '' : n(v).toFixed(3))

function estimateNo(d: Date) {
  const p = (x: number) => String(x).padStart(2, '0')
  return `EST-${p(d.getDate())}${p(d.getMonth() + 1)}${String(d.getFullYear()).slice(2)}-${p(d.getHours())}${p(d.getMinutes())}`
}

/**
 * Counter estimator (kachcha estimate). Prices pieces live as you type, using
 * net = gross − stone, metal = net × rate, making by %, ₹/g or flat, and GST split on metal and
 * making. Nothing is saved.
 *
 * Keyboard: Tab or Enter moves to the next field, Shift+Enter goes back, Enter on the last field
 * adds a piece, Enter in Tag looks a product up by SKU (works with barcode scanners), Alt+N adds a
 * piece.
 */
export function BillCalculatorPage() {
  const products = useActiveProducts()
  const rates = useCurrentRates()
  const [lines, setLines] = useState<Line[]>(() => [blank()])
  const [discountMode, setDiscountMode] = useState<'FLAT' | 'PERCENTAGE'>('FLAT')
  const [discount, setDiscount] = useState('')
  const [gstGoods, setGstGoods] = useState('3')
  const [gstMaking, setGstMaking] = useState('3')
  const [customer, setCustomer] = useState({ name: '', phone: '' })
  const [tagMiss, setTagMiss] = useState<number | null>(null)
  const gridRef = useRef<HTMLDivElement>(null)
  const focusLine = useRef<number | null>(null)

  const bySku = useMemo(() => {
    const m = new Map<string, Product>()
    for (const p of products.data ?? []) m.set(p.sku.toUpperCase(), p)
    return m
  }, [products.data])
  const byOption = useMemo(() => {
    const m = new Map<string, Product>()
    for (const p of products.data ?? []) m.set(`${p.name} · ${p.sku}`, p)
    return m
  }, [products.data])

  // After adding a piece from the keyboard, put the cursor in its first field.
  useEffect(() => {
    if (focusLine.current == null) return
    gridRef.current?.querySelector<HTMLElement>(`[data-line="${focusLine.current}"] [data-nav]`)?.focus()
    focusLine.current = null
  }, [lines])

  const update = (key: number, patch: Partial<Line>) => setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)))
  const addLine = () => {
    const l = blank()
    focusLine.current = l.key
    setLines((ls) => [...ls, l])
  }

  const fromProduct = (key: number, p: Product) => {
    setTagMiss(null)
    update(key, {
      productId: p.id,
      tag: p.sku,
      name: `${p.name} · ${p.sku}`,
      category: p.category,
      purity: p.purity,
      rate: '',
      gross: p.grossWeight.toFixed(3),
      stone: p.stoneWeight ? p.stoneWeight.toFixed(3) : '',
      makingType: p.makingChargeType,
      makingValue: String(p.makingChargeValue),
    })
  }

  const lookupTag = (line: Line) => {
    const p = bySku.get(line.tag.trim().toUpperCase())
    if (p) fromProduct(line.key, p)
    else setTagMiss(line.key)
  }

  const onGridKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.altKey && (e.key === 'n' || e.key === 'N')) {
      e.preventDefault()
      addLine()
      return
    }
    const el = e.target as HTMLElement
    if (e.key !== 'Enter' || !el.hasAttribute('data-nav')) return
    e.preventDefault()
    if (el.dataset.nav === 'tag' && !e.shiftKey) {
      const line = lines.find((l) => String(l.key) === el.closest<HTMLElement>('[data-line]')?.dataset.line)
      if (line?.tag.trim()) lookupTag(line)
    }
    const fields = Array.from(gridRef.current?.querySelectorAll<HTMLElement>('[data-nav]') ?? [])
    const i = fields.indexOf(el)
    const next = fields[i + (e.shiftKey ? -1 : 1)]
    if (next) next.focus()
    else if (!e.shiftKey) addLine()
  }

  // ---------- Live calculation ----------
  const computed = lines.map((l) => {
    const live = liveRate(rates.byPurity, l.purity)
    const ratePerGram = l.rate !== '' ? n(l.rate) : (live?.perGram ?? 0)
    const result = estimateLine({
      grossWeight: n(l.gross),
      stoneWeight: n(l.stone),
      ratePerGram,
      makingType: l.makingType,
      makingValue: n(l.makingValue),
    })
    return {
      line: l,
      live,
      ratePerGram,
      staleRate: l.rate === '' && !!live && isStaleRate(live.source),
      result: { ...result, grossWeight: n(l.gross) },
    }
  })
  const priced = computed.filter((c) => c.result.total > 0)
  const weighed = computed.filter((c) => c.result.netWeight > 0).length
  const subtotalForDiscount = round2(computed.reduce((a, c) => a + c.result.total, 0))
  const discountAmount = discountMode === 'PERCENTAGE' ? round2((subtotalForDiscount * n(discount)) / 100) : n(discount)
  const totals = estimateTotals(
    computed.map((c) => c.result),
    { discount: discountAmount, gstGoodsPercent: n(gstGoods), gstMakingPercent: n(gstMaking) },
  )
  const anyStale = computed.some((c) => c.staleRate)
  const missingRate = computed.some((c) => !c.live && c.line.rate === '' && n(c.line.gross) > 0)

  const reset = () => {
    setLines([blank()])
    setDiscount('')
    setCustomer({ name: '', phone: '' })
    setTagMiss(null)
  }

  const printSlip = (mode: 'thermal' | 'a4') => {
    const html = document.documentElement
    html.dataset.print = mode
    const style = document.createElement('style')
    style.textContent = mode === 'thermal' ? '@page { size: 80mm auto; margin: 3mm; }' : '@page { size: A4; margin: 14mm; }'
    document.head.appendChild(style)
    const done = () => {
      delete html.dataset.print
      style.remove()
      window.removeEventListener('afterprint', done)
    }
    window.addEventListener('afterprint', done)
    window.print()
  }

  const slip = { computed, totals, customer, gstGoods: n(gstGoods), gstMaking: n(gstMaking), anyStale }

  return (
    <>
      <div className="print:hidden">
        <PageHeader
          title="Quick estimate"
          description="Price pieces for a customer as you type — weights to the milligram, today's rate, making charge, discount and GST. Nothing is saved."
          actions={
            <button type="button" className="btn btn-secondary btn-sm" onClick={reset}>
              <RotateCcw className="h-3.5 w-3.5" /> New estimate
            </button>
          }
        />
        <StaleRateBanner className="mb-6" />

        <div className="space-y-6 pb-4">
          <Section
            title="Pieces"
            actions={
              <>
                <span className="hidden items-center gap-1.5 text-xs text-ink-soft md:inline-flex">
                  <Keyboard className="h-3.5 w-3.5" aria-hidden="true" />
                  <Kbd>Enter</Kbd> next field · <Kbd>Alt</Kbd>+<Kbd>N</Kbd> new piece · scan or type a tag and press <Kbd>Enter</Kbd>
                </span>
                <button type="button" className="btn btn-secondary btn-sm" onClick={addLine}>
                  <Plus className="h-3.5 w-3.5" /> Add piece
                </button>
              </>
            }
          >
            <datalist id="estimate-products">
              {(products.data ?? []).map((p) => (
                <option key={p.id} value={`${p.name} · ${p.sku}`} />
              ))}
            </datalist>
            <div ref={gridRef} onKeyDown={onGridKey} className="divide-y divide-line">
              {computed.map((c, idx) => (
                <PieceRow
                  key={c.line.key}
                  index={idx}
                  c={c}
                  rates={rates.byPurity}
                  tagMiss={tagMiss === c.line.key}
                  canRemove={lines.length > 1}
                  onChange={(patch) => update(c.line.key, patch)}
                  onPickName={(v) => {
                    const p = byOption.get(v)
                    if (p) fromProduct(c.line.key, p)
                    else update(c.line.key, { name: v, productId: null, category: null })
                  }}
                  onRemove={() => setLines((ls) => ls.filter((x) => x.key !== c.line.key))}
                />
              ))}
            </div>
          </Section>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Section title="Discount, GST & customer">
              <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs text-ink-soft" htmlFor="d-mode">
                    Discount
                  </label>
                  <select id="d-mode" className="input py-2" value={discountMode} onChange={(e) => setDiscountMode(e.target.value as 'FLAT' | 'PERCENTAGE')}>
                    <option value="FLAT">Flat ₹</option>
                    <option value="PERCENTAGE">% of total</option>
                  </select>
                </div>
                <NumField id="d-val" label={discountMode === 'FLAT' ? 'Amount (₹)' : 'Percent'} value={discount} onChange={setDiscount} placeholder="0" />
                <div>
                  <label className="mb-1 block text-xs text-ink-soft" htmlFor="gst-g">
                    GST on metal
                  </label>
                  <select id="gst-g" className="input py-2" value={gstGoods} onChange={(e) => setGstGoods(e.target.value)}>
                    <option value="3">3%</option>
                    <option value="0">None</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs text-ink-soft" htmlFor="gst-m">
                    GST on making
                  </label>
                  <select id="gst-m" className="input py-2" value={gstMaking} onChange={(e) => setGstMaking(e.target.value)}>
                    <option value="3">3% (sale)</option>
                    <option value="5">5% (job work)</option>
                    <option value="0">None</option>
                  </select>
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block text-xs text-ink-soft" htmlFor="c-name">
                    Customer (for the slip)
                  </label>
                  <input id="c-name" className="input py-2" value={customer.name} onChange={(e) => setCustomer({ ...customer, name: e.target.value })} />
                </div>
                <div className="col-span-2">
                  <label className="mb-1 block text-xs text-ink-soft" htmlFor="c-phone">
                    Phone
                  </label>
                  <input
                    id="c-phone"
                    className="input py-2"
                    inputMode="tel"
                    value={customer.phone}
                    onChange={(e) => setCustomer({ ...customer, phone: e.target.value })}
                  />
                </div>
              </div>
            </Section>

            <Section title="Bill summary">
              <div className="grid grid-cols-1 gap-y-1.5 p-5 text-sm">
                <dl className="space-y-1.5">
                  <Row k={`Gross / net weight (${weighed} ${weighed === 1 ? 'piece' : 'pieces'})`} v={`${weight(totals.grossWeight)} / ${weight(totals.netWeight)}`} />
                  <Row k="Metal value" v={money(totals.metalValue)} />
                  <Row k="Making charges" v={money(totals.making)} />
                  <Row k="Discount" v={totals.discount ? `− ${money(totals.discount)}` : money(0)} />
                  <Row k="Taxable value" v={money(totals.taxable)} strong />
                </dl>
                <dl className="space-y-1.5">
                  <Row k={`CGST ${n(gstGoods) / 2}% + SGST ${n(gstGoods) / 2}% on metal`} v={money(totals.gstGoods)} />
                  <Row k={`CGST ${n(gstMaking) / 2}% + SGST ${n(gstMaking) / 2}% on making`} v={money(totals.gstMaking)} />
                  <Row k="Bill total (with GST)" v={money(totals.invoiceTotal)} strong />
                </dl>
              </div>
            </Section>
          </div>
        </div>

        {/* Always-visible payable bar: the number the customer asks for, and the print buttons. */}
        <div className="sticky bottom-0 z-10 -mx-4 border-t border-gold/30 bg-white/95 px-4 py-3 shadow-[0_-10px_24px_-18px_rgba(90,23,25,0.45)] backdrop-blur sm:-mx-8 sm:px-8 lg:-mx-10 lg:px-10">
          <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-x-6 gap-y-2">
            <div className="min-w-0">
              <p className="text-xs text-ink-soft">Amount payable</p>
              <p className="num text-left font-display text-3xl font-semibold leading-none text-maroon">{money(totals.invoiceTotal)}</p>
            </div>
            <p className="hidden text-sm text-ink-soft sm:block">
              Net <span className="num text-ink">{weight(totals.netWeight)}</span> · GST <span className="num text-ink">{money(totals.gst)}</span>
            </p>
            {(anyStale || missingRate) && (
              <p className="text-xs text-amber">{missingRate ? 'A piece has no rate — enter one.' : 'Using a rate not updated today.'}</p>
            )}
            <div className="ml-auto flex gap-2">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => printSlip('thermal')} disabled={priced.length === 0}>
                <ReceiptText className="h-3.5 w-3.5" /> Slip (80 mm)
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={() => printSlip('a4')} disabled={priced.length === 0}>
                <Printer className="h-3.5 w-3.5" /> Estimate (A4)
              </button>
            </div>
          </div>
        </div>
      </div>

      <EstimateSlip {...slip} />
    </>
  )
}

// ---------- One piece ----------

type Computed = {
  line: Line
  live: ReturnType<typeof liveRate>
  ratePerGram: number
  staleRate: boolean
  result: EstimateLine & { grossWeight: number }
}

function PieceRow({
  index,
  c,
  rates,
  tagMiss,
  canRemove,
  onChange,
  onPickName,
  onRemove,
}: {
  index: number
  c: Computed
  rates: RateMap
  tagMiss: boolean
  canRemove: boolean
  onChange: (patch: Partial<Line>) => void
  onPickName: (v: string) => void
  onRemove: () => void
}) {
  const { line: l, result: r } = c
  const id = (f: string) => `${f}-${l.key}`
  const photo = photoForCategory(l.category)
  const huidBad = l.huid !== '' && !HUID_RE.test(l.huid)
  const stoneBad = !!r.problem

  return (
    <div data-line={l.key} className="grid grid-cols-2 gap-x-3 gap-y-2.5 p-4 sm:grid-cols-4 lg:grid-cols-[2.5rem_repeat(6,minmax(0,1fr))] lg:gap-x-2.5">
      {/* Thumbnail and piece number */}
      <div className="col-span-2 flex items-center gap-2 sm:col-span-4 lg:col-span-1 lg:row-span-2 lg:flex-col lg:items-center lg:justify-start lg:pt-5">
        {photo ? (
          <img src={photo} alt="" className="h-10 w-10 rounded-lg object-cover ring-1 ring-gold/30" />
        ) : (
          <JewelBadge category={l.category} size="sm" />
        )}
        <span className="text-xs text-ink-soft">#{index + 1}</span>
      </div>

      <Cell label="Tag / barcode" htmlFor={id('tag')} error={tagMiss ? 'No product with this tag' : undefined}>
        <input
          id={id('tag')}
          data-nav="tag"
          className="input px-2.5 py-1.5 uppercase"
          value={l.tag}
          autoComplete="off"
          aria-invalid={tagMiss || undefined}
          placeholder="SKU"
          onChange={(e) => onChange({ tag: e.target.value })}
        />
      </Cell>
      <Cell label="HUID" htmlFor={id('huid')} error={huidBad ? '6 letters/digits' : undefined}>
        <input
          id={id('huid')}
          data-nav
          className="input px-2.5 py-1.5 font-mono uppercase tracking-wider"
          value={l.huid}
          maxLength={6}
          autoComplete="off"
          placeholder="AB12CD"
          aria-invalid={huidBad || undefined}
          onChange={(e) => onChange({ huid: e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '') })}
        />
      </Cell>
      <Cell label="Item" htmlFor={id('name')} className="col-span-2">
        <input
          id={id('name')}
          data-nav
          className="input px-2.5 py-1.5"
          list="estimate-products"
          value={l.name}
          autoComplete="off"
          placeholder="Search a product or type a name"
          onChange={(e) => onPickName(e.target.value)}
        />
      </Cell>
      <Cell label="Purity" htmlFor={id('pur')}>
        <select
          id={id('pur')}
          data-nav
          className="input px-2 py-1.5"
          value={l.purity}
          onChange={(e) => onChange({ purity: e.target.value as EstimatePurity, rate: '' })}
        >
          {ESTIMATE_PURITIES.map((p) => (
            <option key={p} value={p} disabled={!liveRate(rates, p) && p !== l.purity}>
              {estimatePurityText(p)}
            </option>
          ))}
        </select>
      </Cell>
      <Cell label="Gross wt (g)" htmlFor={id('gross')}>
        <input
          id={id('gross')}
          data-nav
          inputMode="decimal"
          className="input num px-2.5 py-1.5"
          placeholder="0.000"
          value={l.gross}
          onChange={(e) => onChange({ gross: decimal(e.target.value) })}
          onBlur={() => onChange({ gross: grams3(l.gross) })}
        />
      </Cell>

      <Cell label="Stone wt (g)" htmlFor={id('stone')} error={stoneBad ? 'Must be below gross' : undefined}>
        <input
          id={id('stone')}
          data-nav
          inputMode="decimal"
          className="input num px-2.5 py-1.5"
          placeholder="0.000"
          value={l.stone}
          aria-invalid={stoneBad || undefined}
          onChange={(e) => onChange({ stone: decimal(e.target.value) })}
          onBlur={() => onChange({ stone: grams3(l.stone) })}
        />
      </Cell>
      <Cell
        label={c.live?.derived ? 'Rate / g (from 24K)' : 'Rate / g (₹)'}
        htmlFor={id('rate')}
        warn={c.staleRate ? 'Not today’s rate' : undefined}
      >
        <input
          id={id('rate')}
          data-nav
          inputMode="decimal"
          className={`input num px-2.5 py-1.5 ${c.staleRate ? 'border-amber/60 bg-amber-wash/60' : ''}`}
          placeholder={c.live ? String(c.live.perGram) : 'Enter rate'}
          title={l.rate === '' ? 'Live rate — type to override' : 'Overridden — clear to use the live rate'}
          value={l.rate}
          onChange={(e) => onChange({ rate: decimal(e.target.value) })}
        />
      </Cell>
      <Cell label="Making" htmlFor={id('mt')}>
        <select
          id={id('mt')}
          data-nav
          className="input px-2 py-1.5"
          value={l.makingType}
          onChange={(e) => onChange({ makingType: e.target.value as MakingChargeType })}
        >
          {(Object.keys(MAKING_SHORT) as MakingChargeType[]).map((m) => (
            <option key={m} value={m}>
              {MAKING_SHORT[m]}
            </option>
          ))}
        </select>
      </Cell>
      <Cell label={l.makingType === 'PERCENTAGE' ? 'Making %' : 'Making ₹'} htmlFor={id('mv')}>
        <input
          id={id('mv')}
          data-nav
          inputMode="decimal"
          className="input num px-2.5 py-1.5"
          placeholder="0"
          value={l.makingValue}
          onChange={(e) => onChange({ makingValue: decimal(e.target.value) })}
        />
      </Cell>

      {/* Breakdown */}
      <div className="col-span-2 flex flex-wrap items-baseline gap-x-4 gap-y-1 border-t border-dashed border-line pt-2 text-xs text-ink-soft sm:col-span-4 lg:col-span-6 lg:col-start-2">
        <span>
          Net <span className="num font-medium text-ink">{weight(r.netWeight)}</span>
        </span>
        <span>
          Metal <span className="num text-ink">{money(r.metalValue)}</span>
        </span>
        <span>
          Making <span className="num text-ink">{money(r.making)}</span>
        </span>
        {r.problem && <span className="text-ruby">{r.problem} — left out of the total.</span>}
        <span className="ml-auto flex items-center gap-3">
          <span className="num font-display text-xl font-semibold text-ink">{money(r.total)}</span>
          <button type="button" className="btn btn-ghost btn-sm" disabled={!canRemove} onClick={onRemove} aria-label={`Remove piece ${index + 1}`}>
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </span>
      </div>
    </div>
  )
}

function Cell({
  label,
  htmlFor,
  error,
  warn,
  className = '',
  children,
}: {
  label: string
  htmlFor: string
  error?: string
  warn?: string
  className?: string
  children: ReactNode
}) {
  return (
    <div className={`min-w-0 ${className}`}>
      <label htmlFor={htmlFor} className="mb-1 block truncate text-xs text-ink-soft">
        {label}
      </label>
      {children}
      {error && <p className="mt-0.5 truncate text-[0.7rem] text-ruby">{error}</p>}
      {!error && warn && <p className="mt-0.5 truncate text-[0.7rem] text-amber">{warn}</p>}
    </div>
  )
}

function NumField({
  id,
  label,
  hint,
  value,
  onChange,
  onBlur,
  placeholder,
  invalid,
}: {
  id: string
  label: string
  hint?: string
  value: string
  onChange: (v: string) => void
  onBlur?: () => void
  placeholder?: string
  invalid?: boolean
}) {
  return (
    <div className="min-w-0">
      <label className="mb-1 block truncate text-xs text-ink-soft" htmlFor={id}>
        {label}
      </label>
      <input
        id={id}
        inputMode="decimal"
        className="input num py-2"
        value={value}
        placeholder={placeholder}
        aria-invalid={invalid || undefined}
        onChange={(e) => onChange(decimal(e.target.value))}
        onBlur={onBlur}
      />
      {hint && <p className="mt-0.5 truncate text-[0.7rem] text-ink-soft">{hint}</p>}
    </div>
  )
}

function Row({ k, v, strong = false }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-4 ${strong ? 'border-t border-line pt-1.5 font-medium text-ink' : ''}`}>
      <dt className={strong ? '' : 'text-ink-soft'}>{k}</dt>
      <dd className="num whitespace-nowrap">{v}</dd>
    </div>
  )
}

function Kbd({ children }: { children: ReactNode }) {
  return <kbd className="rounded border border-line bg-paper px-1 font-sans text-[0.7rem] text-ink">{children}</kbd>
}

// ---------- Printed estimate ----------

function EstimateSlip({
  computed,
  totals,
  customer,
  gstGoods,
  gstMaking,
  anyStale,
}: {
  computed: Computed[]
  totals: EstimateTotals
  customer: { name: string; phone: string }
  gstGoods: number
  gstMaking: number
  anyStale: boolean
}) {
  const now = new Date()
  const rows = computed.filter((c) => c.result.total > 0)
  const itemName = (c: Computed) => c.line.name || 'Piece'
  const purity = estimatePurityText
  const summary: [string, string][] = [
    ['Metal value', money(totals.metalValue)],
    ['Making', money(totals.making)],
    ...(totals.discount ? ([['Discount', `− ${money(totals.discount)}`]] as [string, string][]) : []),
    ['Taxable value', money(totals.taxable)],
    [`GST ${gstGoods}% (metal)`, money(totals.gstGoods)],
    [`GST ${gstMaking}% (making)`, money(totals.gstMaking)],
  ]
  const payable = 'Amount payable'
  const head = (
    <>
      <p className="font-brand text-lg font-semibold tracking-[0.12em]">Jewellery Shop</p>
      <p className="text-[0.8em]">Estimate · not a tax invoice</p>
      <p className="text-[0.8em]">
        {estimateNo(now)} · {now.toLocaleString('en-IN', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}
      </p>
      {(customer.name || customer.phone) && (
        <p className="text-[0.8em]">
          {customer.name}
          {customer.name && customer.phone ? ' · ' : ''}
          {customer.phone}
        </p>
      )}
    </>
  )

  return (
    <>
      {/* 80 mm thermal slip */}
      <div className="slip-thermal text-[11px] leading-snug text-black">
        <div className="text-center">{head}</div>
        <div className="my-1.5 border-t border-dashed border-black" />
        {rows.map((c, i) => (
          <div key={c.line.key} className="mb-1.5">
            <p className="font-semibold">
              {i + 1}. {itemName(c)} {c.line.huid && `· HUID ${c.line.huid}`}
            </p>
            <p>
              {purity(c.line.purity)} · G {weight(c.result.grossWeight)} · S {weight(n(c.line.stone))} · N {weight(c.result.netWeight)}
            </p>
            <p className="flex justify-between">
              <span>
                @ ₹{c.ratePerGram.toLocaleString('en-IN')}/g + mk {money(c.result.making)}
              </span>
              <span className="tabular-nums">{money(c.result.total)}</span>
            </p>
          </div>
        ))}
        <div className="my-1.5 border-t border-dashed border-black" />
        {summary.map(([k, v]) => (
          <p key={k} className="flex justify-between gap-2">
            <span>{k}</span>
            <span className="whitespace-nowrap tabular-nums">{v}</span>
          </p>
        ))}
        <div className="my-1.5 border-t border-black" />
        <p className="flex justify-between text-[13px] font-bold">
          <span>{payable}</span>
          <span className="tabular-nums">{money(totals.invoiceTotal)}</span>
        </p>
        <p className="mt-2 text-center text-[10px]">
          Rates as on {now.toLocaleDateString('en-IN')}
          {anyStale ? ' (not updated today)' : ''}. Prices change with the market; valid today only.
        </p>
      </div>

      {/* A4 estimate */}
      <div className="slip-a4 text-[12px] text-black">
        <div className="flex items-end justify-between border-b-2 border-black pb-2">
          <div>{head}</div>
          <p className="text-right text-[0.85em]">Rough estimate (kachcha)</p>
        </div>
        <table className="mt-3 w-full border-collapse tabular-nums">
          <thead>
            <tr className="border-b border-black text-left text-[0.85em]">
              <th className="py-1 pr-2">#</th>
              <th className="py-1 pr-2">Item / HUID</th>
              <th className="py-1 pr-2">Purity</th>
              <th className="py-1 pr-2 text-right">Gross g</th>
              <th className="py-1 pr-2 text-right">Stone g</th>
              <th className="py-1 pr-2 text-right">Net g</th>
              <th className="py-1 pr-2 text-right">Rate/g</th>
              <th className="py-1 pr-2 text-right">Metal</th>
              <th className="py-1 pr-2 text-right">Making</th>
              <th className="py-1 text-right">Amount</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((c, i) => (
              <tr key={c.line.key} className="border-b border-black/30 align-top">
                <td className="py-1 pr-2">{i + 1}</td>
                <td className="py-1 pr-2">
                  {itemName(c)}
                  {c.line.huid && <span className="block text-[0.85em]">HUID {c.line.huid}</span>}
                </td>
                <td className="py-1 pr-2 whitespace-nowrap">{purity(c.line.purity)}</td>
                <td className="py-1 pr-2 text-right">{n(c.line.gross).toFixed(3)}</td>
                <td className="py-1 pr-2 text-right">{n(c.line.stone).toFixed(3)}</td>
                <td className="py-1 pr-2 text-right">{c.result.netWeight.toFixed(3)}</td>
                <td className="py-1 pr-2 text-right">{c.ratePerGram.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</td>
                <td className="py-1 pr-2 text-right">{money(c.result.metalValue)}</td>
                <td className="py-1 pr-2 text-right">{money(c.result.making)}</td>
                <td className="py-1 text-right font-semibold">{money(c.result.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="mt-3 ml-auto w-[55%] tabular-nums">
          {summary.map(([k, v]) => (
            <p key={k} className="flex justify-between gap-4 py-0.5">
              <span>{k}</span>
              <span className="whitespace-nowrap">{v}</span>
            </p>
          ))}
          <p className="mt-1 flex justify-between border-t-2 border-black pt-1 text-[14px] font-bold">
            <span>{payable}</span>
            <span>{money(totals.invoiceTotal)}</span>
          </p>
        </div>
        <p className="mt-6 text-[0.85em]">
          This is an estimate, not a tax invoice. Metal rates as on {now.toLocaleDateString('en-IN')}
          {anyStale ? ' (not updated today)' : ''}; the final bill uses the rate on the day of purchase.
        </p>
      </div>
    </>
  )
}
