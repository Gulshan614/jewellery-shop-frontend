import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, ChevronLeft, ChevronRight, LogOut } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { useUi } from '../../stores/ui'
import { label } from '../../types/enums'
import { DiamondMark } from './DiamondMark'
import { NAV, type NavLeaf } from './nav'

const EASE = [0.22, 0.8, 0.24, 1] as const

function isOn(path: string, item: NavLeaf) {
  return item.to === '/' ? path === '/' : path === item.to || path.startsWith(item.to + '/')
}

/** Floating navigation with silk at its foot. `compact` shows icons only; the drawer on small screens never is. */
export function Sidebar({ compact = false, drawer = false, onNavigate }: { compact?: boolean; drawer?: boolean; onNavigate?: () => void }) {
  const { session, isAdmin, logout } = useAuth()
  const { pathname } = useLocation()
  const toggle = useUi((s) => s.toggleSidebar)
  const [closed, setClosed] = useState<Record<string, boolean>>({})
  const nav = useRef<HTMLElement>(null)
  const initials = (session?.name ?? '')
    .split(' ')
    .map((w) => w[0])
    .slice(0, 2)
    .join('')

  // Keep the current page's link in sight when the list is longer than the screen.
  useEffect(() => {
    const box = nav.current
    const link = box?.querySelector<HTMLElement>('a[aria-current="page"]')
    if (!box || !link) return
    const top = link.getBoundingClientRect().top - box.getBoundingClientRect().top + box.scrollTop
    if (top < box.scrollTop + 12 || top + link.offsetHeight > box.scrollTop + box.clientHeight - 28) box.scrollTo({ top: top - box.clientHeight / 2 })
  }, [pathname, compact])

  return (
    <div className="aur-side flex h-full flex-col">
      <div className={`flex items-center pt-5 pb-3.5 [@media(max-height:700px)]:pt-4 [@media(max-height:700px)]:pb-3 ${compact ? 'flex-col gap-3 px-2' : 'gap-1 pr-3 pl-5'}`}>
        <NavLink to="/" onClick={onNavigate} className="flex min-w-0 flex-1 items-center gap-2" aria-label="AURÉLLE dashboard">
          <DiamondMark className="h-[1.95rem] w-9 shrink-0" />
          {!compact && <span className="font-logo text-[1.56rem] leading-none font-semibold tracking-[0.12em] text-[var(--side-gold)]">AURÉLLE</span>}
        </NavLink>
        {!drawer && (
          <button
            type="button"
            onClick={toggle}
            className="rounded-full p-1.5 text-[var(--side-gold)] transition-colors duration-200 hover:bg-[color-mix(in_srgb,var(--side-text)_12%,transparent)]"
            aria-label={compact ? 'Expand menu' : 'Collapse menu'}
            title={compact ? 'Expand menu' : 'Collapse menu'}
          >
            {compact ? <ChevronRight className="h-[1.15rem] w-[1.15rem]" /> : <ChevronLeft className="h-[1.15rem] w-[1.15rem]" />}
          </button>
        )}
      </div>
      <div className="aur-rule mx-4" />

      <motion.nav
        ref={nav}
        layoutScroll
        aria-label="Main"
        className="scrollbar-none min-h-0 flex-1 overflow-x-hidden overflow-y-auto px-2.5 pt-3 pb-6 mask-[linear-gradient(to_bottom,transparent,black_0.75rem,black_calc(100%-var(--fade)),transparent)] [--fade:1.75rem] [@media(max-height:700px)]:pt-2 [@media(max-height:700px)]:pb-4 [@media(max-height:700px)]:[--fade:0.9rem]"
      >
        {NAV.map((g, gi) => {
          const items = g.items.filter((i) => !i.adminOnly || isAdmin)
          if (!items.length) return null
          const open = compact || !closed[g.id]
          return (
            <div key={g.id}>
              {gi > 0 && <div className="mx-2 my-2 h-px bg-[linear-gradient(90deg,transparent,color-mix(in_srgb,var(--side-text)_20%,transparent)_20%_70%,transparent)]" />}
              {!compact && (
                <button
                  type="button"
                  aria-expanded={open}
                  onClick={() => setClosed((c) => ({ ...c, [g.id]: !c[g.id] }))}
                  className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-[0.8rem] leading-5 tracking-[0.26em] text-[var(--side-gold)] uppercase [@media(max-height:700px)]:py-1.5"
                >
                  {g.text}
                  <ChevronDown className={`h-4 w-4 shrink-0 transition-transform duration-250 ease-silk ${open ? '' : '-rotate-90'}`} aria-hidden="true" />
                </button>
              )}
              <AnimatePresence initial={false}>
                {open && (
                  <motion.ul
                    initial={{ height: 0, opacity: 0 }}
                    animate={{ height: 'auto', opacity: 1 }}
                    exit={{ height: 0, opacity: 0 }}
                    transition={{ duration: 0.25, ease: EASE }}
                    className="overflow-hidden py-0.5"
                  >
                    {items.map((i) => {
                      const on = isOn(pathname, i)
                      return (
                        <li key={i.to}>
                          <NavLink
                            to={i.to}
                            onClick={onNavigate}
                            title={compact ? i.text : undefined}
                            aria-label={compact ? i.text : undefined}
                            className={`group relative flex items-center rounded-xl py-2.5 text-[0.94rem] leading-5 tracking-[-0.01em] transition-colors duration-180 [@media(max-height:700px)]:py-2 ${compact ? 'justify-center' : 'px-3'} ${
                              on ? 'font-semibold text-[var(--on-active)]' : 'text-[var(--side-text)] hover:bg-[color-mix(in_srgb,var(--side-text)_8%,transparent)]'
                            }`}
                          >
                            {on && (
                              <motion.span
                                layoutId={drawer ? 'nav-active-drawer' : 'nav-active'}
                                transition={{ duration: 0.25, ease: EASE }}
                                className="aur-active absolute inset-0 rounded-xl"
                                aria-hidden="true"
                              />
                            )}
                            <i.icon
                              className={`relative h-5 w-5 shrink-0 transition duration-180 group-hover:scale-110 ${on ? '' : 'text-[var(--side-icon)] group-hover:drop-shadow-[0_0_5px_color-mix(in_srgb,var(--side-gold)_65%,transparent)]'}`}
                              strokeWidth={1.6}
                              aria-hidden="true"
                            />
                            {!compact && <span className="relative ml-3.5 min-w-0 flex-1 truncate">{i.text}</span>}
                            {!compact && i.demo && <span className={`relative ml-1 text-[0.64rem] font-normal tracking-normal ${on ? '' : 'text-[var(--side-soft)]'}`}>Demo</span>}
                          </NavLink>
                        </li>
                      )
                    })}
                  </motion.ul>
                )}
              </AnimatePresence>
            </div>
          )
        })}
      </motion.nav>

      <div className="aur-silk" aria-hidden="true" />
      <div className="aur-rule mx-4" />
      <div className={`relative flex items-center py-3.5 ${compact ? 'flex-col gap-1.5' : 'gap-2 pr-3 pl-3.5'}`}>
        <span className="aur-fold" aria-hidden="true" />
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-gold-sheen text-[0.8rem] font-semibold text-[var(--on-gold)] shadow-[0_2px_6px_rgb(0_0_0/0.3)]" title={session?.name}>
          {initials}
        </span>
        {!compact && (
          <span className="min-w-0 flex-1 leading-tight">
            <span className="block truncate text-[0.82rem] tracking-[-0.015em]" title={session?.name}>
              {session?.name}
            </span>
            <span className="block text-[0.76rem] text-[var(--side-soft)]">{session && label(session.role)}</span>
          </span>
        )}
        <button
          type="button"
          onClick={() => logout()}
          aria-label="Sign out"
          title="Sign out"
          className={`flex shrink-0 items-center gap-1.5 text-[0.78rem] whitespace-nowrap text-[var(--side-text)] transition-colors duration-180 hover:text-[var(--side-gold)] ${
            compact ? 'rounded-full p-2' : 'border-l border-[color-mix(in_srgb,var(--side-gold)_50%,transparent)] py-1.5 pl-2'
          }`}
        >
          <LogOut className="h-4 w-4 text-[var(--side-gold)]" strokeWidth={1.7} aria-hidden="true" />
          {!compact && 'Sign out'}
        </button>
      </div>
    </div>
  )
}
