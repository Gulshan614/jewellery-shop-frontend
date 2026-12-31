import { FlaskConical } from 'lucide-react'

/** Shown on every module the backend does not support yet. */
export function DemoNote({ children }: { children?: string }) {
  return (
    <p className="mb-6 flex items-start gap-2.5 rounded-2xl border border-gold/30 bg-gold-wash/60 px-4 py-3 text-sm">
      <FlaskConical className="mt-0.5 h-4 w-4 shrink-0 text-gold" strokeWidth={1.7} aria-hidden="true" />
      <span>{children ?? 'Demo module: records are saved in this browser only, not on the server. It starts with sample data.'}</span>
    </p>
  )
}
