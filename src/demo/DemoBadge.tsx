import { FlaskConical, KeyRound } from 'lucide-react'

/** The two sign-ins the demo seed creates (see demo/seed.ts). */
const DEMO_LOGINS = [
  { role: 'Admin', name: 'Anita Sharma', email: 'admin@demo.shop', password: 'demo1234' },
  { role: 'Sales staff', name: 'Ravi Verma', email: 'ravi@demo.shop', password: 'demo1234' },
] as const

/** Slim chip for the maroon top bar: makes it obvious the figures on screen are sample data. */
export function DemoChip({ className = '' }: { className?: string }) {
  return (
    <span
      className={`items-center gap-1.5 rounded-full border border-gold-light/45 bg-white/5 px-2.5 py-0.5 text-xs whitespace-nowrap text-gold-light ${className}`}
      title="Demo mode: no backend is connected. Everything shown is sample data kept in this browser tab."
    >
      <FlaskConical className="h-3.5 w-3.5" strokeWidth={1.8} aria-hidden="true" />
      <span className="sm:hidden">Demo</span>
      <span className="hidden sm:inline">Demo mode · sample data</span>
    </span>
  )
}

/** Sign-in helper for presenters: the demo accounts, one click fills the form. */
export function DemoLogins({ onPick }: { onPick: (email: string, password: string) => void }) {
  return (
    <div className="mt-5 w-full max-w-sm rounded-xl border border-gold/35 bg-gold-wash/60 px-4 py-3">
      <p className="flex items-center gap-1.5 text-xs font-medium text-maroon">
        <FlaskConical className="h-3.5 w-3.5 text-gold" strokeWidth={1.8} aria-hidden="true" />
        Demo mode · sample data, no backend needed
      </p>
      <ul className="mt-2 space-y-1.5">
        {DEMO_LOGINS.map((l) => (
          <li key={l.email}>
            <button
              type="button"
              onClick={() => onPick(l.email, l.password)}
              className="flex w-full items-center gap-2 rounded-lg bg-white/70 px-3 py-1.5 text-left text-xs transition-colors hover:bg-white"
              title={`Fill in the ${l.role.toLowerCase()} sign-in`}
            >
              <KeyRound className="h-3.5 w-3.5 shrink-0 text-gold" strokeWidth={1.8} aria-hidden="true" />
              <span className="w-20 shrink-0 font-medium text-ink">{l.role}</span>
              <span className="min-w-0 flex-1 truncate text-ink-soft">{l.email}</span>
              <span className="font-mono text-ink-soft">{l.password}</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  )
}
