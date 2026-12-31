import { AnimatePresence, motion } from 'framer-motion'
import { Bell, Check, FlaskConical, Menu, Palette, Plus, Search, Store } from 'lucide-react'
import { Fragment, useEffect, useRef, useState } from 'react'
import { Link, NavLink } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { IS_DEMO } from '../../demo/flag'
import { useSettings } from '../../stores/settings'
import { shownLook, useUi } from '../../stores/ui'
import type { Purity } from '../../types/enums'
import { useCurrentRates } from '../../utils/hooks'

const TICKER: [Purity, string][] = [
  ['K24', '24K'],
  ['K22', '22K'],
  ['K18', '18K'],
  ['SILVER_925', 'Silver'],
  ['PLATINUM_950', 'Platinum'],
]
const rupee = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 })

function greeting(h: number) {
  return h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening'
}

function useNow() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = window.setInterval(() => setNow(new Date()), 15_000)
    return () => window.clearInterval(t)
  }, [])
  return now
}

function useScrolled() {
  const [scrolled, set] = useState(false)
  useEffect(() => {
    // Folds a little later than it unfolds, so it cannot flicker in between.
    const on = () => set((folded) => window.scrollY > (folded ? 6 : 24))
    on()
    window.addEventListener('scroll', on, { passive: true })
    return () => window.removeEventListener('scroll', on)
  }, [])
  return scrolled
}

const ROUND = 'aur-pearl relative flex h-10 w-10 shrink-0 items-center justify-center rounded-full'

interface Props {
  alerts: number
  onMenu: () => void
  onSearch: () => void
  onAlerts: () => void
  onAppearance: () => void
}

export function Topbar({ alerts, onMenu, onSearch, onAlerts, onAppearance }: Props) {
  const { session } = useAuth()
  const now = useNow()
  const scrolled = useScrolled()
  const solid = useUi((s) => shownLook(s).sync || shownLook(s).header !== 'blend')

  return (
    <header data-scrolled={scrolled ? '' : undefined} data-solid={solid ? '' : undefined} className="aur-head sticky z-30 print:hidden">
      {!solid && (
        <div className="aur-cloth" aria-hidden="true">
          <div className="app-ground" />
        </div>
      )}
      <div className={`aur-line flex items-center gap-2 px-4 sm:gap-3 ${solid ? 'pt-3' : 'pt-3.5'}`}>
        <button type="button" onClick={onMenu} className={`${ROUND} lg:hidden`} aria-label="Open menu">
          <Menu className="h-[18px] w-[18px]" />
        </button>
        <div className="relative min-w-0 flex-1 lg:pl-3">
          <div className="aur-hello" aria-hidden={scrolled}>
            <p className="truncate font-display text-[clamp(1.2rem,2.2vw,1.95rem)] leading-[1.15] font-semibold text-brand max-[385px]:text-[1.06rem]">
              {greeting(now.getHours())}, {session?.name.split(' ')[0]}
            </p>
            <p className="mt-0.5 truncate text-[0.75rem] text-ink-soft max-[385px]:text-[0.69rem] sm:text-[0.8rem] lg:text-[0.88rem]">
              {now.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long' })}, {now.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })}
            </p>
          </div>
          <Rates line hidden={!scrolled} />
        </div>

        <button
          type="button"
          onClick={onSearch}
          aria-label="Search"
          title="Search (Ctrl K)"
          className="aur-pearl aur-search flex h-10 w-10 shrink-0 items-center justify-center gap-2.5 rounded-full text-[0.94rem] md:w-32 md:justify-start md:px-4 lg:w-44 xl:w-[14.25rem]"
        >
          <Search className="h-[1.05rem] w-[1.05rem] shrink-0" strokeWidth={2} aria-hidden="true" />
          <span className="hidden flex-1 text-left md:inline">Search</span>
        </button>
        <BranchMenu />
        <span className="aur-tick hidden sm:block" aria-hidden="true" />
        <button type="button" onClick={onAppearance} className="aur-pearl hidden h-10 w-10 shrink-0 items-center justify-center rounded-full sm:flex" aria-label="Customise appearance" title="Customise appearance">
          <Palette className="h-[1.15rem] w-[1.15rem] text-gold" strokeWidth={1.9} />
        </button>
        <span className="aur-tick hidden sm:block" aria-hidden="true" />
        <button type="button" onClick={onAlerts} className={ROUND} aria-label={`Needs attention, ${alerts} items`} title="Needs attention">
          <Bell className="h-[1.15rem] w-[1.15rem]" strokeWidth={1.9} />
          {alerts > 0 && (
            <motion.span
              key={alerts}
              initial={{ scale: 0.6 }}
              animate={{ scale: 1 }}
              className="absolute -top-1.5 -right-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-solid px-1 text-[0.68rem] font-semibold"
            >
              {alerts}
            </motion.span>
          )}
        </button>
        <Link to="/pos" className="btn aur-sale btn-primary hidden h-[2.65rem] shrink-0 px-5 text-[1rem] sm:inline-flex xl:px-6">
          <Plus className="h-[1.15rem] w-[1.15rem]" strokeWidth={1.8} aria-hidden="true" /> New sale
        </Link>
      </div>
      <Rates hidden={scrolled} />
    </header>
  )
}

/** Only shown once Settings holds more than one branch. */
function BranchMenu() {
  const { branches, branch, save } = useSettings()
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const onDown = (e: PointerEvent) => !ref.current?.contains(e.target as Node) && setOpen(false)
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false)
    document.addEventListener('pointerdown', onDown)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onDown)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])
  if (branches.length < 2) return null
  return (
    <div ref={ref} className="relative hidden md:block">
      <button type="button" aria-expanded={open} aria-label={`Branch: ${branch}`} title={`Branch: ${branch}`} onClick={() => setOpen((v) => !v)} className={ROUND}>
        <Store className="h-[1.1rem] w-[1.1rem] text-gold" strokeWidth={1.8} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -4, scale: 0.98 }}
            transition={{ duration: 0.18 }}
            className="on-page absolute right-0 z-40 mt-2 w-68 origin-top-right rounded-2xl border border-gold-bright/30 bg-surface p-2 shadow-float"
          >
            {branches.map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => {
                  save({ branch: b })
                  setOpen(false)
                }}
                className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-sm hover:bg-gold-wash/60"
              >
                {b}
                {b === branch && <Check className="h-4 w-4 text-gold" />}
              </button>
            ))}
            <p className="px-3 pt-1 pb-2 text-xs text-ink-soft">A label on this device only. Sales data is not split by branch yet.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}

/**
 * Today's per-gram rates; an amber dot marks any rate not set today. `line` is the shorter form that
 * takes the greeting's place once the page scrolls. Only one of the two can be reached at a time.
 */
function Rates({ line = false, hidden }: { line?: boolean; hidden: boolean }) {
  const { byPurity, stale } = useCurrentRates()
  const set = TICKER.flatMap(([p, text]) => {
    const r = byPurity.get(p)
    return r ? [{ p, text, r }] : []
  })
  return (
    <div
      inert={hidden}
      className={line ? 'aur-rates-line absolute inset-0 flex items-center gap-4 lg:left-3' : 'aur-rates flex h-(--rates) items-center gap-4 px-4 pt-2 pb-2.5 lg:gap-6 lg:pl-7 min-[1340px]:gap-8'}
    >
      {IS_DEMO && (
        <span
          title="No backend is connected. Everything shown is sample data kept in this browser tab."
          className={`on-page aur-chip shrink-0 items-center gap-1.5 rounded-full px-3 py-1 text-xs whitespace-nowrap lg:text-[0.84rem] ${line ? 'hidden sm:flex' : 'flex'}`}
        >
          <FlaskConical className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
          {line ? (
            'Demo'
          ) : (
            <>
              <span className="sm:hidden">Demo</span>
              <span className="hidden sm:inline">Demo mode: sample data</span>
            </>
          )}
        </span>
      )}
      <NavLink to="/metal-rates" className={`scrollbar-none flex min-w-0 items-center gap-3 overflow-x-auto text-[0.86rem] lg:text-[0.92rem] ${line ? 'flex-1 mask-[linear-gradient(90deg,#000_calc(100%-0.75rem),transparent)] lg:gap-[0.9rem]' : 'lg:gap-4 min-[1340px]:gap-6'}`} aria-label="Metal rates per gram">
        {set.length === 0 && <span className="text-ink-soft">Today's metal rates are not set yet</span>}
        {set.map(({ p, text, r }, i) => (
          <Fragment key={p}>
            <span className="flex shrink-0 items-center gap-2.5">
              <span>{text}</span>
              <span className="font-semibold tabular-nums">₹{rupee.format(r.ratePerGram)}</span>
              {stale.includes(r) && <span className="h-1.5 w-1.5 rounded-full bg-amber" title="Not updated today" />}
            </span>
            <span className={`aur-tick ${line && i === set.length - 1 ? 'max-2xl:hidden' : ''}`} aria-hidden="true" />
          </Fragment>
        ))}
        {set.length > 0 && <span className={`shrink-0 text-ink-soft ${line ? 'max-2xl:hidden' : ''}`}>per gram</span>}
      </NavLink>
    </div>
  )
}
