import { useQueries, useQuery } from '@tanstack/react-query'
import { ArrowUpRight, ClipboardList, Receipt, Tag, TrendingUp, Undo2, type LucideIcon } from 'lucide-react'
import { useMemo, type CSSProperties } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { reportsApi } from '../api/admin'
import { inventoryApi, productsApi } from '../api/catalog'
import { ordersApi, paymentsApi } from '../api/sales'
import { useAuth } from '../auth/AuthContext'
import { JewelBadge, Ornament } from '../components/Jewel'
import { Tilt } from '../components/motion'
import { RateBoard } from '../components/RateBoard'
import { CategoryPhotoGrid, CollectionBanner } from '../components/Showcase'
import { MODEL_GOLD_SAREE, photoForCategory } from '../utils/photos'
import { EmptyState, ErrorState, Section, Spinner, StatusBadge } from '../components/ui'
import { count, dateTime, money, todayIso } from '../utils/format'
import { useActiveProducts, useCustomers } from '../utils/hooks'

function greeting() {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

export function DashboardPage() {
  const { session, isAdmin } = useAuth()
  const today = new Date().toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })

  return (
    <>
      {/* Hero: greeting and today's rates on velvet, with a bridal portrait on the right. */}
      <section className="relative isolate overflow-hidden rounded-3xl bg-maroon-deep text-white shadow-lift">
        <HeroBackdrop />

        {/* Portrait: fades into the velvet on its left edge, so there is no hard seam. */}
        <div className="absolute inset-y-0 right-0 hidden w-[36%] mask-[linear-gradient(to_right,transparent_0%,black_38%)] lg:block">
          <img
            src={MODEL_GOLD_SAREE}
            alt="Woman in a gold silk saree wearing traditional temple jewellery"
            className="hero-portrait h-full w-full object-cover object-[50%_18%]"
            loading="eager"
            decoding="async"
          />
          <div className="absolute inset-x-0 bottom-0 h-1/4 bg-linear-to-t from-maroon-deep/60 to-transparent" />
        </div>

        <div className="pointer-events-none absolute inset-3 rounded-[1.25rem] border border-gold-light/25" aria-hidden="true" />

        <div className="relative px-6 pt-9 pb-7 sm:px-10 lg:pr-[38%]">
          <p className="flex items-center gap-3 text-sm tracking-wide text-gold-light/90">
            <span className="h-px w-8 bg-gold-light/60" aria-hidden="true" />
            {today}
          </p>
          <h1 className="mt-2 font-display text-4xl font-semibold text-white sm:text-5xl">
            {greeting()}, <span className="italic text-gold-light">{session?.name.split(' ')[0]}</span>
          </h1>
          <p className="mt-3 max-w-md text-white/75">
            Here is how the counter looks today. Rates below are what every new order is priced at.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/orders/new" className="btn btn-gold px-6">
              New order
            </Link>
            <Link to="/customers" className="btn border border-white/30 text-white hover:bg-white/10">
              Find customer
            </Link>
          </div>
          <div className="mt-8">
            <RateBoard embedded />
          </div>
        </div>
      </section>

      {isAdmin && <TodaySales />}

      <Collection />

      <div className="mt-10">
        <CollectionBanner />
      </div>

      <div className="mt-8 grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
        <RecentOrders />
        <div className="space-y-6">
          <PendingPayments />
          <LowStock />
        </div>
      </div>
    </>
  )
}

/**
 * Velvet backdrop for the hero: deep maroon gradient, a warm gold glow behind the greeting,
 * fine fabric grain, a thin gold inner frame and a temple-arch outline. Decorative only.
 */
function HeroBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
      <div className="absolute inset-0 bg-[radial-gradient(120%_120%_at_0%_0%,#9b3a3c_0%,#832729_35%,#5a1719_75%,#3d0f11_100%)]" />
      <div className="absolute -top-32 -left-24 h-[28rem] w-[28rem] rounded-full bg-[radial-gradient(circle,rgba(227,194,111,0.28)_0%,rgba(227,194,111,0)_65%)]" />
      <div className="absolute -bottom-40 left-1/3 h-[24rem] w-[36rem] rounded-full bg-[radial-gradient(circle,rgba(212,175,55,0.12)_0%,rgba(212,175,55,0)_70%)]" />
      {/* Fabric grain */}
      <svg className="absolute inset-0 h-full w-full opacity-[0.18] mix-blend-overlay">
        <filter id="hero-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 1  0 0 0 0 0.9  0 0 0 0 0.75  0 0 0 0.9 0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#hero-grain)" />
      </svg>
      {/* Temple-arch outline, top left behind the greeting */}
      <svg viewBox="0 0 200 240" className="absolute top-6 left-[44%] hidden h-60 w-48 text-gold-light opacity-[0.10] xl:block" fill="none" stroke="currentColor">
        <path d="M20 240V110C20 60 60 22 100 8c40 14 80 52 80 102v130" strokeWidth="1.2" />
        <path d="M36 240V114C36 72 68 40 100 28c32 12 64 44 64 86v126" strokeWidth="0.8" />
        <path d="M100 8v-8M94 2h12" strokeWidth="1.2" />
      </svg>
    </div>
  )
}

function StatCard({
  icon: Icon,
  label: text,
  value,
  hint,
  featured,
}: {
  icon: LucideIcon
  label: string
  value: string
  hint?: string
  featured?: boolean
}) {
  return (
    <Tilt max={7} className="panel flex items-start gap-4 p-5">
      <span
        style={{ '--pop': '26px' } as CSSProperties}
        className={`tilt-pop flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
          featured ? 'bg-gold-sheen text-maroon-deep' : 'bg-gold-wash text-gold ring-1 ring-gold/25'
        }`}
      >
        <Icon className="h-5 w-5" strokeWidth={1.7} />
      </span>
      <div className="min-w-0">
        <p className="text-sm text-ink-soft">{text}</p>
        <p className={`mt-0.5 truncate ${featured ? 'font-display text-3xl font-semibold text-maroon' : 'text-xl font-semibold'}`}>
          {value}
        </p>
        {hint && <p className="text-xs text-ink-soft">{hint}</p>}
      </div>
    </Tilt>
  )
}

function TodaySales() {
  const q = useQuery({ queryKey: ['reports', 'daily', todayIso()], queryFn: () => reportsApi.dailySales(todayIso()) })
  if (q.isLoading || q.error || !q.data) return null
  const s = q.data.summary
  return (
    <div className="stagger-items mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      <StatCard icon={TrendingUp} label="Sales today" value={money(s.netAmount)} hint="After refunds" featured />
      <StatCard
        icon={ClipboardList}
        label="Orders today"
        value={count(s.orderCount)}
        hint={s.cancelledCount ? `${s.cancelledCount} cancelled` : undefined}
      />
      <StatCard icon={Tag} label="Discounts given" value={money(s.discountAmount)} />
      <StatCard
        icon={Undo2}
        label="Refunds"
        value={money(s.refundedAmount)}
        hint={s.refundedCount ? `${s.refundedCount} orders` : undefined}
      />
    </div>
  )
}

/** Round category tiles built from the active products, like a showroom's "shop by category". */
function Collection() {
  const products = useActiveProducts()
  const categories = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of products.data ?? []) m.set(p.category, (m.get(p.category) ?? 0) + 1)
    // Categories that have a photo lead the row; then the ones with the most designs.
    return Array.from(m.entries())
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => Number(!!photoForCategory(b.name)) - Number(!!photoForCategory(a.name)) || b.count - a.count)
  }, [products.data])

  if (products.isLoading || categories.length === 0) return null
  return (
    <section className="mt-12">
      <div className="text-center">
        <h2 className="font-display text-3xl font-semibold text-maroon">Browse the collection</h2>
        <p className="mt-1 text-sm text-ink-soft">Pieces on sale right now, by category</p>
        <Ornament className="mx-auto mt-3 max-w-xs" />
      </div>
      <div className="mt-7">
        <CategoryPhotoGrid categories={categories} />
      </div>
    </section>
  )
}

function RecentOrders() {
  const navigate = useNavigate()
  const customers = useCustomers()
  const q = useQuery({ queryKey: ['orders', 'search', 'recent'], queryFn: () => ordersApi.search({ page: 0, size: 8 }) })
  return (
    <Section
      title="Latest orders"
      actions={
        <Link to="/orders" className="inline-flex items-center gap-1 text-sm text-maroon underline-offset-4 hover:underline">
          All orders <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      }
    >
      {q.isLoading ? (
        <Spinner />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={q.refetch} />
      ) : !q.data?.items.length ? (
        <EmptyState title="No orders yet">Start the first order from a customer.</EmptyState>
      ) : (
        <ul className="divide-y divide-line/70">
          {q.data.items.map((o) => {
            const name = customers.byId.get(o.customerId)?.name ?? `Customer #${o.customerId}`
            return (
              <li key={o.id}>
                <button
                  onClick={() => navigate(`/orders/${o.id}`)}
                  className="flex w-full items-center gap-4 px-5 py-3.5 text-left transition-colors hover:bg-gold-wash/40"
                >
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-maroon-wash font-display text-lg font-semibold text-maroon">
                    {name.charAt(0)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{name}</span>
                    <span className="block truncate text-xs text-ink-soft">
                      {o.orderNumber} · {dateTime(o.createdAt)}
                    </span>
                  </span>
                  <span className="hidden gap-1.5 sm:flex">
                    <StatusBadge value={o.orderStatus} />
                    <StatusBadge value={o.paymentStatus} />
                  </span>
                  <span className="w-28 text-right font-semibold tabular-nums">{money(o.totalAmount)}</span>
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </Section>
  )
}

function PendingPayments() {
  const q = useQuery({ queryKey: ['payments', 'pending'], queryFn: paymentsApi.pending })
  const list = q.data ?? []
  const total = list.reduce((s, p) => s + p.amount, 0)
  return (
    <Section title="Payments to confirm">
      {q.isLoading ? (
        <Spinner />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={q.refetch} />
      ) : list.length === 0 ? (
        <div className="flex items-center gap-3 px-5 py-5 text-sm text-ink-soft">
          <Receipt className="h-5 w-5 text-leaf" strokeWidth={1.6} />
          Nothing waiting. Every recorded payment is settled.
        </div>
      ) : (
        <div className="flex items-center justify-between gap-4 px-5 py-5">
          <div>
            <p className="font-display text-2xl font-semibold text-maroon">{money(total)}</p>
            <p className="text-sm text-ink-soft">
              {list.length} payment{list.length > 1 ? 's' : ''} recorded but not confirmed
            </p>
          </div>
          <Link to="/payments" className="btn btn-primary btn-sm">
            Review
          </Link>
        </div>
      )}
    </Section>
  )
}

function LowStock() {
  const q = useQuery({ queryKey: ['inventory', 'low-stock'], queryFn: inventoryApi.lowStock })
  const top = (q.data ?? []).slice(0, 6)
  const products = useQueries({
    queries: top.map((i) => ({
      queryKey: ['products', i.productId],
      queryFn: () => productsApi.get(i.productId),
      staleTime: 60_000,
    })),
  })
  return (
    <Section
      title="Running low"
      actions={
        <Link to="/inventory" className="inline-flex items-center gap-1 text-sm text-maroon underline-offset-4 hover:underline">
          Inventory <ArrowUpRight className="h-3.5 w-3.5" />
        </Link>
      }
    >
      {q.isLoading ? (
        <Spinner />
      ) : q.error ? (
        <ErrorState error={q.error} onRetry={q.refetch} />
      ) : top.length === 0 ? (
        <p className="px-5 py-5 text-sm text-ink-soft">All tracked products are above their reorder level.</p>
      ) : (
        <ul className="divide-y divide-line/70">
          {top.map((inv, i) => {
            const p = products[i]?.data
            return (
              <li key={inv.productId} className="flex items-center gap-3 px-5 py-3 text-sm">
                <JewelBadge category={p?.category} size="sm" />
                <span className="min-w-0 flex-1 truncate">{p?.name ?? `Product #${inv.productId}`}</span>
                <span className={`whitespace-nowrap font-semibold ${inv.availableQuantity === 0 ? 'text-ruby' : 'text-maroon'}`}>
                  {inv.availableQuantity} left
                </span>
              </li>
            )
          })}
        </ul>
      )}
    </Section>
  )
}
