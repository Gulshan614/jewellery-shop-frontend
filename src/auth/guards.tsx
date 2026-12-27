import type { ReactNode } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router-dom'
import type { Role } from '../types/enums'
import { useAuth } from './AuthContext'

/** Sends signed-out visitors to the login page, remembering where they were going. */
export function RequireAuth() {
  const { session } = useAuth()
  const location = useLocation()
  if (!session) return <Navigate to="/login" replace state={{ from: location.pathname + location.search }} />
  return <Outlet />
}

/** Route-level role check. Staff who open an admin URL see a plain explanation. */
export function RequireRole({ role, children }: { role: Role; children: ReactNode }) {
  const { session } = useAuth()
  if (session?.role !== role) {
    return (
      <div className="mx-auto max-w-md py-24 text-center">
        <h1 className="text-2xl">Admins only</h1>
        <p className="mt-2 text-ink-soft">
          This page is available to shop admins. Ask an admin if you need something from it.
        </p>
      </div>
    )
  }
  return <>{children}</>
}

/** Renders children only for admins (for buttons and other inline controls). */
export function AdminOnly({ children }: { children: ReactNode }) {
  const { isAdmin } = useAuth()
  return isAdmin ? <>{children}</> : null
}
