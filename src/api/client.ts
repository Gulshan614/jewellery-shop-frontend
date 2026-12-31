import axios from 'axios'

export const API_BASE_URL: string = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? ''

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { Accept: 'application/json' },
  // The token travels in the Authorization header; no cookies are used.
  withCredentials: false,
})

// Demo mode (npm run demo): answer every call from in-browser sample data instead of the network.
// The condition is a build-time constant, so the normal build drops this and the demo chunk.
if (import.meta.env.VITE_DEMO === 'true') {
  api.defaults.adapter = async (config) => (await import('../demo/adapter')).demoAdapter(config)
}

let currentToken: string | null = null
let onUnauthorized: (() => void) | null = null

export function setAuthToken(token: string | null) {
  currentToken = token
}

/** Registered once by AuthProvider so a 401 anywhere logs the user out. */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler
}

api.interceptors.request.use((config) => {
  if (currentToken) config.headers.set('Authorization', `Bearer ${currentToken}`)
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status
    const url: string = error?.config?.url ?? ''
    if (status === 401 && currentToken && !url.includes('/api/auth/')) onUnauthorized?.()
    return Promise.reject(error)
  },
)

/** Drop empty values so optional filters are not sent as "". */
export function cleanParams(params: object): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== '') out[key] = value
  }
  return out
}
