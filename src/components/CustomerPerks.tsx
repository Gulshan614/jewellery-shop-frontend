import { useQuery } from '@tanstack/react-query'
import { Heart, X } from 'lucide-react'
import { useState } from 'react'
import { ordersApi } from '../api/sales'
import { useStudio } from '../stores/studio'
import { SALE_STATUSES } from '../types/enums'
import { count, money } from '../utils/format'
import { useActiveProducts, useCurrentRates } from '../utils/hooks'
import { estimate } from '../utils/pricing'
import { Section } from './ui'

const NONE: number[] = []

/** What a customer has spent, points worked out from it, and a wishlist kept in this browser. */
export function CustomerPerks({ customerId }: { customerId: number }) {
  const orders = useQuery({ queryKey: ['orders', 'search', { customerId, all: true }], queryFn: () => ordersApi.search({ customerId, page: 0, size: 100 }) })
  const products = useActiveProducts()
  const { byPurity } = useCurrentRates()
  const wishes = useStudio((s) => s.wishlists[customerId] ?? NONE)
  const toggle = useStudio((s) => s.toggleWish)
  const [pick, setPick] = useState('')

  const live = (orders.data?.items ?? []).filter((o) => SALE_STATUSES.includes(o.orderStatus) && o.paymentStatus !== 'REFUNDED')
  const spent = live.filter((o) => o.paymentStatus === 'PAID').reduce((s, o) => s + o.totalAmount, 0)
  const unpaid = live.filter((o) => o.paymentStatus === 'UNPAID').reduce((s, o) => s + o.totalAmount, 0)
  const partly = live.filter((o) => o.paymentStatus === 'PARTIALLY_PAID').length

  return (
    <>
      <Section title="Account">
        <dl className="space-y-3 p-5 text-sm">
          <Row k="Paid orders" v={money(spent)} />
          <Row k="Unpaid orders" v={money(unpaid)} alert={unpaid > 0} />
          {partly > 0 && <Row k="Partly paid" v={`${partly} ${partly === 1 ? 'order' : 'orders'}`} alert />}
          <Row k="Loyalty points" v={count(Math.floor(spent / 1000))} />
        </dl>
        <p className="px-5 pb-5 text-xs text-ink-soft">Demo: one point for every ₹1,000 paid. Points are not stored or redeemable yet.</p>
      </Section>
      <Section title="Wishlist">
        <div className="p-5">
          {wishes.length === 0 && <p className="mb-4 text-sm text-ink-soft">Nothing saved yet. Add pieces they liked.</p>}
          <ul className="mb-4 space-y-2">
            {wishes.map((id) => {
              const p = products.byId.get(id)
              return (
                <li key={id} className="flex items-center gap-3 text-sm">
                  <Heart className="h-4 w-4 shrink-0 text-rose" strokeWidth={1.7} aria-hidden="true" />
                  <span className="min-w-0 flex-1 truncate">{p?.name ?? 'No longer on sale'}</span>
                  <span className="text-ink-soft tabular-nums">{p && money(estimate(p, 1, byPurity))}</span>
                  <button type="button" className="btn btn-ghost p-1.5" onClick={() => toggle(customerId, id)} aria-label={`Remove ${p?.name ?? 'piece'} from wishlist`}>
                    <X className="h-3.5 w-3.5" />
                  </button>
                </li>
              )
            })}
          </ul>
          <select
            className="input"
            aria-label="Add a piece to the wishlist"
            value={pick}
            onChange={(e) => {
              if (e.target.value) toggle(customerId, Number(e.target.value))
              setPick('')
            }}
          >
            <option value="">Add a piece</option>
            {(products.data ?? [])
              .filter((p) => !wishes.includes(p.id))
              .map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
          </select>
          <p className="mt-3 text-xs text-ink-soft">Demo: saved in this browser only.</p>
        </div>
      </Section>
    </>
  )
}

function Row({ k, v, alert = false }: { k: string; v: string; alert?: boolean }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-ink-soft">{k}</dt>
      <dd className={`font-medium tabular-nums ${alert ? 'text-ruby' : ''}`}>{v}</dd>
    </div>
  )
}
