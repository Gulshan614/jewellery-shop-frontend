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
    <div className="grid min-h-screen bg-paper lg:grid-cols-[1.1fr_1fr]">
      <style>{KEN_BURNS_CSS}</style>
      {/* BrandMark's gold gradient comes from the first BrandMark in the DOM; keep one rendered
          off-screen so the marks still paint while the desktop panel is display:none. */}
      <span className="pointer-events-none fixed left-[-9999px] top-0 h-px w-px overflow-hidden" aria-hidden="true">
        <BrandMark className="h-px w-px" />
      </span>

      {/* Photo panel (desktop): the portrait stays clear; shade only where text sits. */}
      <div className="relative hidden overflow-hidden bg-maroon-deep text-white lg:sticky lg:top-0 lg:block lg:h-screen">
        <img
          src={BRIDE_PORTRAIT}
          alt="A bride in a red dupatta wearing a layered gold kundan necklace, chandbali earrings and a nath"
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="login-kenburns absolute inset-0 h-full w-full object-cover object-[50%_28%]"
        />
        <div className="absolute inset-x-0 top-0 h-40 bg-linear-to-b from-onyx/70 to-transparent" aria-hidden="true" />
        <div className="absolute inset-x-0 bottom-0 h-56 bg-linear-to-t from-onyx/85 via-onyx/40 to-transparent" aria-hidden="true" />
        <div
          className="absolute inset-0 bg-[radial-gradient(130%_100%_at_50%_40%,transparent_55%,rgba(43,17,18,0.45)_100%)]"
          aria-hidden="true"
        />
        <div className="absolute inset-y-0 right-0 w-[3px] bg-gold-sheen" aria-hidden="true" />
        <div className="pointer-events-none absolute inset-6 rounded-[1.5rem] border border-gold-light/30" aria-hidden="true" />

        <div className="relative flex h-full flex-col justify-between p-12">
          <div className="flex items-center gap-3">
            <BrandMark className="h-11 w-11" />
            <span className="font-brand text-2xl font-semibold tracking-[0.14em] drop-shadow-[0_1px_8px_rgba(43,17,18,0.7)]">
              Jewellery Shop
            </span>
          </div>
          <div className="flex items-end justify-between gap-6">
            <div>
              <p className="flex items-center gap-3 font-brand text-[11px] font-medium uppercase tracking-[0.32em] text-gold-light">
                <span className="h-px w-8 bg-gold-light/70" aria-hidden="true" />
                The bridal collection
              </p>
              <p className="mt-2 font-display text-2xl font-semibold italic text-white">Kundan, polki and temple gold</p>
            </div>
            <p className="hidden text-right text-xs leading-relaxed text-white/70 xl:block">
              22K hallmarked gold
              <br />
              priced at today's rate
            </p>
          </div>
        </div>
      </div>

      <div className="relative isolate flex flex-col overflow-hidden">
        <SignInBackdrop />

        {/* Slim photo strip (mobile and tablet) */}
        <div className="relative h-48 overflow-hidden bg-maroon-deep sm:h-60 lg:hidden">
          <img
            src={BRIDE_PORTRAIT}
            alt="A bride wearing a layered gold kundan necklace and chandbali earrings"
            loading="eager"
            fetchPriority="high"
            decoding="async"
            className="login-kenburns absolute inset-0 h-full w-full object-cover object-[55%_32%]"
          />
          <div className="absolute inset-0 bg-linear-to-r from-onyx/80 via-onyx/30 to-transparent" aria-hidden="true" />
          <div className="absolute inset-x-0 bottom-0 h-[3px] bg-gold-sheen" aria-hidden="true" />
          <div className="relative flex h-full flex-col justify-between p-5 text-white">
            <div className="flex items-center gap-2.5">
              <BrandMark className="h-9 w-9" />
              <span className="font-brand text-lg font-semibold tracking-[0.12em]">Jewellery Shop</span>
            </div>
            <p className="font-brand text-[10px] uppercase tracking-[0.3em] text-gold-light">The bridal collection</p>
          </div>
        </div>

        <div className="flex flex-1 items-start justify-center px-5 pb-12 pt-8 sm:p-10 lg:min-h-screen lg:items-center lg:py-8">
          <div className="w-full max-w-md">
            <p className="text-center font-display text-3xl font-semibold leading-tight text-maroon sm:text-[2.2rem] lg:[@media(max-height:760px)]:hidden">
              Every piece, every rate, <span className="italic text-gold">beautifully kept.</span>
            </p>
            <div className="mx-auto mt-4 flex max-w-xs items-center gap-3 text-gold lg:[@media(max-height:760px)]:hidden" aria-hidden="true">
              <span className="h-px flex-1 bg-linear-to-r from-transparent to-gold/50" />
              <svg viewBox="0 0 24 12" className="h-3 w-6" fill="currentColor">
                <path d="M12 0l4 6-4 6-4-6z" />
                <circle cx="3" cy="6" r="1.2" />
                <circle cx="21" cy="6" r="1.2" />
              </svg>
              <span className="h-px flex-1 bg-linear-to-l from-transparent to-gold/50" />
            </div>

            <form
              onSubmit={handleSubmit(onSubmit)}
              className="relative mt-7 overflow-hidden rounded-3xl lg:[@media(max-height:760px)]:mt-0 lg:[@media(max-height:760px)]:pt-6 lg:[@media(max-height:760px)]:pb-6 border border-gold/20 bg-white/90 px-7 pt-8 pb-7 shadow-[0_24px_60px_-28px_rgba(90,23,25,0.45)] backdrop-blur-sm sm:px-9"
              noValidate
            >
              <div className="absolute inset-x-0 top-0 h-1 bg-gold-sheen" aria-hidden="true" />
              <p className="flex items-center gap-3 font-brand text-[11px] font-medium uppercase tracking-[0.3em] text-gold">
                Staff sign in
                <span className="h-px flex-1 bg-linear-to-r from-gold/50 to-transparent" aria-hidden="true" />
              </p>
              <h1 className="mt-3 text-[2.3rem] leading-tight text-maroon">Welcome back</h1>
              <p className="mt-1 text-sm leading-relaxed text-ink-soft">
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

              <div className="mt-7 space-y-5 lg:[@media(max-height:760px)]:mt-5 lg:[@media(max-height:760px)]:space-y-4">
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
                className="btn btn-primary mt-8 w-full py-3 text-base tracking-wide lg:[@media(max-height:760px)]:mt-6"
                disabled={isSubmitting}
              >
                {isSubmitting ? 'Signing in…' : 'Sign in'}
              </button>
            </form>
            <p className="mt-5 flex items-center justify-center gap-2 text-xs tracking-wide text-ink-soft/80">
              <BrandMark className="h-4 w-4" />
              For shop staff only.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

/**
 * Background for the sign-in side: warm cream with a soft maroon glow, a gold mandala
 * watermark and fine grain. Decorative only.
 */
function SignInBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
      <div className="absolute inset-0 bg-[radial-gradient(90%_70%_at_100%_0%,#f9eeeb_0%,#fdf8f3_55%)]" />
      <div className="absolute -right-32 -bottom-40 h-[30rem] w-[30rem] rounded-full bg-[radial-gradient(circle,rgba(131,39,41,0.10)_0%,rgba(131,39,41,0)_70%)]" />
      <div className="absolute -top-24 -left-24 h-80 w-80 rounded-full bg-[radial-gradient(circle,rgba(212,175,55,0.14)_0%,rgba(212,175,55,0)_70%)]" />
      <svg viewBox="0 0 400 400" className="absolute -right-28 -top-28 h-[26rem] w-[26rem] text-gold opacity-[0.09]" fill="none" stroke="currentColor">
        {Array.from({ length: 16 }, (_, i) => (
          <ellipse key={i} cx="200" cy="200" rx="46" ry="150" transform={`rotate(${i * 11.25} 200 200)`} strokeWidth="0.9" />
        ))}
        {[170, 120, 60, 26].map((r) => (
          <circle key={r} cx="200" cy="200" r={r} strokeWidth="1" />
        ))}
      </svg>
      <svg className="absolute inset-0 h-full w-full opacity-[0.25] mix-blend-multiply">
        <filter id="signin-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 0.55  0 0 0 0 0.45  0 0 0 0 0.35  0 0 0 0.12 0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#signin-grain)" />
      </svg>
    </div>
  )
}
