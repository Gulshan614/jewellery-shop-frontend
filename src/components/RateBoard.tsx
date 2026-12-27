import { useQuery } from '@tanstack/react-query'
import { metalRatesApi } from '../api/catalog'
import type { MetalRate } from '../types/api'
import { PURITIES, label, type Purity } from '../types/enums'
import { dateTime } from '../utils/format'
import { ErrorState, Spinner } from './ui'

const rupee = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2, minimumFractionDigits: 0 })

/**
 * The shop's rate board: the per-gram price for each purity, styled after the
 * rate display a jeweller keeps behind the counter.
 */
export function RateBoard({ compact = false }: { compact?: boolean }) {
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
    <div className="overflow-hidden rounded-lg bg-velvet text-white">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-gold-light/25 px-5 py-3">
        <h2 className="font-display text-xl text-gold-light">Today's rates</h2>
        <p className="text-xs text-white/55">
          {latest ? `Per gram, in rupees · last set ${dateTime(latest)}` : 'Per gram, in rupees'}
        </p>
      </div>
      <ul className={`grid grid-cols-2 sm:grid-cols-3 ${compact ? 'lg:grid-cols-5' : 'xl:grid-cols-5'}`}>
        {PURITIES.map((p) => {
          const rate = byPurity.get(p)
          return (
            <li key={p} className="border-gold-light/15 px-5 py-4 [&:not(:last-child)]:border-r">
              <p className="text-sm text-white/65">{label(p)}</p>
              {rate ? (
                <p className="mt-1 font-display text-3xl leading-none tracking-wide text-white">
                  <span className="mr-0.5 text-lg text-gold-light">₹</span>
                  {rupee.format(rate.ratePerGram)}
                </p>
              ) : (
                <p className="mt-2 text-sm text-white/45">Not set</p>
              )}
            </li>
          )
        })}
      </ul>
    </div>
  )
}
