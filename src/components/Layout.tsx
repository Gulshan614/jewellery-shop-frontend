import {
  Bell,
  Calculator,
  ClipboardList,
  Coins,
  CreditCard,
  Gem,
  Home,
  LineChart,
  LogOut,
  Menu,
  Package,
  ScrollText,
  ShieldCheck,
  Users,
  UserCog,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { API_BASE_URL } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { DemoChip } from '../demo/DemoBadge'
import { IS_DEMO } from '../demo/flag'
import { label, type Purity } from '../types/enums'
import { dateTime, friendlyDateTime } from '../utils/format'
import { useCurrentRates } from '../utils/hooks'
import { BrandMark } from './Jewel'

interface NavItem {
  to: string
  text: string
  icon: LucideIcon
  adminOnly?: boolean
}

const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: 'Counter',
    items: [
      { to: '/', text: 'Today', icon: Home },
      { to: '/orders', text: 'Orders', icon: ClipboardList },
      { to: '/customers', text: 'Customers', icon: Users },
      { to: '/payments', text: 'Payments', icon: CreditCard },
    ],
  },
  {
    group: 'Collection',
    items: [
      { to: '/products', text: 'Products', icon: Gem },
      { to: '/inventory', text: 'Inventory', icon: Package },
      { to: '/metal-rates', text: 'Metal rates', icon: Coins },
      { to: '/billing/calculator', text: 'Quick estimate', icon: Calculator },
    ],
  },
  {
    group: 'Shop admin',
    items: [
      { to: '/reports', text: 'Sales reports', icon: LineChart, adminOnly: true },
      { to: '/staff', text: 'Staff', icon: UserCog, adminOnly: true },
      { to: '/notifications', text: 'Notifications', icon: Bell, adminOnly: true },
      { to: '/audit-logs', text: 'Audit log', icon: ShieldCheck, adminOnly: true },
    ],
  },
]

const TICKER: Purity[] = ['K24', 'K22', 'K18', 'PLATINUM_950', 'SILVER_925']
const TICKER_TEXT: Record<Purity, string> = {
  K24: '24K',
  K22: '22K',
  K18: '18K',
  SILVER_925: 'Silver',
  PLATINUM_950: 'Platinum',
}
const rupee = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })

const UNITS = [
  { key: 'g', text: '/g', factor: 1 },
  { key: '10g', text: '/10g', factor: 10 },
  { key: 'kg', text: '/kg', factor: 1000 },
] as const
type Unit = (typeof UNITS)[number]['key']

function readUnit(): Unit {
  try {
    const v = localStorage.getItem('ticker-unit')
    return UNITS.some((u) => u.key === v) ? (v as Unit) : 'g'
  } catch {
    return 'g'
  }
}

/**
 * Live rates in the top bar, the way a showroom displays the day's gold rate: switchable between
 * per gram, per 10 g and per kg, with the time they were set and an amber flag on any rate that is
 * not from today. Clicking a rate opens the rate board.
 */
function RateTicker() {
  const { data, latest, stale } = useCurrentRates()
  const [unit, setUnit] = useState<Unit>(readUnit)
  const u = UNITS.find((x) => x.key === unit) ?? UNITS[0]
  const set = TICKER.flatMap((p) => {
    const r = data?.find((x) => x.purity === p)
    return r ? [[p, r] as const] : []
  })
  if (set.length === 0) return <span className="text-sm text-white/60">Today's rates are not set yet</span>
  const cycle = () => {
    const next = UNITS[(UNITS.indexOf(u) + 1) % UNITS.length].key
    setUnit(next)
    try {
      localStorage.setItem('ticker-unit', next)
    } catch {
      /* a per-viewer convenience only */
    }
  }
  return (
    <div className="flex min-w-0 items-center gap-3">
      <ul className="flex min-w-0 items-center gap-3 overflow-x-auto text-sm scrollbar-none xl:gap-4">
        {set.map(([p, r]) => {
          const old = stale.includes(r)
          return (
            <li key={p} className="shrink-0">
              <NavLink
                to="/metal-rates"
                className="flex items-baseline gap-1.5 rounded-md px-1 py-0.5 transition-colors hover:bg-white/10"
                title={`${label(p)} · set ${dateTime(r.effectiveFrom)}${old ? ' · not updated today' : ''}`}
              >
                <span className="text-white/65">{TICKER_TEXT[p]}</span>
                <span className={`font-brand font-semibold tracking-wide tabular-nums ${old ? 'text-white/70' : 'text-gold-light'}`}>
                  ₹{rupee.format(r.ratePerGram * u.factor)}
                </span>
                {old && <span className="h-1.5 w-1.5 self-center rounded-full bg-[#f0b040]" aria-label="not updated today" />}
              </NavLink>
            </li>
          )
        })}
      </ul>
      <button
        type="button"
        onClick={cycle}
        className="shrink-0 rounded-full border border-white/20 px-2 py-0.5 text-xs text-white/80 transition-colors hover:bg-white/10"
        title="Show rates per gram, per 10 g or per kg"
        aria-label={`Rates shown ${u.text}. Change unit`}
      >
        {u.text}
      </button>
      {latest && (
        <span className={`hidden shrink-0 text-xs 2xl:inline ${stale.length ? 'text-[#f0c070]' : 'text-white/50'}`}>
          {stale.length ? `Not updated today · ${friendlyDateTime(latest)}` : `Updated ${friendlyDateTime(latest)}`}
        </span>
      )}
    </div>
  )
}

export function Layout() {
  const { session, isAdmin, logout } = useAuth()
  const [open, setOpen] = useState(false)
  const location = useLocation()
  const [lastPath, setLastPath] = useState(location.pathname)
  if (lastPath !== location.pathname) {
    setLastPath(location.pathname)
    setOpen(false)
  }

  const initials = (session?.name ?? '')
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')
    .toUpperCase()

  const nav = <SideNav isAdmin={isAdmin} />

  return (
    <div className="min-h-screen">
      {/* Top bar */}
      <header className="sticky top-0 z-30 bg-maroon-velvet print:hidden text-white shadow-[0_8px_24px_-16px_rgba(90,23,25,0.9)]">
        <div className="flex h-16 items-center gap-4 px-4 sm:px-6">
          <button
            className="rounded-full p-2 text-white/85 transition-colors hover:bg-white/10 lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <NavLink to="/" className="group flex shrink-0 items-center gap-2.5">
            <span className="transition-transform duration-500 ease-silk group-hover:rotate-[8deg] group-hover:scale-105">
              <BrandMark />
            </span>
            <span className="font-brand text-lg font-semibold tracking-[0.12em] text-white">Jewellery Shop</span>
          </NavLink>
          {IS_DEMO && <DemoChip className="inline-flex" />}
          <div className="mx-4 hidden h-7 w-px bg-white/15 md:block" />
          <div className="hidden min-w-0 flex-1 md:block">
            <RateTicker />
          </div>
          <div className="ml-auto flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <p className="text-sm leading-tight">{session?.name}</p>
              <p className="text-xs text-white/55">{session && label(session.role)}</p>
            </div>
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gold-sheen font-brand text-sm font-semibold text-maroon-deep">
              {initials}
            </span>
            <button
              onClick={() => logout()}
              className="rounded-full p-2 text-white/75 transition-colors hover:bg-white/10 hover:text-white"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
        <div className="h-[3px] bg-gold-sheen opacity-80" />
      </header>

      <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)] print:block">
        {/* Desktop sidebar */}
        <aside className="sticky top-[67px] hidden print:!hidden h-[calc(100vh-67px)] overflow-y-auto border-r border-line bg-white/70 backdrop-blur-sm lg:block">
          {nav}
        </aside>

        {/* Mobile drawer */}
        {open && (
          <div className="fixed inset-x-0 top-[67px] bottom-0 z-20 animate-fade-in overflow-y-auto bg-paper lg:hidden">
            <div className="border-b border-line px-6 py-3 md:hidden">
              <RateTickerLight />
            </div>
            {nav}
          </div>
        )}

        <main className="min-w-0 px-4 py-8 sm:px-8 lg:px-10 print:p-0">
          <PageTransition pathname={location.pathname}>
            <Outlet />
          </PageTransition>
        </main>
      </div>
    </div>
  )
}

/**
 * Plays one entrance (fade, slight rise, blur clearing) each time the route changes. It animates
 * with the Web Animations API instead of re-keying, so pages are not remounted, and leaves no
 * transform or filter behind once finished (those would trap fixed-position children).
 */
function PageTransition({ pathname, children }: { pathname: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || typeof el.animate !== 'function') return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const a = el.animate(
      [
        { opacity: 0, transform: 'translateY(10px)', filter: 'blur(3px)' },
        { opacity: 1, transform: 'translateY(0)', filter: 'blur(0)' },
      ],
      { duration: 420, easing: 'cubic-bezier(0.22, 0.8, 0.24, 1)' },
    )
    return () => a.cancel()
  }, [pathname])
  return (
    <div ref={ref} className="mx-auto max-w-7xl">
      {children}
    </div>
  )
}

/** Sidebar links with a single maroon pill that glides to whichever link is active. */
function SideNav({ isAdmin }: { isAdmin: boolean }) {
  const navRef = useRef<HTMLElement>(null)
  const pillRef = useRef<HTMLSpanElement>(null)
  const { pathname } = useLocation()

  useLayoutEffect(() => {
    const nav = navRef.current
    const pill = pillRef.current
    if (!nav || !pill) return
    const place = () => {
      const a = nav.querySelector<HTMLElement>('a[aria-current="page"]')
      if (!a) {
        pill.style.opacity = '0'
        delete nav.dataset.pill
        return
      }
      // offsetTop/Left are relative to the nav (the nearest positioned ancestor).
      pill.style.transform = `translate(${a.offsetLeft}px, ${a.offsetTop}px)`
      pill.style.width = `${a.offsetWidth}px`
      pill.style.height = `${a.offsetHeight}px`
      pill.style.opacity = '1'
      nav.dataset.pill = ''
    }
    place()
    // Turn transitions on only after the first placement, so the pill does not fly in from 0,0.
    const raf = requestAnimationFrame(() => {
      pill.dataset.ready = ''
    })
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(place) : null
    ro?.observe(nav)
    return () => {
      cancelAnimationFrame(raf)
      ro?.disconnect()
    }
  }, [pathname, isAdmin])

  return (
    <nav ref={navRef} className="side-nav relative flex flex-col gap-6 px-4 py-6" aria-label="Main">
      <span
        ref={pillRef}
        className="nav-pill pointer-events-none absolute top-0 left-0 rounded-full bg-maroon shadow-[0_6px_14px_-8px_rgba(131,39,41,0.8)]"
        aria-hidden="true"
      />
      {NAV.map((g) => {
        const items = g.items.filter((i) => !i.adminOnly || isAdmin)
        if (items.length === 0) return null
        return (
          <div key={g.group}>
            <p className="px-3 pb-2 font-display text-base italic text-gold">{g.group}</p>
            <ul className="flex flex-col gap-1">
              {items.map((i) => (
                <li key={i.to}>
                  <NavLink
                    to={i.to}
                    end={i.to === '/'}
                    className={({ isActive }) =>
                      `group relative flex items-center gap-3 rounded-full px-3 py-2 text-sm transition-colors duration-300 ${
                        isActive
                          ? 'bg-maroon text-white shadow-[0_6px_14px_-8px_rgba(131,39,41,0.8)]'
                          : 'text-ink/80 hover:bg-maroon-wash hover:text-maroon'
                      }`
                    }
                  >
                    <i.icon
                      className="h-[18px] w-[18px] shrink-0 transition-transform duration-300 ease-silk group-hover:translate-x-0.5 group-hover:-rotate-6 group-aria-[current=page]:text-gold-light"
                      strokeWidth={1.6}
                    />
                    <span className="transition-transform duration-300 ease-silk group-hover:translate-x-0.5">{i.text}</span>
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
      <div className="relative mx-3 rounded-2xl border border-gold/25 bg-gold-wash/60 p-4">
        <p className="font-display text-base font-semibold text-maroon">Online payment desk</p>
        <p className="mt-1 text-xs text-ink-soft">For UPI checkout, when the gateway is switched on.</p>
        <a
          href={`${API_BASE_URL}/gateway.html`}
          target="_blank"
          rel="noreferrer"
          className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-maroon underline-offset-4 hover:underline"
        >
          <ScrollText className="h-3.5 w-3.5" /> Open desk
        </a>
      </div>
    </nav>
  )
}

function RateTickerLight() {
  const { byPurity, stale } = useCurrentRates()
  const shown = (['K24', 'K22', 'SILVER_925'] as Purity[]).filter((p) => byPurity.has(p))
  if (shown.length === 0) return null
  return (
    <p className='flex flex-wrap gap-x-4 gap-y-1 text-sm text-ink-soft'>
      {shown.map((p) => (
        <span key={p}>
          {TICKER_TEXT[p]}{' '}
          <span className='font-brand font-semibold tabular-nums text-maroon'>₹{rupee.format(byPurity.get(p)?.ratePerGram ?? 0)}</span>/g
        </span>
      ))}
      {stale.length > 0 && <span className='text-amber'>Not updated today</span>}
    </p>
  )
}
