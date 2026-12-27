import { zodResolver } from '@hookform/resolvers/zod'
import { Eye, EyeOff, Lock, Mail } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { parseError } from '../api/errors'
import { useAuth } from '../auth/AuthContext'
import { BrandMark } from '../components/Jewel'
import { MODEL_TEAL_SAREE } from '../utils/photos'

const LOGIN_PORTRAIT = MODEL_TEAL_SAREE
const LOGIN_PORTRAIT_ALT = 'Smiling woman in a teal silk saree wearing layered gold haars, a red and gold choker and a traditional nath'
const LOGIN_PORTRAIT_FOCUS = '38% 30%'

const schema = z.object({
  email: z.email('Enter a valid email address').max(150),
  password: z.string().min(1, 'Enter your password').max(72),
})
type FormValues = z.infer<typeof schema>

// Slow Ken Burns drift on the hero photo; switched off for reduced motion.
const KEN_BURNS_CSS = `
@keyframes login-kenburns {
  from { transform: scale(1.18); }
  to { transform: scale(1.25); }
}
/* Scaled from the left so the dupatta and marigolds at the photo's top-right stay out of frame. */
.login-kenburns {
  transform-origin: 22% 50%;
  animation: login-kenburns 26s ease-in-out infinite alternate;
  will-change: transform;
}
@keyframes login-arch-in {
  from { opacity: 0; transform: translateY(24px); }
  to { opacity: 1; transform: none; }
}
@keyframes login-form-in {
  from { opacity: 0; transform: translateY(12px); }
  to { opacity: 1; transform: none; }
}
.login-arch-in { animation: login-arch-in 1000ms cubic-bezier(0.22, 0.8, 0.24, 1) both; }
.login-form-in { animation: login-form-in 700ms 120ms cubic-bezier(0.22, 0.8, 0.24, 1) both; }
@media (prefers-reduced-motion: reduce) {
  .login-kenburns { animation: none; transform: scale(1.18); will-change: auto; }
  .login-arch-in, .login-form-in { animation: none; }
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
    <div className="grid min-h-screen bg-paper lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <style>{KEN_BURNS_CSS}</style>
      {/* BrandMark's gold gradient comes from the first BrandMark in the DOM; keep one rendered
          off-screen so every visible mark paints. */}
      <span className="pointer-events-none fixed left-[-9999px] top-0 h-px w-px overflow-hidden" aria-hidden="true">
        <BrandMark className="h-px w-px" />
      </span>

      {/* Showroom side: the portrait in a jharokha arch on maroon velvet. */}
      <aside className="relative isolate order-first flex items-center justify-center overflow-hidden px-6 pt-16 pb-8 lg:order-last lg:h-screen lg:py-8">
        <VelvetBackdrop />
        <figure className="login-arch-in relative w-full max-w-[13.5rem] sm:max-w-[17rem] lg:max-w-none lg:w-auto">
          <Arch />
          <figcaption className="mt-5 text-center">
            <p className="font-display text-lg italic text-gold-light">The festive edit</p>
            <p className="mt-0.5 text-xs tracking-wide text-white/75">Layered gold haars, a ruby choker and the traditional nath</p>
          </figcaption>
        </figure>
      </aside>

      {/* Sign-in side */}
      <main className="login-form-in flex flex-col px-6 py-8 sm:px-12 lg:h-screen lg:px-16 lg:py-10 xl:px-24">
        <div className="flex items-center gap-2.5">
          <BrandMark className="h-8 w-8" />
          <span className="font-brand text-base font-medium tracking-[0.26em] text-maroon">JEWELLERY SHOP</span>
        </div>

        <div className="my-auto w-full max-w-md py-8 lg:py-6 2xl:max-w-lg">
          <h1 className="font-display text-5xl leading-[1.02] font-semibold text-maroon sm:text-6xl 2xl:text-7xl">
            Welcome back
            <span className="block text-[0.62em] font-medium italic text-gold">to the counter</span>
          </h1>
          <p className="mt-4 text-[15px] text-ink-soft">Sign in with the email and password your shop admin gave you.</p>

          {(formError || signedOutReason) && (
            <p
              className={`mt-6 rounded-lg px-4 py-2.5 text-sm ${
                formError ? 'bg-ruby-wash text-ruby' : 'bg-gold-wash text-[#7a5a14]'
              }`}
              role="alert"
            >
              {formError ?? signedOutReason}
            </p>
          )}

          <form onSubmit={handleSubmit(onSubmit)} className="mt-8 space-y-6 lg:[@media(max-height:700px)]:mt-6 lg:[@media(max-height:700px)]:space-y-4" noValidate>
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-ink">
                Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-0 h-4 w-4 -translate-y-1/2 text-gold" aria-hidden="true" />
                <input
                  id="email"
                  type="email"
                  autoComplete="username"
                  placeholder="you@shop.com"
                  className="w-full border-0 border-b border-line bg-transparent py-2.5 text-ink outline-none transition-colors placeholder:text-ink-soft/40 focus:border-maroon focus:shadow-[0_1px_0_0_#832729] aria-invalid:border-ruby pr-0 pl-7"
                  aria-invalid={!!errors.email}
                  {...register('email')}
                />
              </div>
              {errors.email && <p className="mt-1 text-xs text-ruby">{errors.email.message}</p>}
            </div>
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-ink">
                Password
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-0 h-4 w-4 -translate-y-1/2 text-gold" aria-hidden="true" />
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  className="w-full border-0 border-b border-line bg-transparent py-2.5 text-ink outline-none transition-colors placeholder:text-ink-soft/40 focus:border-maroon focus:shadow-[0_1px_0_0_#832729] aria-invalid:border-ruby pr-9 pl-7"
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

            <button
              type="submit"
              className="btn btn-primary w-full py-3.5 text-[15px] tracking-wide"
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Signing in…' : 'Sign in'}
            </button>
          </form>
        </div>

        <footer className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-5 text-xs text-ink-soft">
          <span>For shop staff only. Ask your admin if you need an account.</span>
          <span className="font-display text-sm italic text-gold">Fine gold, silver and platinum</span>
        </footer>
      </main>
    </div>
  )
}

/** The jharokha: the portrait in a tall arched window with a fine gold double outline and a finial. */
function Arch() {
  return (
    <div className="relative mx-auto aspect-[3/4] w-full lg:h-[min(34rem,calc(100vh-12rem))] lg:w-auto">
      {/* Outer gold outline, offset from the photo */}
      <div className="pointer-events-none absolute -inset-3 rounded-t-[999px] rounded-b-md border border-gold-light/45" aria-hidden="true" />
      {/* Finial at the apex */}
      <svg
        viewBox="0 0 24 40"
        className="pointer-events-none absolute -top-11 left-1/2 h-9 w-6 -translate-x-1/2 text-gold-light"
        fill="none"
        stroke="currentColor"
        aria-hidden="true"
      >
        <path d="M12 2c3 4 5 7 5 10a5 5 0 0 1-10 0c0-3 2-6 5-10z" strokeWidth="1.2" />
        <circle cx="12" cy="24" r="2.2" strokeWidth="1.2" />
        <path d="M12 27v11" strokeWidth="1.2" />
      </svg>
      {/* The window */}
      <div className="relative h-full w-full overflow-hidden rounded-t-[999px] rounded-b-md bg-onyx shadow-[0_30px_70px_-25px_rgba(0,0,0,0.7)] ring-1 ring-gold-light/60">
        <img
          src={LOGIN_PORTRAIT}
          alt={LOGIN_PORTRAIT_ALT}
          loading="eager"
          fetchPriority="high"
          decoding="async"
          className="login-kenburns absolute inset-0 h-full w-full object-cover"
          style={{ objectPosition: LOGIN_PORTRAIT_FOCUS }}
        />
        <div className="absolute inset-0 shadow-[inset_0_0_60px_rgba(43,17,18,0.45)]" aria-hidden="true" />
      </div>
      {/* Ledge the window rests on */}
      <div className="absolute -right-6 -bottom-3 -left-6 h-1.5 rounded-full bg-gold-sheen opacity-80" aria-hidden="true" />
    </div>
  )
}

/** Maroon velvet behind the arch: deep gradient, a warm glow behind the window and fine grain. */
function VelvetBackdrop() {
  return (
    <div className="pointer-events-none absolute inset-0 -z-10" aria-hidden="true">
      <div className="absolute inset-0 bg-[radial-gradient(90%_80%_at_50%_45%,#9b3a3c_0%,#832729_35%,#5a1719_70%,#2b1112_100%)]" />
      <div className="absolute top-1/2 left-1/2 h-[36rem] w-[36rem] -translate-x-1/2 -translate-y-1/2 rounded-full bg-[radial-gradient(circle,rgba(227,194,111,0.22)_0%,rgba(227,194,111,0)_65%)]" />
      <svg className="absolute inset-0 h-full w-full opacity-[0.16] mix-blend-overlay">
        <filter id="velvet-grain">
          <feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch" />
          <feColorMatrix values="0 0 0 0 1  0 0 0 0 0.9  0 0 0 0 0.75  0 0 0 0.9 0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#velvet-grain)" />
      </svg>
      <div className="absolute inset-y-0 left-0 hidden w-[3px] bg-gold-sheen opacity-80 lg:block" />
    </div>
  )
}
