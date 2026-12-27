import { TriangleAlert } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useAuth } from '../auth/AuthContext'
import { purityText, rateAgeDays } from '../utils/bullion'
import { dateOnly } from '../utils/format'
import { useCurrentRates } from '../utils/hooks'

/**
 * Amber warning when any metal rate in use was not set today. Quoting yesterday's rate is the
 * most common way a counter loses money, so it is shown wherever prices are worked out.
 */
export function StaleRateBanner({ className = '' }: { className?: string }) {
  const { stale, data } = useCurrentRates()
  const { isAdmin } = useAuth()
  if (!data || stale.length === 0) return null
  const oldest = stale.reduce((a, r) => (r.effectiveFrom < a.effectiveFrom ? r : a))
  const days = rateAgeDays(oldest.effectiveFrom)
  return (
    <div
      role="status"
      className={`flex flex-wrap items-start gap-3 rounded-xl border border-amber/30 bg-amber-wash px-4 py-3 text-sm text-ink print:hidden ${className}`}
    >
      <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber" aria-hidden="true" />
      <p className="min-w-0 flex-1">
        <span className="font-medium text-amber">Rates not updated today.</span>{' '}
        {stale.map((r) => purityText(r.purity)).join(', ')} {stale.length === 1 ? 'is' : 'are'} from{' '}
        {dateOnly(oldest.effectiveFrom)}
        {days > 1 ? ` (${days} days old)` : ''}. Check the market rate before quoting.
      </p>
      <Link to="/metal-rates" className="font-medium text-maroon underline-offset-4 hover:underline">
        {isAdmin ? "Set today's rates" : 'View rates'}
      </Link>
    </div>
  )
}
