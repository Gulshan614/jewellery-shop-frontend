import { AnimatePresence, motion, MotionConfig } from 'framer-motion'
import { ClipboardList, LayoutDashboard, Menu, ScanBarcode, Users } from 'lucide-react'
import { Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { NavLink, Outlet, useLocation, useNavigationType } from 'react-router-dom'
import { useUi } from '../stores/ui'
import { useAlerts } from '../utils/alerts'
import { AppearanceDrawer } from './appearance/AppearanceDrawer'
import { CommandPalette } from './shell/CommandPalette'
import { DiamondMark } from './shell/DiamondMark'
import { PageBoundary } from './PageBoundary'
import { NotificationDrawer } from './shell/NotificationDrawer'
import { Sidebar } from './shell/Sidebar'
import { Topbar } from './shell/Topbar'
import { Spinner } from './ui'

const BOTTOM = [
  { to: '/', text: 'Home', icon: LayoutDashboard },
  { to: '/orders', text: 'Orders', icon: ClipboardList },
  { to: '/pos', text: 'Sell', icon: ScanBarcode },
  { to: '/customers', text: 'Customers', icon: Users },
] as const

export function Layout() {
  const collapsed = useUi((s) => s.collapsed)
  const alerts = useAlerts()
  const [drawer, setDrawer] = useState(false)
  const [search, setSearch] = useState(false)
  const [bell, setBell] = useState(false)
  const [paint, setPaint] = useState(false)
  const { pathname } = useLocation()
  const [lastPath, setLastPath] = useState(pathname)
  if (lastPath !== pathname) {
    setLastPath(pathname)
    setDrawer(false)
  }

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault()
        setSearch(true)
      } else if (e.key === 'Escape') setDrawer(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])
  const closeDrawer = useCallback(() => setDrawer(false), [])
  const closeBell = useCallback(() => setBell(false), [])
  const closePaint = useCallback(() => setPaint(false), [])
  const closeSearch = useCallback(() => setSearch(false), [])

  return (
    <MotionConfig reducedMotion="user">
      <Intro />
      <div className="app-ground" aria-hidden="true" />
      <div className="min-h-screen lg:flex print:block">
        {/* The sidebar floats; the empty column beside the page keeps its place. */}
        <div className={`hidden shrink-0 transition-[width] duration-300 ease-silk lg:block print:!hidden ${collapsed ? 'w-[5.125rem]' : 'w-[16.125rem]'}`} />
        {/* layoutScroll on a fixed element keeps the active-link highlight from jumping when the page scrolls. */}
        <motion.div
          layoutScroll
          className={`fixed inset-y-3.5 left-3.5 z-20 hidden transition-[width] duration-300 ease-silk lg:block print:!hidden ${collapsed ? 'w-[4.25rem]' : 'w-[15.25rem]'}`}
        >
          <Sidebar compact={collapsed} />
        </motion.div>

        <AnimatePresence>
          {drawer && (
            <motion.div key="scrim" className="fixed inset-0 z-40 bg-onyx/50 lg:hidden" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setDrawer(false)} />
          )}
          {drawer && (
            <motion.div
              key="drawer"
              layoutScroll
              className="fixed inset-y-3 left-3 z-50 w-72 max-w-[calc(100vw-1.5rem)] lg:hidden"
              initial={{ x: '-108%' }}
              animate={{ x: 0 }}
              exit={{ x: '-108%' }}
              transition={{ duration: 0.32, ease: [0.22, 0.8, 0.24, 1] }}
            >
              <Sidebar drawer onNavigate={closeDrawer} />
            </motion.div>
          )}
        </AnimatePresence>

        <div className="min-w-0 flex-1">
          <Topbar alerts={alerts.length} onMenu={() => setDrawer(true)} onSearch={() => setSearch(true)} onAlerts={() => setBell(true)} onAppearance={() => setPaint(true)} />
          <main className={`px-4 pb-28 lg:pb-10 print:p-0 ${pathname === '/' ? 'pt-1' : 'pt-5 lg:px-7'}`}>
            <PageTransition pathname={pathname}>
              <PageBoundary resetKey={pathname}>
                <Suspense fallback={<Spinner />}>
                  <Outlet />
                </Suspense>
              </PageBoundary>
            </PageTransition>
          </main>
        </div>
      </div>

      <nav aria-label="Quick navigation" className="fixed inset-x-3 bottom-3 z-30 flex rounded-2xl bg-[var(--side-2)] p-1.5 text-[var(--side-text)] shadow-float ring-1 ring-gold-bright/25 lg:hidden print:hidden">
        {BOTTOM.map((b) => (
          <NavLink
            key={b.to}
            to={b.to}
            end={b.to === '/'}
            className={({ isActive }) => `flex flex-1 flex-col items-center gap-1 rounded-xl py-2 text-[0.7rem] ${isActive ? 'aur-active font-semibold text-[var(--on-active)]' : ''}`}
          >
            <b.icon className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
            {b.text}
          </NavLink>
        ))}
        <button type="button" onClick={() => setDrawer(true)} className="flex flex-1 flex-col items-center gap-1 rounded-xl py-2 text-[0.7rem]">
          <Menu className="h-5 w-5" strokeWidth={1.6} aria-hidden="true" />
          More
        </button>
      </nav>

      <CommandPalette open={search} onClose={closeSearch} />
      <AppearanceDrawer open={paint} onClose={closePaint} />
      <NotificationDrawer open={bell} alerts={alerts} onClose={closeBell} />
    </MotionConfig>
  )
}

/** The diamond draws itself over a velvet field, once per browser session. */
function Intro() {
  const [show, setShow] = useState(() => {
    try {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false
      return !sessionStorage.getItem('aurelle.intro')
    } catch {
      return false
    }
  })
  useEffect(() => {
    if (!show) return
    const t = window.setTimeout(() => {
      setShow(false)
      try {
        sessionStorage.setItem('aurelle.intro', '1')
      } catch {
        // Storage blocked: the intro simply plays again next time.
      }
    }, 1550)
    return () => window.clearTimeout(t)
  }, [show])
  return (
    <AnimatePresence>
      {show && (
        <motion.div
          className="fixed inset-0 z-[60] flex flex-col items-center justify-center gap-5 bg-[var(--side-2)] text-[var(--side-gold)]"
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45 }}
          onClick={() => setShow(false)}
          aria-hidden="true"
        >
          <DiamondMark className="h-28 w-32" duration={0.5} />
          <motion.span className="font-logo text-4xl tracking-[0.2em]" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.35, duration: 0.5 }}>
            AURÉLLE
          </motion.span>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/**
 * Starts each new page at the top and plays one entrance. It animates with the Web Animations API instead
 * of re-keying, so pages are not remounted, and leaves no transform behind once finished (that
 * would trap fixed-position children).
 */
function PageTransition({ pathname, children }: { pathname: string; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const last = useRef(pathname)
  const arrival = useNavigationType()
  useLayoutEffect(() => {
    if (last.current === pathname) return
    last.current = pathname
    // Back and forward keep the browser's own remembered position.
    if (arrival !== 'POP') window.scrollTo(0, 0)
  }, [pathname, arrival])
  useLayoutEffect(() => {
    const el = ref.current
    if (!el || typeof el.animate !== 'function') return
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return
    const a = el.animate(
      [
        { opacity: 0, transform: 'translateY(10px)' },
        { opacity: 1, transform: 'translateY(0)' },
      ],
      { duration: 400, easing: 'cubic-bezier(0.22, 0.8, 0.24, 1)' },
    )
    return () => a.cancel()
  }, [pathname])
  return (
    <div ref={ref} className={pathname === '/' ? undefined : 'max-w-[110rem]'}>
      {children}
    </div>
  )
}
