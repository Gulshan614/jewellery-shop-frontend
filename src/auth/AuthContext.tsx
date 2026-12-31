import { useQueryClient } from '@tanstack/react-query'
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { authApi } from '../api/auth'
import { setAuthToken, setUnauthorizedHandler } from '../api/client'
import type { LoginResponse } from '../types/api'
import type { Role } from '../types/enums'

const STORAGE_KEY = 'jms.session'

export interface Session {
  token: string
  userId: number
  name: string
  email: string
  role: Role
  /** Token expiry in ms since epoch, read from the JWT "exp" claim. */
  expiresAt: number | null
}

interface AuthState {
  session: Session | null
  /** `remember` keeps the session after the browser closes, until the token expires. */
  login: (email: string, password: string, remember?: boolean) => Promise<Session>
  logout: (reason?: string) => Promise<void>
  isAdmin: boolean
  /** Set when the user was signed out automatically, shown on the login page. */
  signedOutReason: string | null
}

const AuthContext = createContext<AuthState | null>(null)

function decodeExp(token: string): number | null {
  try {
    const payload = token.split('.')[1]
    const json = JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/')))
    return typeof json.exp === 'number' ? json.exp * 1000 : null
  } catch {
    return null
  }
}

/**
 * The session lives in sessionStorage (this tab only) by default. "Remember me" puts it in
 * localStorage so it survives closing the browser; the JWT expiry still ends it either way.
 */
function storageAreas(): Storage[] {
  const areas: Storage[] = []
  try {
    areas.push(sessionStorage)
  } catch {
    // Blocked storage (private mode, strict settings).
  }
  try {
    areas.push(localStorage)
  } catch {
    // Blocked storage.
  }
  return areas
}

function readStored(): Session | null {
  for (const area of storageAreas()) {
    try {
      const raw = area.getItem(STORAGE_KEY)
      if (!raw) continue
      const s = JSON.parse(raw) as Session
      if (s.expiresAt && s.expiresAt <= Date.now()) {
        area.removeItem(STORAGE_KEY)
        continue
      }
      return s
    } catch {
      // Unreadable entry; try the next area.
    }
  }
  return null
}

function writeStored(s: Session | null, remember = false) {
  for (const area of storageAreas()) {
    try {
      area.removeItem(STORAGE_KEY)
    } catch {
      // Storage can be unavailable (private mode).
    }
  }
  if (!s) return
  try {
    ;(remember ? localStorage : sessionStorage).setItem(STORAGE_KEY, JSON.stringify(s))
  } catch {
    // Storage can be unavailable (private mode); the session then lasts until refresh.
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient()
  const [session, setSession] = useState<Session | null>(() => {
    const s = readStored()
    setAuthToken(s?.token ?? null)
    return s
  })
  const [signedOutReason, setSignedOutReason] = useState<string | null>(null)

  const clear = useCallback(
    (reason?: string) => {
      setAuthToken(null)
      writeStored(null)
      setSession(null)
      setSignedOutReason(reason ?? null)
      queryClient.clear()
    },
    [queryClient],
  )

  const login = useCallback(async (email: string, password: string, remember = false) => {
    const res: LoginResponse = await authApi.login({ email, password })
    const s: Session = {
      token: res.accessToken,
      userId: res.userId,
      name: res.name,
      email: res.email,
      role: res.role,
      expiresAt: decodeExp(res.accessToken),
    }
    setAuthToken(s.token)
    writeStored(s, remember)
    setSignedOutReason(null)
    setSession(s)
    return s
  }, [])

  const logout = useCallback(
    async (reason?: string) => {
      try {
        await authApi.logout()
      } catch {
        // The token may already be expired or revoked; sign out locally either way.
      }
      clear(reason)
    },
    [clear],
  )

  // Any 401 from the API (expired or revoked token) signs the user out.
  useEffect(() => {
    setUnauthorizedHandler(() => clear('Your session has ended. Please sign in again.'))
    return () => setUnauthorizedHandler(null)
  }, [clear])

  // Sign out when the token's expiry time passes.
  useEffect(() => {
    if (!session?.expiresAt) return
    const ms = session.expiresAt - Date.now()
    const timer = window.setTimeout(
      () => clear('Your session expired. Please sign in again.'),
      Math.max(0, Math.min(ms, 2_147_000_000)),
    )
    return () => window.clearTimeout(timer)
  }, [session, clear])

  const value = useMemo<AuthState>(
    () => ({ session, login, logout, isAdmin: session?.role === 'ADMIN', signedOutReason }),
    [session, login, logout, signedOutReason],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth(): AuthState {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
