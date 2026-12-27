import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { metalRatesApi } from '../api/catalog'
import { billingApi } from '../api/sales'
import { EnumOptions, PageHeader, Section } from '../components/ui'
import type { BillCalculationResponse } from '../types/api'
import { DISCOUNT_TYPES, MAKING_CHARGE_TYPES, type DiscountType, type MakingChargeType } from '../types/enums'
import { money } from '../utils/format'
import { useAction, useActiveProducts } from '../utils/hooks'

interface Line {
  key: number
  productId: number | ''
  netWeight: string
  ratePerGram: string
  makingChargeType: MakingChargeType
  makingChargeValue: string
}

let nextKey = 1
const blank = (): Line => ({
  key: nextKey++,
  productId: '',
  netWeight: '',
  ratePerGram: '',
  makingChargeType: 'PER_GRAM',
  makingChargeValue: '',
})

/** Quote a bill for a customer without creating an order. */
export function BillCalculatorPage() {
  const products = useActiveProducts()
  const rates = useQuery({ queryKey: ['metal-rates', 'current'], queryFn: metalRatesApi.currentAll })
  const [lines, setLines] = useState<Line[]>([blank()])
  const [discountType, setDiscountType] = useState<DiscountType>('NONE')
  const [discountValue, setDiscountValue] = useState('')
  const [result, setResult] = useState<BillCalculationResponse | null>(null)
  const [problem, setProblem] = useState<string | null>(null)
  const calc = useAction(billingApi.calculate, { onSuccess: setResult })

  const update = (key: number, patch: Partial<Line>) => {
    setResult(null)
    setLines((ls) => ls.map((l) => (l.key === key ? { ...l, ...patch } : l)))
  }

  const pickProduct = (key: number, id: number | '') => {
    const p = id ? products.byId.get(id) : undefined
    const rate = p ? rates.data?.find((r) => r.purity === p.purity) : undefined
    update(key, {
      productId: id,
      ...(p && {
        netWeight: String(p.netWeight),
        makingChargeType: p.makingChargeType,
        makingChargeValue: String(p.makingChargeValue),
        ratePerGram: rate ? String(rate.ratePerGram) : '',
      }),
    })
  }

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    for (const l of lines) {
      if (!(Number(l.netWeight) > 0) || !(Number(l.ratePerGram) > 0) || l.makingChargeValue === '' || Number(l.makingChargeValue) < 0)
        return setProblem('Each line needs a weight, a rate and a making charge.')
    }
    if (discountType !== 'NONE' && !(Number(discountValue) >= 0)) return setProblem('Enter the discount.')
    setProblem(null)
    calc.mutate({
      items: lines.map((l) => ({
        productId: l.productId || undefined,
        netWeight: Number(l.netWeight),
        ratePerGram: Number(l.ratePerGram),
        makingChargeType: l.makingChargeType,
        makingChargeValue: Number(l.makingChargeValue),
      })),
      discountType,
      discountValue: discountType === 'NONE' ? undefined : Number(discountValue),
    })
  }

  return (
    <>
      <PageHeader
        title="Bill calculator"
        description="Work out a price for a customer, including making charge, discount and tax. Nothing is saved."
      />
      <form onSubmit={submit} noValidate className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_20rem]">
        <Section
          title="Pieces"
          actions={
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setLines((ls) => [...ls, blank()])}>
              Add another piece
            </button>
          }
        >
          <ul className="divide-y divide-line">
            {lines.map((l, idx) => (
              <li key={l.key} className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-[1.4fr_0.8fr_0.9fr_1fr_0.8fr_auto] lg:items-end">
                <div>
                  <label className="label" htmlFor={`p-${l.key}`}>
                    Product (optional)
                  </label>
                  <select
                    id={`p-${l.key}`}
                    className="input"
                    value={l.productId}
                    onChange={(e) => pickProduct(l.key, e.target.value ? Number(e.target.value) : '')}
                  >
                    <option value="">Custom piece</option>
                    {(products.data ?? []).map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} · {p.sku}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor={`w-${l.key}`}>
                    Net weight (g)
                  </label>
                  <input
                    id={`w-${l.key}`}
                    type="number"
                    min="0"
                    step="0.001"
                    className="input"
                    value={l.netWeight}
                    onChange={(e) => update(l.key, { netWeight: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label" htmlFor={`r-${l.key}`}>
                    Rate / g (₹)
                  </label>
                  <input
                    id={`r-${l.key}`}
                    type="number"
                    min="0"
                    step="0.01"
                    className="input"
                    value={l.ratePerGram}
                    onChange={(e) => update(l.key, { ratePerGram: e.target.value })}
                  />
                </div>
                <div>
                  <label className="label" htmlFor={`mt-${l.key}`}>
                    Making charge
                  </label>
                  <select
                    id={`mt-${l.key}`}
                    className="input"
                    value={l.makingChargeType}
                    onChange={(e) => update(l.key, { makingChargeType: e.target.value as MakingChargeType })}
                  >
                    <EnumOptions values={MAKING_CHARGE_TYPES} />
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor={`mv-${l.key}`}>
                    {l.makingChargeType === 'PERCENTAGE' ? 'Value (%)' : 'Value (₹)'}
                  </label>
                  <input
                    id={`mv-${l.key}`}
                    type="number"
                    min="0"
                    step="0.01"
                    className="input"
                    value={l.makingChargeValue}
                    onChange={(e) => update(l.key, { makingChargeValue: e.target.value })}
                  />
                </div>
                <button
                  type="button"
                  className="btn btn-ghost btn-sm py-2"
                  disabled={lines.length === 1}
                  onClick={() => setLines((ls) => ls.filter((x) => x.key !== l.key))}
                  aria-label={`Remove piece ${idx + 1}`}
                >
                  Remove
                </button>
                {result?.items[idx] && (
                  <p className="text-sm text-ink-soft sm:col-span-2 lg:col-span-6">
                    Metal {money(result.items[idx].metalValue)} + making {money(result.items[idx].makingCharge)} ={' '}
                    <span className="font-medium text-ink">{money(result.items[idx].lineTotal)}</span>
                  </p>
                )}
              </li>
            ))}
          </ul>
        </Section>

        <div className="xl:sticky xl:top-6 xl:self-start">
          <Section title="Total">
            <div className="space-y-4 p-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="label" htmlFor="dt">
                    Discount
                  </label>
                  <select
                    id="dt"
                    className="input"
                    value={discountType}
                    onChange={(e) => {
                      setDiscountType(e.target.value as DiscountType)
                      setResult(null)
                    }}
                  >
                    <EnumOptions values={DISCOUNT_TYPES} />
                  </select>
                </div>
                <div>
                  <label className="label" htmlFor="dv">
                    {discountType === 'PERCENTAGE' ? 'Percent' : 'Amount (₹)'}
                  </label>
                  <input
                    id="dv"
                    type="number"
                    min="0"
                    step="0.01"
                    className="input"
                    disabled={discountType === 'NONE'}
                    value={discountValue}
                    onChange={(e) => {
                      setDiscountValue(e.target.value)
                      setResult(null)
                    }}
                  />
                </div>
              </div>
              {problem && <p className="text-sm text-ruby">{problem}</p>}
              <button type="submit" className="btn btn-primary w-full" disabled={calc.isPending}>
                {calc.isPending ? 'Working out…' : 'Work out total'}
              </button>
              {result && (
                <dl className="space-y-1.5 border-t border-line pt-4 text-sm">
                  <Row k="Subtotal" v={money(result.subtotal)} />
                  <Row k="Discount" v={result.discount ? `− ${money(result.discount)}` : money(0)} />
                  <Row k="Taxable amount" v={money(result.taxableAmount)} />
                  <Row k="Tax" v={money(result.tax)} />
                  <div className="flex justify-between border-t border-line pt-2">
                    <dt className="font-display text-lg text-maroon">Grand total</dt>
                    <dd className="font-display text-lg">{money(result.grandTotal)}</dd>
                  </div>
                </dl>
              )}
            </div>
          </Section>
        </div>
      </form>
    </>
  )
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-ink-soft">{k}</dt>
      <dd>{v}</dd>
    </div>
  )
}
