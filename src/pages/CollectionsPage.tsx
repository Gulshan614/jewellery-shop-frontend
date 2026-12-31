import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { JewelBadge } from '../components/Jewel'
import { Reveal } from '../components/motion'
import { PieceModal } from '../components/PieceModal'
import { EmptyState, ErrorState, Spinner } from '../components/ui'
import type { Product } from '../types/api'
import { label } from '../types/enums'
import { count, moneyWhole, weight } from '../utils/format'
import { useActiveProducts, useCurrentRates } from '../utils/hooks'
import { photoFor } from '../utils/photos'
import { collectionOf, COLLECTIONS, estimate, type Collection } from '../utils/pricing'

const STORY: Record<Collection, string> = {
  Bridal: 'Temple haars, kundan and heirloom sets for the wedding season.',
  Diamond: 'Studs and solitaires, set to be worn every day.',
  Gemstones: 'Emeralds, navratna and colour set in gold.',
  Gold: 'Kadas, chains and coins in hallmarked gold.',
  Platinum: 'Quiet, bright and made to last.',
  Silver: 'Anklets, coins and gifts in 925 silver.',
}

/** A look-book of the active products, grouped by collection. */
export function CollectionsPage() {
  const products = useActiveProducts()
  const { byPurity } = useCurrentRates()
  const [params, setParams] = useSearchParams()
  const [only, setOnly] = useState<Collection | ''>('')
  const view = products.byId.get(Number(params.get('product'))) ?? null
  const open = (p: Product | null) => setParams(p ? { product: String(p.id) } : {}, { replace: true })

  const groups = useMemo(
    () => COLLECTIONS.map((name) => ({ name, items: (products.data ?? []).filter((p) => collectionOf(p) === name) })).filter((g) => g.items.length > 0),
    [products.data],
  )

  if (products.isLoading) return <Spinner />
  if (products.error) return <ErrorState error={products.error} onRetry={products.refetch} />
  return (
    <>
      <header className="flex flex-wrap items-end justify-between gap-5 pt-2 pb-8">
        <h1 className="max-w-xl font-display text-[clamp(2rem,4.5vw,3.4rem)] leading-[1.08] font-medium text-brand">The collections</h1>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Collection">
          {(['', ...groups.map((g) => g.name)] as const).map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={only === c}
              onClick={() => setOnly(c)}
              className={`rounded-full border px-4 py-2 text-sm transition-colors ${only === c ? 'border-brand-solid bg-brand-solid text-white' : 'border-line bg-surface hover:border-gold/50'}`}
            >
              {c || 'All'}
            </button>
          ))}
        </div>
      </header>
      {groups.length === 0 && <EmptyState title="No pieces yet">Add products to see them here.</EmptyState>}
      <div className="space-y-14">
        {groups
          .filter((g) => !only || g.name === only)
          .map((g) => (
            <section key={g.name} className="grid gap-6 lg:grid-cols-[15rem_minmax(0,1fr)]">
              <div className="lg:sticky lg:top-33 lg:self-start">
                <h2 className="font-display text-3xl font-medium text-brand">{g.name}</h2>
                <p className="mt-2 max-w-xs text-sm text-ink-soft">{STORY[g.name]}</p>
                <p className="mt-3 font-display text-lg text-gold italic">
                  {count(g.items.length)} {g.items.length === 1 ? 'piece' : 'pieces'}
                </p>
              </div>
              <ul className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3">
                {g.items.map((p, i) => {
                  const photo = photoFor(p)
                  return (
                    <Reveal as="li" key={p.id} delay={(i % 3) * 70}>
                      <button type="button" onClick={() => open(p)} className="group block w-full text-left">
                        <span className="block aspect-[4/5] overflow-hidden rounded-3xl bg-ivory">
                          {photo ? (
                            <img src={photo} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover transition-transform duration-700 ease-silk group-hover:scale-105" />
                          ) : (
                            <span className="flex h-full items-center justify-center">
                              <JewelBadge category={p.category} size="lg" />
                            </span>
                          )}
                        </span>
                        <span className="mt-3 block font-display text-xl leading-tight font-semibold">{p.name}</span>
                        <span className="block text-xs text-ink-soft">
                          {label(p.purity)}, {weight(p.netWeight)}
                        </span>
                        <span className="mt-1 block text-sm tabular-nums">{moneyWhole(estimate(p, 1, byPurity))}</span>
                      </button>
                    </Reveal>
                  )
                })}
              </ul>
            </section>
          ))}
      </div>
      <p className="mt-14 text-xs text-ink-soft">Photos are representative, not the exact pieces. Prices use today's rates, before tax.</p>
      <PieceModal product={view} onClose={() => open(null)} />
    </>
  )
}
