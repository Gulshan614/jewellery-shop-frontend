import { AnimatePresence, motion } from 'framer-motion'
import { Paintbrush, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useUi } from '../../stores/ui'
import { AppearanceActions, AppearanceEditor } from './AppearanceEditor'

/** Slides in from the right without dimming the page, so every change can be seen as it is made. */
export function AppearanceDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <AnimatePresence>
      {open && (
        <motion.aside
          role="dialog"
          aria-label="Appearance"
          className="fixed inset-y-3 right-3 z-50 flex w-[min(24rem,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-[22px] border border-gold-bright/35 bg-surface text-ink shadow-float"
          initial={{ x: '108%' }}
          animate={{ x: 0 }}
          exit={{ x: '108%' }}
          transition={{ duration: 0.32, ease: [0.22, 0.8, 0.24, 1] }}
        >
          <Body onClose={onClose} />
        </motion.aside>
      )}
    </AnimatePresence>
  )
}

function Body({ onClose }: { onClose: () => void }) {
  const cancelPreview = useUi((s) => s.cancelPreview)
  // Give the keyboard back to whatever opened the drawer.
  const [opener] = useState(() => document.activeElement as HTMLElement | null)
  useEffect(() => () => opener?.focus?.(), [opener])

  const dismiss = useCallback(() => {
    cancelPreview()
    onClose()
  }, [cancelPreview, onClose])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && dismiss()
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [dismiss])

  return (
    <>
      <div className="flex items-center justify-between border-b border-line px-5 py-4">
        <h2 className="flex items-center gap-2.5 text-xl text-brand">
          <Paintbrush className="h-5 w-5 text-gold" strokeWidth={1.6} aria-hidden="true" /> Appearance
        </h2>
        <button type="button" className="btn btn-ghost p-2" onClick={dismiss} aria-label="Close without saving" autoFocus>
          <X className="h-4 w-4" />
        </button>
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5">
        <AppearanceEditor />
      </div>
      <div className="border-t border-line px-5 py-4">
        <AppearanceActions onDone={onClose} />
      </div>
    </>
  )
}
