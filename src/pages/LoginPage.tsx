import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { parseError } from '../api/errors'
import { useAuth } from '../auth/AuthContext'
import { BrandMark } from '../components/Jewel'
import { BRIDE_PORTRAIT } from '../utils/photos'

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
@media (prefers-reduced-motion: reduce) {
  .login-kenburns { animation: none; transform: none; will-change: auto; }
}
`

export function LoginPage() {
  const { session, login, signedOutReason } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'
  const [formError, setFormError] = useState<string | null>(null)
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
    <div className="grid min-h-screen bg-paper lg:grid-cols-[1.15fr_1fr]">
      <style>{KEN_BURNS_CSS}</style>
      {/* BrandMark's gold gradient comes from the first BrandMark in the DOM; keep one rendered
          off-screen so the marks still paint while the desktop panel is display:none. */}
      <span className="pointer-events-none fixed -left-[9999px] top-0 h-px w-px overflow-hidden" aria-hidden="true">
        <BrandMark className="h-px w-px" />
      </span>

      {/* Editorial photo panel (desktop) */}
      <div className="relative hidden overflow-hidden bg-maroon-deep text-white lg:block">
        <img
          src={BRIDE_PORTRAIT}
          alt="A bride in a red lehenga wearing a layered gold kundan necklace, chandbali earrings and a nath"
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="login-kenburns absolute inset-0 h-full w-full object-cover object-[55%_38%]"
        />
        <div
          className="absolute inset-0 bg-gradient-to-t from-maroon-deep via-maroon-deep/30 to-maroon-deep/50"
          aria-hidden="true"
        />
        <div
          className="absolute inset-0 bg-[radial-gradient(120%_70%_at_0%_100%,rgba(43,17,18,0.8),transparent_65%)]"
          aria-hidden="true"
        />
        <div className="absolute inset-y-0 right-0 w-[3px] bg-gold-sheen" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-6 border border-gold-light/25" aria-hidden="true" />

        <div className="relative flex h-full flex-col justify-between p-14">
          <div className="flex items-center gap-3">
            <BrandMark className="h-11 w-11" />
            <span className="font-brand text-2xl font-semibold tracking-[0.14em] drop-shadow-[0_1px_8px_rgba(43,17,18,0.7)]">
              Jewellery Shop
            </span>
          </div>
          <div>
            <p className="mb-5 flex items-center gap-3 font-brand text-xs font-medium uppercase tracking-[0.32em] text-gold-light">
              <span className="h-px w-10 bg-gold-light/70" aria-hidden="true" />
              Fine gold &amp; silver
            </p>
            <p className="max-w-lg font-display text-[3.4rem] font-semibold leading-[1.04] text-white drop-shadow-[0_2px_18px_rgba(43,17,18,0.6)]">
              Every piece, every rate, <span className="italic text-gold-light">beautifully kept.</span>
            </p>
            <p className="mt-6 max-w-md text-[15px] leading-relaxed text-white/80">
              Set the day's gold and silver rates, sell from live stock, and bill customers with making charges and
              tax worked out for you.
            </p>
          </div>
        </div>
      </div>

      <div className="flex flex-col">
        {/* Slim photo strip (mobile and tablet) */}
        <div className="relative h-44 overflow-hidden bg-maroon-deep sm:h-56 lg:hidden">
          <img
            src={BRIDE_PORTRAIT}
            alt="A bride wearing a layered gold kundan necklace and chandbali earrings"
            loading="eager"
            fetchPriority="high"
            decoding="async"
            className="login-kenburns absolute inset-0 h-full w-full object-cover object-[60%_52%]"
          />
          <div
            className="absolute inset-0 bg-gradient-to-r from-maroon-deep/90 via-maroon-deep/50 to-transparent"
            aria-hidden="true"
          />
          <div className="absolute inset-x-0 bottom-0 h-[3px] bg-gold-sheen" aria-hidden="true" />
          <div className="relative flex h-full flex-col justify-between p-5 text-white">
            <div className="flex items-center gap-2.5">
              <BrandMark className="h-9 w-9" />
              <span className="font-brand text-lg font-semibold tracking-[0.12em]">Jewellery Shop</span>
            </div>
            <p className="max-w-[14rem] font-display text-2xl font-semibold leading-tight">
              Every piece, every rate, <span className="italic text-gold-light">beautifully kept.</span>
            </p>
          </div>
        </div>

        <div className="flex flex-1 items-start justify-center px-5 pb-12 pt-10 sm:p-10 lg:items-center">
          <form onSubmit={handleSubmit(onSubmit)} className="w-full max-w-sm" noValidate>
            <p className="mb-4 flex items-center gap-3 font-brand text-[11px] font-medium uppercase tracking-[0.3em] text-gold">
              Staff sign in
              <span className="h-px flex-1 bg-gradient-to-r from-gold/50 to-transparent" aria-hidden="true" />
            </p>
            <h1 className="text-[2.6rem] leading-tight text-maroon">Welcome back</h1>
            <p className="mt-2 text-sm leading-relaxed text-ink-soft">
              Use the email and password your shop admin gave you.
            </p>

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

            <div className="mt-8 space-y-5">
              <div>
                <label htmlFor="email" className="label">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  className="input"
                  aria-invalid={!!errors.email}
                  {...register('email')}
                />
                {errors.email && <p className="mt-1 text-xs text-ruby">{errors.email.message}</p>}
              </div>
              <div>
                <label htmlFor="password" className="label">
                  Password
                </label>
                <input
                  id="password"
                  type="password"
                  autoComplete="current-password"
                  className="input"
                  aria-invalid={!!errors.password}
                  {...register('password')}
                />
                {errors.password && <p className="mt-1 text-xs text-ruby">{errors.password.message}</p>}
              </div>
            </div>
            <button
              type="submit"
              className="btn btn-primary mt-9 w-full py-3 text-base tracking-wide"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Signing in…' : 'Sign in'}
            </button>

            <div className="mt-10 flex items-center gap-3" aria-hidden="true">
              <span className="h-px flex-1 bg-gradient-to-r from-transparent to-gold/40" />
              <BrandMark className="h-5 w-5" />
              <span className="h-px flex-1 bg-gradient-to-l from-transparent to-gold/40" />
            </div>
            <p className="mt-3 text-center text-xs tracking-wide text-ink-soft/80">For shop staff only.</p>
          </form>
        </div>
      </div>
    </div>
  )
}
