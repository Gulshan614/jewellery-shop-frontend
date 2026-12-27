import { useQuery } from '@tanstack/react-query'
import { metalRatesApi } from '../api/catalog'
import type { MetalRate } from '../types/api'
import { PURITIES, PURITY_METAL, type Purity } from '../types/enums'
import { dateTime } from '../utils/format'
import { isStaleRate, purityText } from '../utils/bullion'
import { ErrorState, Spinner } from './ui'

const rupee = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 0 })

const METAL_DOT: Record<string, string> = {
  GOLD: 'bg-gold-sheen',
  SILVER: 'bg-linear-to-br from-white via-[#d9d9de] to-[#9a9aa3]',
  PLATINUM: 'bg-linear-to-br from-white via-[#cfd6dc] to-[#7d8a95]',
}

/**
 * The shop's rate board: the per-gram price for each purity, presented like the
 * rate display behind a showroom counter.
 */
export function RateBoard({ embedded = false }: { embedded?: boolean }) {
  const { data, isLoading, error, refetch } = useQuery({
    queryKey: ['metal-rates', 'current'],
    queryFn: metalRatesApi.currentAll,
  })

  if (isLoading) return <Spinner label="Loading today's rates…" />
  if (error) return <ErrorState error={error} onRetry={refetch} />

  const byPurity = new Map<Purity, MetalRate>()
  for (const r of data ?? []) byPurity.set(r.purity, r)
  const latest = (data ?? []).reduce<string | null>(
    (acc, r) => (!acc || r.effectiveFrom > acc ? r.effectiveFrom : acc),
    null,
  )

  return (
    <div
      className={`relative overflow-hidden rounded-2xl text-white ${
        embedded ? 'bg-white/5 ring-1 ring-gold-light/25' : 'bg-maroon-velvet shadow-lift'
      }`}
    >
      {!embedded && <div className="absolute inset-x-0 top-0 h-[3px] bg-gold-sheen" aria-hidden="true" />}
      <div className="flex flex-wrap items-baseline justify-between gap-2 px-6 pt-5 pb-3">
        <h2 className="font-display text-2xl font-semibold text-gold-light">Today's rates</h2>
        <p className="text-xs text-white/60">
          {latest ? `Per gram · last set ${dateTime(latest)}` : 'Per gram, in rupees'}
        </p>
      </div>
      {/* Embedded in the dashboard hero it shares the width with a portrait, so it wraps sooner. */}
      <ul
        className={`grid grid-cols-2 gap-px bg-gold-light/10 sm:grid-cols-3 ${embedded ? 'xl:grid-cols-5' : 'lg:grid-cols-5'}`}
      >
        {PURITIES.map((p) => {
          const rate = byPurity.get(p)
          return (
            <li key={p} className={`py-5 ${embedded ? 'bg-maroon-deep/45 px-4 backdrop-blur-[2px] 2xl:px-5' : 'bg-maroon-deep/30 px-6'}`}>
              <p className="flex items-center gap-2 whitespace-nowrap text-sm text-white/75">
                <span className={`h-2.5 w-2.5 rounded-full ${METAL_DOT[PURITY_METAL[p]]}`} aria-hidden="true" />
                {purityText(p)}
              </p>
              {rate ? (
                <p
                  className={`mt-2 font-brand font-semibold leading-none tracking-wide text-gold-light ${
                    embedded ? 'text-[1.7rem] xl:text-[1.45rem] 2xl:text-[1.7rem]' : 'text-[1.7rem]'
                  }`}
                >
                  <span className="mr-1 align-top text-base text-gold-light/80">₹</span>
                  {rupee.format(rate.ratePerGram)}
                </p>
              ) : null}
              {rate && isStaleRate(rate) && (
                <p className="mt-2 flex items-center gap-1.5 text-xs text-[#f0c070]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#f0b040]" aria-hidden="true" />
                  Not updated today
                </p>
              )}
              {rate ? null : (
                <p className="mt-3 text-sm italic text-white/45">Not set today</p>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
