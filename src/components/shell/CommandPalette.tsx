import { Gem, Search, UserRound, type LucideIcon } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../../auth/AuthContext'
import { useActiveProducts, useCustomers } from '../../utils/hooks'
import { NAV } from './nav'

interface Hit {
  key: string
  text: string
  note: string
  icon: LucideIcon
  to: string
}

/** Search across pages, customers and products. Opens with Ctrl/⌘ K from anywhere. */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])

  return (
    <dialog
      ref={ref}
      aria-label="Search"
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="modal mx-auto mt-[12vh] w-[calc(100%-2rem)] max-w-xl overflow-hidden rounded-3xl border border-gold/25 bg-surface p-0 text-ink shadow-float backdrop:bg-onyx/55 backdrop:backdrop-blur-xs"
    >
      {open && <Results onClose={onClose} />}
    </dialog>
  )
}

function Results({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate()
  const { isAdmin } = useAuth()
  const customers = useCustomers()
  const products = useActiveProducts()
  const [q, setQ] = useState('')
  const [at, setAt] = useState(0)

  const hits = useMemo<Hit[]>(() => {
    const t = q.trim().toLowerCase()
    const pages = NAV.flatMap((g) => g.items.filter((i) => !i.adminOnly || isAdmin).map((i) => ({ key: i.to, text: i.text, note: g.text, icon: i.icon, to: i.to })))
    if (!t) return pages.slice(0, 7)
    return [
      ...pages.filter((p) => p.text.toLowerCase().includes(t)).slice(0, 5),
      ...(customers.data ?? [])
        .filter((c) => c.name.toLowerCase().includes(t) || c.phone.includes(t))
        .slice(0, 5)
        .map((c) => ({ key: `c${c.id}`, text: c.name, note: c.phone, icon: UserRound, to: `/customers/${c.id}` })),
      ...(products.data ?? [])
        .filter((p) => p.name.toLowerCase().includes(t) || p.sku.toLowerCase().includes(t))
        .slice(0, 5)
        .map((p) => ({ key: `p${p.id}`, text: p.name, note: p.sku, icon: Gem, to: `/collections?product=${p.id}` })),
    ]
  }, [q, isAdmin, customers.data, products.data])

  const go = (hit?: Hit) => {
    if (!hit) return
    onClose()
    navigate(hit.to)
  }

  return (
    <>
      <div className="flex items-center gap-3 border-b border-line px-5">
        <Search className="h-4 w-4 text-ink-soft" aria-hidden="true" />
        <input
          autoFocus
          value={q}
          onChange={(e) => {
            setQ(e.target.value)
            setAt(0)
          }}
          onKeyDown={(e) => {
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setAt((i) => Math.min(i + 1, hits.length - 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setAt((i) => Math.max(i - 1, 0))
            } else if (e.key === 'Enter') go(hits[at])
          }}
          placeholder="Search pages, customers or products"
          aria-label="Search pages, customers or products"
          className="w-full bg-transparent py-4 text-base outline-none placeholder:text-ink-soft/70"
        />
      </div>
      {hits.length === 0 ? (
        <p className="px-5 py-8 text-center text-sm text-ink-soft">Nothing matches “{q}”. Try a name, phone number or SKU.</p>
      ) : (
        <ul className="max-h-[50vh] overflow-y-auto p-2">
          {hits.map((h, i) => (
            <li key={h.key}>
              <button
                type="button"
                onClick={() => go(h)}
                onMouseEnter={() => setAt(i)}
                className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm ${i === at ? 'bg-brand-wash text-brand' : ''}`}
              >
                <h.icon className="h-4 w-4 shrink-0 text-gold" strokeWidth={1.7} aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">{h.text}</span>
                <span className="text-xs text-ink-soft">{h.note}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
