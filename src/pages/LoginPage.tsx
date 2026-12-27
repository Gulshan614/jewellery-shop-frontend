import { zodResolver } from '@hookform/resolvers/zod'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'
import { z } from 'zod'
import { parseError } from '../api/errors'
import { useAuth } from '../auth/AuthContext'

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
    <div className="grid min-h-screen bg-velvet lg:grid-cols-[1.1fr_1fr]">
      <div className="hidden flex-col justify-between p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <svg viewBox="0 0 32 32" className="h-10 w-10" aria-hidden="true">
            <path d="M16 6l8 7-8 13-8-13z" fill="none" stroke="#D9B65C" strokeWidth="1.6" strokeLinejoin="round" />
            <path d="M8 13h16M12.5 13L16 26l3.5-13M12.5 13L16 6l3.5 7" fill="none" stroke="#D9B65C" strokeWidth="1" />
          </svg>
          <span className="font-display text-2xl">Jewellery Shop</span>
        </div>
        <div className="max-w-md">
          <p className="font-display text-5xl leading-[1.1] text-white">
            Rates, stock and bills for the counter.
          </p>
          <p className="mt-5 text-white/65">
            Set the day's gold and silver rates, sell from live stock, and bill customers with making
            charges and tax worked out for you.
          </p>
        </div>
        <p className="text-sm text-white/40">For shop staff only.</p>
      </div>

      <div className="flex items-center justify-center p-4 sm:p-8">
        <form
          onSubmit={handleSubmit(onSubmit)}
          className="w-full max-w-sm rounded-lg bg-white p-8 shadow-2xl shadow-black/20"
          noValidate
        >
          <h1 className="text-3xl text-velvet">Sign in</h1>
          <p className="mt-1 text-sm text-ink-soft">Use the email and password your shop admin gave you.</p>

          {(formError || signedOutReason) && (
            <p
              className={`mt-5 rounded-md px-3 py-2 text-sm ${
                formError ? 'bg-ruby-wash text-ruby' : 'bg-gold-wash text-[#6d531a]'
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
          <button type="submit" className="btn btn-primary mt-6 w-full py-2.5" disabled={isSubmitting}>
            {isSubmitting ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </div>
    </div>
  )
}
