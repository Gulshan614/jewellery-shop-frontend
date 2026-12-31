import '@fontsource-variable/inter/index.css'
import '@fontsource/cormorant-garamond/500-italic.css'
import './login/aurelle-login.css'
import { zodResolver } from '@hookform/resolvers/zod'
import { AnimatePresence, motion, MotionConfig } from 'framer-motion'
import { ArrowRight, Check, Eye, EyeOff, LoaderCircle, LockKeyhole, ShieldCheck, UserRound } from 'lucide-react'
import { useState, type ComponentProps } from 'react'
import { useForm, type UseFormRegisterReturn } from 'react-hook-form'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { parseError } from '../api/errors'
import { useAuth } from '../auth/AuthContext'
import { DemoLogins } from '../demo/DemoBadge'
import { IS_DEMO } from '../demo/flag'

/*
 * AURÉLLE sign-in page. Visual design ported from Aurelle-Login-Reference; authentication is the
 * app's own (useAuth → POST /api/auth/login, JWT session, role-based routes).
 * Styles live in ./login/aurelle-login.css, scoped under `.aurelle`.
 */

const ADMIN_EMAIL = (import.meta.env.VITE_ADMIN_EMAIL as string | undefined)?.trim() || null

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your email address.').max(150).pipe(z.email('Enter a valid email address.')),
  password: z.string().min(1, 'Enter your password.').max(72),
  remember: z.boolean(),
})
type FormValues = z.infer<typeof schema>

const PHOTOS = [
  { name: 'ring', alt: 'Gold ring' },
  { name: 'earrings', alt: 'Gold earrings' },
  { name: 'pendant', alt: 'Gold pendant' },
] as const

function Diamond() {
  return (
    <svg
      aria-hidden
      viewBox="0 0 60 50"
      width="1em"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinejoin="round"
    >
      <path d="M2 15 14 2h32l12 13-28 33zM2 15h56M14 2l5 13L30 2l11 13 5-13M19 15l11 33 11-33" />
    </svg>
  )
}

function Gallery() {
  const [slide, select] = useState(0)
  return (
    <aside className="relative overflow-hidden bg-[#0d0d0f] text-white">
      {PHOTOS.map((photo, i) => (
        <img
          key={photo.name}
          className={slide === i ? 'active' : ''}
          alt={photo.alt}
          aria-hidden={slide !== i}
          src={`/images/login/${photo.name}.webp`}
          fetchPriority={i === 0 ? 'high' : 'low'}
        />
      ))}
      <div className="shade absolute inset-0" />
      <button
        type="button"
        className="absolute inset-0 focus-visible:-outline-offset-4"
        aria-label={`Next jewellery photo, currently showing ${PHOTOS[slide].name}`}
        onClick={() => select((current) => (current + 1) % PHOTOS.length)}
      />
      <header className="pointer-events-none relative flex items-center">
        <Diamond />
        <div>
          AURÉLLE<small>JEWELLERY MANAGEMENT SUITE</small>
        </div>
      </header>
      <div className="story absolute">
        <div className="rule" />
        <h2>
          Timeless Craft.
          <br />
          <em>Effortless Management.</em>
        </h2>
        <p>Manage your inventory, sales and customers in one elegant workspace.</p>
        <nav aria-label="Jewellery gallery" className="flex">
          {PHOTOS.map((photo, i) => (
            <button
              key={photo.name}
              type="button"
              aria-label={'Show ' + photo.name}
              aria-pressed={slide === i}
              onClick={() => select(i)}
            >
              <span />
            </button>
          ))}
        </nav>
      </div>
    </aside>
  )
}

function Notice({ message, role = 'alert', className = '' }: { message?: string | null; role?: 'alert' | 'status'; className?: string }) {
  return (
    <AnimatePresence>
      {message && (
        <motion.p
          role={role}
          className={`overflow-hidden text-[13px] text-[#982f26] ${className}`}
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          exit={{ opacity: 0, height: 0 }}
        >
          <span className="block pt-2">{message}</span>
        </motion.p>
      )}
    </AnimatePresence>
  )
}

/** The reference's shadcn Input, reduced to the classes that still apply under the scoped CSS. */
function Input({ className = '', ...props }: ComponentProps<'input'>) {
  return (
    <input
      data-slot="input"
      className={`w-full min-w-0 text-base outline-none selection:bg-[#85641d] selection:text-white disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm ${className}`}
      {...props}
    />
  )
}

function Field({ password = false, error, input }: { password?: boolean; error?: string; input: UseFormRegisterReturn }) {
  const [visible, show] = useState(false)
  const [caps, warn] = useState(false)
  const id = password ? 'password' : 'email'
  const Icon = password ? LockKeyhole : UserRound
  return (
    <div className="field">
      <label htmlFor={id}>{password ? 'Password' : 'Email Address'}</label>
      <div className="relative mt-2.5 flex items-center">
        <Icon size={18} className="pointer-events-none absolute left-4" aria-hidden />
        <Input
          id={id}
          type={password ? (visible ? 'text' : 'password') : 'email'}
          autoComplete={password ? 'current-password' : 'username'}
          autoCapitalize="none"
          spellCheck={false}
          placeholder={password ? 'Enter your password' : 'Enter your email address'}
          aria-invalid={!!error}
          aria-describedby={id + '-note'}
          onKeyDown={(e) => warn(e.getModifierState('CapsLock'))}
          onKeyUp={(e) => warn(e.getModifierState('CapsLock'))}
          {...input}
          onBlur={(e) => {
            warn(false)
            return input.onBlur(e)
          }}
        />
        {password && (
          <button
            type="button"
            aria-label={visible ? 'Hide password' : 'Show password'}
            onClick={() => show(!visible)}
            className="absolute right-1 grid size-12 place-items-center"
          >
            <motion.span key={String(visible)} initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}>
              {visible ? <EyeOff size={19} /> : <Eye size={19} />}
            </motion.span>
          </button>
        )}
      </div>
      <div id={id + '-note'}>
        {password && caps && (
          <p role="status" className="mt-2 text-[#815915]">
            Caps Lock is on
          </p>
        )}
        <Notice message={error} />
      </div>
    </div>
  )
}

function SignInPanel() {
  const { login, signedOutReason } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'
  const [reset, setReset] = useState(false)
  const [formError, setFormError] = useState<string | null>(null)
  const {
    register,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '', remember: false } })

  const clearServerError = { onChange: () => setFormError(null) }

  const onSubmit = async (values: FormValues) => {
    setFormError(null)
    try {
      await login(values.email, values.password, values.remember)
      navigate(from, { replace: true })
    } catch (err) {
      setFormError(parseError(err).message)
    }
  }

  const toggle = () => {
    setReset((r) => !r)
    setFormError(null)
  }

  return (
    <section className="flex flex-col items-center justify-center">
      <motion.div
        key={String(reset)}
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.55 }}
        className="w-full max-w-[400px]"
      >
        <div className="ornament flex items-center justify-center">
          <Diamond />
        </div>
        <h1>{reset ? 'Reset Password' : 'Welcome Back'}</h1>
        <p className="intro text-center">
          {reset
            ? 'Passwords are reset by your shop administrator. Ask them to set a new one for you.'
            : 'Sign in to your jewellery workspace'}
        </p>

        {reset ? (
          <>
            {ADMIN_EMAIL && (
              <a
                href={'mailto:' + ADMIN_EMAIL + '?subject=' + encodeURIComponent('Password reset')}
                className="primary flex w-full items-center justify-center gap-3"
              >
                Email Administrator
                <ArrowRight size={20} />
              </a>
            )}
            <button className="mx-auto mt-6 block" onClick={toggle}>
              Back to Sign In
            </button>
          </>
        ) : (
          <>
            <Notice message={formError ? null : signedOutReason} role="status" className="notice-status -mt-6 mb-5 text-center" />
            <form onSubmit={handleSubmit(onSubmit)} noValidate>
              <fieldset disabled={isSubmitting}>
                <Field error={errors.email?.message} input={register('email', clearServerError)} />
                <Field password error={errors.password?.message} input={register('password', clearServerError)} />
                <div className="options flex items-center justify-between">
                  <label className="flex cursor-pointer items-center gap-2.5">
                    <span className="relative grid place-items-center">
                      <input type="checkbox" data-slot="checkbox" {...register('remember')} />
                      <span className="checkbox-tick pointer-events-none absolute inset-0 place-content-center" aria-hidden>
                        <Check className="size-3.5" />
                      </span>
                    </span>
                    Remember me
                  </label>
                  <button type="button" onClick={toggle}>
                    Forgot Password?
                  </button>
                </div>
                <motion.button
                  whileTap={{ scale: 0.985 }}
                  disabled={isSubmitting}
                  className="primary flex w-full items-center justify-center gap-3"
                  type="submit"
                >
                  {isSubmitting ? (
                    <>
                      <LoaderCircle className="animate-spin" size={19} />
                      Signing in…
                    </>
                  ) : (
                    <>
                      Sign In
                      <ArrowRight size={20} />
                    </>
                  )}
                </motion.button>
                <Notice message={formError} />
              </fieldset>
            </form>
            {IS_DEMO && (
              <DemoLogins
                onPick={(email, password) => {
                  setFormError(null)
                  setValue('email', email, { shouldValidate: true })
                  setValue('password', password, { shouldValidate: true })
                }}
              />
            )}
            <p className="security flex items-center justify-center gap-2">
              <ShieldCheck size={17} />
              Secure access for authorised personnel
            </p>
          </>
        )}
      </motion.div>
      <footer>
        Need help?{' '}
        {ADMIN_EMAIL ? <a href={'mailto:' + ADMIN_EMAIL}>Contact Administrator</a> : 'Contact your shop administrator.'}
        <small>© {new Date().getFullYear()} AURÉLLE. All rights reserved.</small>
      </footer>
    </section>
  )
}

export function LoginPage() {
  const { session } = useAuth()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/'

  if (session) return <Navigate to={from} replace />

  return (
    <MotionConfig reducedMotion="user">
      <main className="aurelle">
        <Gallery />
        <SignInPanel />
      </main>
    </MotionConfig>
  )
}
