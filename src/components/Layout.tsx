import { useState } from 'react'
import { NavLink, Outlet, useLocation } from 'react-router-dom'
import { API_BASE_URL } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { label } from '../types/enums'

interface NavItem {
  to: string
  text: string
  adminOnly?: boolean
}

const NAV: { group: string; items: NavItem[] }[] = [
  {
    group: 'Counter',
    items: [
      { to: '/', text: 'Today' },
      { to: '/orders', text: 'Orders' },
      { to: '/customers', text: 'Customers' },
      { to: '/payments', text: 'Payments' },
    ],
  },
  {
    group: 'Stock',
    items: [
      { to: '/metal-rates', text: 'Metal rates' },
      { to: '/products', text: 'Products' },
      { to: '/inventory', text: 'Inventory' },
    ],
  },
  {
    group: 'Tools',
    items: [{ to: '/billing/calculator', text: 'Bill calculator' }],
  },
  {
    group: 'Shop admin',
    items: [
      { to: '/reports', text: 'Sales reports', adminOnly: true },
      { to: '/staff', text: 'Staff', adminOnly: true },
      { to: '/notifications', text: 'Notifications', adminOnly: true },
      { to: '/audit-logs', text: 'Audit log', adminOnly: true },
    ],
  },
]

function Mark() {
  return (
    <svg viewBox="0 0 32 32" className="h-8 w-8 shrink-0" aria-hidden="true">
      <path d="M16 6l8 7-8 13-8-13z" fill="none" stroke="#D9B65C" strokeWidth="1.6" strokeLinejoin="round" />
      <path d="M8 13h16M12.5 13L16 26l3.5-13M12.5 13L16 6l3.5 7" fill="none" stroke="#D9B65C" strokeWidth="1" />
    </svg>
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

  const nav = (
    <nav className="flex flex-col gap-5 px-3 py-4" aria-label="Main">
      {NAV.map((g) => {
        const items = g.items.filter((i) => !i.adminOnly || isAdmin)
        if (items.length === 0) return null
        return (
          <div key={g.group}>
            <p className="px-3 pb-1.5 text-xs text-white/45">{g.group}</p>
            <ul className="flex flex-col gap-0.5">
              {items.map((i) => (
                <li key={i.to}>
                  <NavLink
                    to={i.to}
                    end={i.to === '/'}
                    className={({ isActive }) =>
                      `relative block rounded-md px-3 py-1.5 text-sm transition-colors ${
                        isActive
                          ? 'bg-white/10 text-white before:absolute before:top-1.5 before:bottom-1.5 before:left-0 before:w-0.5 before:rounded-full before:bg-gold-light'
                          : 'text-white/75 hover:bg-white/5 hover:text-white'
                      }`
                    }
                  >
                    {i.text}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        )
      })}
      <div>
        <p className="px-3 pb-1.5 text-xs text-white/45">Payment desk</p>
        <a
          href={`${API_BASE_URL}/gateway.html`}
          target="_blank"
          rel="noreferrer"
          className="block rounded-md px-3 py-1.5 text-sm text-white/75 hover:bg-white/5 hover:text-white"
        >
          Online payment desk
          <span className="block text-xs text-white/40">Opens if the UPI gateway is switched on</span>
        </a>
      </div>
    </nav>
  )

  const userBox = session && (
    <div className="border-t border-white/10 px-5 py-4">
      <p className="truncate text-sm text-white">{session.name}</p>
      <p className="truncate text-xs text-white/50">
        {label(session.role)} · {session.email}
      </p>
      <button
        className="mt-3 text-xs text-gold-light underline-offset-4 hover:underline"
        onClick={() => logout()}
      >
        Sign out
      </button>
    </div>
  )

  return (
    <div className="min-h-screen lg:grid lg:grid-cols-[15rem_1fr]">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-screen flex-col bg-velvet lg:flex">
        <div className="flex items-center gap-2.5 px-5 pt-5 pb-2">
          <Mark />
          <span className="font-display text-xl leading-tight text-white">Jewellery Shop</span>
        </div>
        <div className="flex-1 overflow-y-auto">{nav}</div>
        {userBox}
      </aside>

      {/* Mobile top bar */}
      <div className="sticky top-0 z-30 flex items-center justify-between bg-velvet px-4 py-3 lg:hidden">
        <div className="flex items-center gap-2">
          <Mark />
          <span className="font-display text-lg text-white">Jewellery Shop</span>
        </div>
        <button
          className="rounded-md px-3 py-1.5 text-sm text-white ring-1 ring-white/25"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
        >
          {open ? 'Close' : 'Menu'}
        </button>
      </div>
      {open && (
        <div className="fixed inset-x-0 top-[56px] bottom-0 z-20 flex flex-col overflow-y-auto bg-velvet lg:hidden">
          {nav}
          {userBox}
        </div>
      )}

      <main className="min-w-0 px-4 py-6 sm:px-8 sm:py-8">
        <div className="mx-auto max-w-7xl">
          <Outlet />
        </div>
      </main>
    </div>
  )
}
