import { AnimatePresence, motion } from 'framer-motion'
import { X } from 'lucide-react'
import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import type { Alert } from '../../utils/alerts'
import { EmptyState } from '../ui'

/** Slide-in list of what needs attention, grouped by kind. */
export function NotificationDrawer({ open, alerts, onClose }: { open: boolean; alerts: Alert[]; onClose: () => void }) {
  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])
  const kinds = [...new Set(alerts.map((a) => a.kind))]

  return (
    <AnimatePresence>
      {open && (
        <motion.div key="scrim" className="fixed inset-0 z-40 bg-onyx/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} onClick={onClose} />
      )}
      {open && (
        <motion.aside
          key="drawer"
          role="dialog"
          aria-modal="true"
          aria-label="Needs attention"
          className="fixed inset-y-3 right-3 z-50 flex w-[min(25rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-3xl border border-gold/20 bg-surface shadow-float"
          initial={{ x: '105%' }}
          animate={{ x: 0 }}
          exit={{ x: '105%' }}
          transition={{ duration: 0.34, ease: [0.22, 0.8, 0.24, 1] }}
        >
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="text-xl text-brand">Needs attention</h2>
            <button type="button" className="btn btn-ghost" onClick={onClose} aria-label="Close" autoFocus>
              <X className="h-4 w-4" />
            </button>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
            {alerts.length === 0 && <EmptyState title="All clear">Stock, payments and workshop deadlines are up to date.</EmptyState>}
            {kinds.map((k) => (
              <section key={k} className="mb-4">
                <h3 className="px-2 pb-1 text-base text-gold">{k}</h3>
                <ul>
                  {alerts
                    .filter((a) => a.kind === k)
                    .map((a) => (
                      <li key={a.id}>
                        <Link to={a.to} onClick={onClose} className="flex items-start gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-gold-wash/60">
                          <a.icon className={`mt-0.5 h-4 w-4 shrink-0 ${a.urgent ? 'text-ruby' : 'text-gold'}`} strokeWidth={1.7} aria-hidden="true" />
                          <span className="min-w-0 text-sm">
                            <span className="block">{a.text}</span>
                            <span className={`block text-xs ${a.urgent ? 'text-ruby' : 'text-ink-soft'}`}>
                              {a.note}
                              {a.demo && ' (sample data)'}
                            </span>
                          </span>
                        </Link>
                      </li>
                    ))}
                </ul>
              </section>
            ))}
          </div>
        </motion.aside>
      )}
    </AnimatePresence>
  )
}
