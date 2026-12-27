import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { parseError } from '../api/errors'
import { useAuth } from '../auth/AuthContext'
import { BrandMark, Jewel } from '../components/Jewel'

const schema = z.object({
  email: z.email('Enter a valid email address').max(150),
  password: z.string().min(1, 'Enter your password').max(72),
})
type FormValues = z.infer<typeof schema>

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
      <div className="relative hidden flex-col justify-between overflow-hidden bg-maroon-velvet p-12 text-white lg:flex">
        <div className="absolute inset-y-0 right-0 w-[3px] bg-gold-sheen" aria-hidden="true" />
        <div className="relative flex items-center gap-3">
          <BrandMark className="h-11 w-11" />
          <span className="font-brand text-2xl font-semibold tracking-[0.14em]">Jewellery Shop</span>
        </div>
        <div className="relative">
          <div className="mb-10 flex items-end gap-5 text-gold-light">
            <Jewel kind="necklace" className="h-24 w-24" strokeWidth={1.1} />
            <Jewel kind="ring" className="h-16 w-16" strokeWidth={1.2} />
            <Jewel kind="earrings" className="h-20 w-20" strokeWidth={1.1} />
            <Jewel kind="bangle" className="h-16 w-16" strokeWidth={1.2} />
          </div>
          <p className="max-w-md font-display text-5xl font-semibold leading-[1.08] text-white">
            Every piece, every rate, <span className="italic text-gold-light">beautifully kept.</span>
          </p>
          <p className="mt-5 max-w-md text-white/70">
            Set the day's gold and silver rates, sell from live stock, and bill customers with making charges and
            tax worked out for you.
          </p>
        </div>
        <p className="relative text-sm text-white/45">For shop staff only.</p>
      </div>

      <div className="flex items-center justify-center p-4 sm:p-8">
        <form onSubmit={handleSubmit(onSubmit)} className="w-full max-w-sm" noValidate>
          <div className="mb-8 flex items-center gap-3 lg:hidden">
            <span className="rounded-full bg-maroon p-1.5">
              <BrandMark className="h-8 w-8" />
            </span>
            <span className="font-brand text-xl font-semibold tracking-[0.12em] text-maroon">Jewellery Shop</span>
          </div>
          <h1 className="text-4xl text-maroon">Welcome back</h1>
          <p className="mt-1 text-sm text-ink-soft">Use the email and password your shop admin gave you.</p>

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

          <div className="mt-6 space-y-4">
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
          <button type="submit" className="btn btn-primary mt-8 w-full py-3 text-base" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  )
}
