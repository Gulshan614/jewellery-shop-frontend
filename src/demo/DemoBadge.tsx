import { FlaskConical, KeyRound } from 'lucide-react'

/** The two sign-ins the demo seed creates (see demo/seed.ts). */
const DEMO_LOGINS = [
  { role: 'Admin', name: 'Anita Sharma', email: 'admin@demo.shop', password: 'demo1234' },
  { role: 'Sales staff', name: 'Ravi Verma', email: 'ravi@demo.shop', password: 'demo1234' },
] as const

/** Sign-in helper for presenters: the demo accounts, one click fills the form. */
export function DemoLogins({ onPick }: { onPick: (email: string, password: string) => void }) {
  return (
    <div className="mt-5 w-full max-w-sm rounded-xl border border-gold/35 bg-gold-wash/60 px-4 py-3">
      <p className="flex items-center gap-1.5 text-xs font-medium text-brand">
        <FlaskConical className="h-3.5 w-3.5 text-gold" strokeWidth={1.8} aria-hidden="true" />
        Demo mode · sample data, no backend needed
      </p>
      <ul className="mt-2 space-y-1.5">
        {DEMO_LOGINS.map((l) => (
          <li key={l.email}>
            <button
              type="button"
              onClick={() => onPick(l.email, l.password)}
              className="flex w-full items-center gap-2 rounded-lg bg-surface/70 px-3 py-1.5 text-left text-xs transition-colors hover:bg-surface"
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
