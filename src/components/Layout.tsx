import { useQuery } from '@tanstack/react-query'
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
import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { metalRatesApi } from '../api/catalog'
import { API_BASE_URL } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { label, type Purity } from '../types/enums'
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
      { to: '/billing/calculator', text: 'Bill calculator', icon: Calculator },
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

const TICKER: Purity[] = ['K24', 'K22', 'K18', 'SILVER_925', 'PLATINUM_950']
const rupee = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })

/** Live per-gram rates in the top bar, the way a showroom displays the day's gold rate. */
function RateTicker() {
  const { data } = useQuery({ queryKey: ['metal-rates', 'current'], queryFn: metalRatesApi.currentAll })
  const set = TICKER.map((p) => [p, data?.find((r) => r.purity === p)] as const).filter(([, r]) => r)
  if (set.length === 0) return <span className="text-sm text-white/60">Today's rates are not set yet</span>
  return (
    <ul className="flex items-center gap-5 overflow-x-auto text-sm [scrollbar-width:none]">
      {set.map(([p, r]) => (
        <li key={p} className="flex shrink-0 items-baseline gap-1.5">
          <span className="text-white/65">{label(p)}</span>
          <span className="font-brand font-semibold tracking-wide text-gold-light">₹{rupee.format(r!.ratePerGram)}</span>
          <span className="text-xs text-white/45">/g</span>
        </li>
      ))}
    </ul>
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

  const nav = (
    <nav className="flex flex-col gap-6 px-4 py-6" aria-label="Main">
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
                      `flex items-center gap-3 rounded-full px-3 py-2 text-sm transition-colors ${
                        isActive
                          ? 'bg-maroon text-white shadow-[0_6px_14px_-8px_rgba(131,39,41,0.8)]'
                          : 'text-ink/80 hover:bg-maroon-wash hover:text-maroon'
                      }`
                    }
                  >
                    <i.icon className="h-[18px] w-[18px] shrink-0" strokeWidth={1.6} />
                    {i.text}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
      <div className="mx-3 rounded-2xl border border-gold/25 bg-gold-wash/60 p-4">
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

  return (
    <div className="min-h-screen">
      {/* Top bar */}
      <header className="sticky top-0 z-30 bg-maroon-velvet text-white shadow-[0_8px_24px_-16px_rgba(90,23,25,0.9)]">
        <div className="flex h-16 items-center gap-4 px-4 sm:px-6">
          <button
            className="rounded-full p-2 text-white/85 hover:bg-white/10 lg:hidden"
            onClick={() => setOpen((v) => !v)}
            aria-expanded={open}
            aria-label={open ? 'Close menu' : 'Open menu'}
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
          <NavLink to="/" className="flex shrink-0 items-center gap-2.5">
            <BrandMark />
            <span className="font-brand text-lg font-semibold tracking-[0.12em] text-white">Jewellery Shop</span>
          </NavLink>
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
              className="rounded-full p-2 text-white/75 hover:bg-white/10 hover:text-white"
              aria-label="Sign out"
              title="Sign out"
            >
              <LogOut className="h-[18px] w-[18px]" />
            </button>
          </div>
        </div>
        <div className="h-[3px] bg-gold-sheen opacity-80" />
      </header>

      <div className="lg:grid lg:grid-cols-[16rem_minmax(0,1fr)]">
        {/* Desktop sidebar */}
        <aside className="sticky top-[67px] hidden h-[calc(100vh-67px)] overflow-y-auto border-r border-line bg-white/70 backdrop-blur lg:block">
          {nav}
        </aside>

        {/* Mobile drawer */}
        {open && (
          <div className="fixed inset-x-0 top-[67px] bottom-0 z-20 overflow-y-auto bg-paper lg:hidden">
            <div className="border-b border-line px-6 py-3 md:hidden">
              <RateTickerLight />
            </div>
            {nav}
          </div>
        )}

        <main className="min-w-0 px-4 py-8 sm:px-8 lg:px-10">
          <div className="mx-auto max-w-7xl">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  )
}

function RateTickerLight() {
  const { data } = useQuery({ queryKey: ['metal-rates', 'current'], queryFn: metalRatesApi.currentAll })
  const r22 = data?.find((r) => r.purity === 'K22')
  const r24 = data?.find((r) => r.purity === 'K24')
  if (!r22 && !r24) return null
  return (
    <p className="text-sm text-ink-soft">
      {r24 && (
        <>
          24K <span className="font-brand font-semibold text-maroon">₹{rupee.format(r24.ratePerGram)}</span>/g{'  '}
        </>
      )}
      {r22 && (
        <>
          22K <span className="font-brand font-semibold text-maroon">₹{rupee.format(r22.ratePerGram)}</span>/g
        </>
      )}
    </p>
  )
}
