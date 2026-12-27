import { zodResolver } from '@hookform/resolvers/zod'
import { Coins, Eye, EyeOff, Lock, Mail, ShieldCheck, Sparkles } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { parseError } from '../api/errors'
import { useAuth } from '../auth/AuthContext'
import { BrandMark } from '../components/Jewel'
import { MODEL_TEMPLE_BRIDE } from '../utils/photos'

const LOGIN_PORTRAIT = MODEL_TEMPLE_BRIDE
const LOGIN_PORTRAIT_ALT = 'Indian bride in a silk saree wearing a gold temple maang tikka, pearl jhumkas and layered antique-gold necklaces'
const LOGIN_PORTRAIT_FOCUS = '50% 22%'

const schema = z.object({
  email: z.email('Enter a valid email address').max(150),
  password: z.string().min(1, 'Enter your password').max(72),
})
type FormValues = z.infer<typeof schema>

// Slow Ken Burns drift on the hero photo; switched off for reduced motion.
const KEN_BURNS_CSS = `
@keyframes login-kenburns {
  from { transform: scale(1.02) translate3d(0, 0, 0); }
  to { transform: scale(1.12) translate3d(-1.5%, -1%, 0); }
}
.login-kenburns {
  transform-origin: 55% 40%;
  animation: login-kenburns 28s ease-in-out infinite alternate;
  will-change: transform;
}
@keyframes login-photo-in {
  from { opacity: 0; clip-path: inset(6% 6% 6% 6% round 3rem); }
  to { opacity: 1; clip-path: inset(0 0 0 0 round 0); }
}
@keyframes login-form-in {
  from { opacity: 0; transform: translateY(14px); }
  to { opacity: 1; transform: none; }
}
.login-photo-in { animation: login-photo-in 900ms cubic-bezier(0.22, 0.8, 0.24, 1) both; }
.login-form-in { animation: login-form-in 700ms 150ms cubic-bezier(0.22, 0.8, 0.24, 1) both; }
@media (prefers-reduced-motion: reduce) {
  .login-kenburns { animation: none; transform: none; will-change: auto; }
  .login-photo-in, .login-form-in { animation: none; }
}
`

export function LoginPage() {
  const { session, login, signedOutReason } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'
  const [formError, setFormError] = useState<string | null>(null)
  const [showPassword, setShowPassword] = useState(false)
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) })

  if (session) return <Navigate to={from} replace />

  const onSubmit = async (values: FormValues) => {
    setFormError(null)
    try {
      await login(values.email.trim(), values.password)
      navigate(from, { replace: true })
    } catch (err) {
      setFormError(parseError(err).message)
    }
  }

  return (
    <div className="relative isolate flex min-h-screen items-center justify-center bg-maroon-deep p-3 sm:p-6 lg:p-8">
      <style>{KEN_BURNS_CSS}</style>
      {/* BrandMark's gold gradient comes from the first BrandMark in the DOM; keep one rendered
          off-screen so every visible mark paints. */}
      <span className="pointer-events-none fixed left-[-9999px] top-0 h-px w-px overflow-hidden" aria-hidden="true">
        <BrandMark className="h-px w-px" />
      </span>
      <OuterBackdrop />

      {/* The sheet: cream page inside a velvet frame, form on the left, portrait on the right. */}
      <div className="grid w-full max-w-6xl overflow-hidden rounded-[1.75rem] bg-paper shadow-[0_40px_90px_-30px_rgba(0,0,0,0.55)] lg:min-h-[min(40rem,calc(100vh-4rem))] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        {/* Portrait first on small screens */}
        <div className="relative order-first flex flex-col p-3 sm:p-4 lg:order-last lg:py-4 lg:pr-4 lg:pl-0">
          <div className="login-photo-in relative h-60 overflow-hidden rounded-tl-[3.5rem] rounded-br-[3.5rem] rounded-tr-xl rounded-bl-xl bg-onyx sm:h-80 lg:h-auto lg:min-h-0 lg:flex-1 lg:rounded-tl-[5.5rem] lg:rounded-br-[5.5rem]">
            <img
              src={LOGIN_PORTRAIT}
              alt={LOGIN_PORTRAIT_ALT}
              loading="eager"
              fetchPriority="high"
              decoding="async"
              className="login-kenburns absolute inset-0 h-full w-full object-cover"
              style={{ objectPosition: LOGIN_PORTRAIT_FOCUS }}
            />
            <div className="absolute inset-x-0 top-0 h-28 bg-linear-to-b from-onyx/55 to-transparent" aria-hidden="true" />
            <p className="absolute top-6 right-7 hidden font-brand text-xs sm:block font-medium tracking-[0.32em] text-white/90 drop-shadow-[0_1px_6px_rgba(0,0,0,0.6)] lg:top-8 lg:right-9">
              JEWELLERY SHOP
            </p>
          </div>
          {/* Caption sits under the photo, never on it. */}
          <div className="mt-3 hidden items-center justify-between gap-4 px-2 sm:flex">
            <p className="flex items-center gap-2 font-brand text-[10px] tracking-[0.3em] text-gold">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> THE TEMPLE COLLECTION
            </p>
            <p className="truncate font-display text-[15px] italic text-ink-soft">Antique gold, pearls and kemp stones, set by hand</p>
          </div>
        </div>

        <div className="login-form-in flex flex-col items-center justify-center px-5 pt-4 pb-8 sm:px-10 lg:py-10">
          <div className="flex items-center gap-2.5">
            <BrandMark className="h-8 w-8" />
            <span className="font-brand text-lg font-medium tracking-[0.28em] text-maroon">JEWELLERY SHOP</span>
          </div>
          <p className="mt-1.5 font-display text-base italic text-gold">Fine gold, silver and platinum</p>

          <form
            onSubmit={handleSubmit(onSubmit)}
            className="relative mt-5 w-full max-w-sm rounded-tr-[4rem] rounded-bl-[4rem] rounded-tl-lg rounded-br-lg border border-maroon/35 bg-white/70 px-7 pt-9 pb-8 sm:px-9 lg:[@media(max-height:700px)]:pt-7 lg:[@media(max-height:700px)]:pb-6"
            noValidate
          >
            {/* Gold corner details */}
            <span className="pointer-events-none absolute top-3 left-3 h-5 w-5 border-t border-l border-gold/60" aria-hidden="true" />
            <span className="pointer-events-none absolute right-3 bottom-3 h-5 w-5 border-r border-b border-gold/60" aria-hidden="true" />
            <h1 className="text-center font-brand text-[1.6rem] font-semibold tracking-[0.14em] text-ink">WELCOME BACK</h1>
            <div className="mx-auto mt-2 flex w-24 items-center gap-2 text-gold" aria-hidden="true">
              <span className="h-px flex-1 bg-gold/50" />
              <span className="h-1.5 w-1.5 rotate-45 bg-gold" />
              <span className="h-px flex-1 bg-gold/50" />
            </div>
            <p className="mt-2 text-center text-sm text-ink-soft">Sign in with the details your shop admin gave you.</p>

            {(formError || signedOutReason) && (
              <p
                className={`mt-5 rounded-md px-3 py-2 text-sm ${
                  formError ? 'bg-ruby-wash text-ruby' : 'bg-gold-wash text-[#7a5a14]'
                }`}
                role="alert"
              >
                {formError ?? signedOutReason}
              </p>
            )}

            <div className="mt-7 space-y-6 lg:[@media(max-height:700px)]:mt-5 lg:[@media(max-height:700px)]:space-y-4">
              <div>
                <label htmlFor="email" className="block text-sm text-ink-soft">
                  Email
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute top-1/2 left-0 h-4 w-4 -translate-y-1/2 text-gold" aria-hidden="true" />
                  <input
                    id="email"
                    type="email"
                    autoComplete="username"
                    placeholder="you@shop.com"
                    className="w-full border-0 border-b border-line bg-transparent py-2 text-ink outline-none transition-colors focus:border-maroon focus:shadow-[0_1px_0_0_#832729] aria-invalid:border-ruby pr-0 pl-7 placeholder:text-ink-soft/40"
                    aria-invalid={!!errors.email}
                    {...register('email')}
                  />
                </div>
                {errors.email && <p className="mt-1 text-xs text-ruby">{errors.email.message}</p>}
              </div>
              <div>
                <label htmlFor="password" className="block text-sm text-ink-soft">
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute top-1/2 left-0 h-4 w-4 -translate-y-1/2 text-gold" aria-hidden="true" />
                  <input
                    id="password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete="current-password"
                    className="w-full border-0 border-b border-line bg-transparent py-2 text-ink outline-none transition-colors focus:border-maroon focus:shadow-[0_1px_0_0_#832729] aria-invalid:border-ruby pr-9 pl-7"
                    aria-invalid={!!errors.password}
                    {...register('password')}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((v) => !v)}
                    className="absolute top-1/2 right-0 -translate-y-1/2 rounded-full p-1.5 text-ink-soft transition-colors hover:bg-gold-wash hover:text-maroon"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    aria-pressed={showPassword}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                {errors.password && <p className="mt-1 text-xs text-ruby">{errors.password.message}</p>}
              </div>
            </div>

            <button
              type="submit"
              className="mt-8 w-full rounded-lg bg-maroon py-3 text-sm font-medium tracking-wide text-white shadow-[0_10px_24px_-12px_rgba(131,39,41,0.9)] transition-colors hover:bg-maroon-soft disabled:cursor-not-allowed disabled:opacity-60 lg:[@media(max-height:700px)]:mt-6"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Signing in…' : 'Sign in'}
            </button>

            <p className="mt-6 text-center text-xs text-ink-soft/80">For shop staff only. Ask your admin if you need an account.</p>
          </form>

          <ul className="mt-6 flex w-full max-w-md flex-wrap justify-center gap-2 text-[11px] text-ink-soft lg:[@media(max-height:700px)]:hidden">
            {(
              [
                [ShieldCheck, 'Hallmarked gold'],
                [Coins, 'Live metal rates'],
                [Lock, 'Secure staff access'],
              ] as const
            ).map(([Icon, text]) => (
              <li key={text} className="flex items-center gap-1.5 rounded-full border border-gold/30 bg-white/60 px-3 py-1.5">
                <Icon className="h-3.5 w-3.5 text-gold" strokeWidth={1.8} aria-hidden="true" />
                {text}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  )
}

/** Velvet frame around the sheet: deep maroon with a soft gold glow and grain. Decorative only. */
function OuterBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
      <div className="absolute inset-0 bg-[radial-gradient(110%_90%_at_20%_10%,#832729_0%,#5a1719_50%,#2b1112_100%)]" />
      <div className="absolute -top-40 right-0 h-[30rem] w-[30rem] rounded-full bg-[radial-gradient(circle,rgba(227,194,111,0.16)_0%,rgba(227,194,111,0)_70%)]" />
      <svg className="absolute inset-0 h-full w-full opacity-[0.16] mix-blend-overlay">
        <filter id="login-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 1  0 0 0 0 0.9  0 0 0 0 0.75  0 0 0 0.9 0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#login-grain)" />
      </svg>
    </div>
  )
}
