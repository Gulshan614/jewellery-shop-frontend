import { AxiosError } from 'axios'

/** Backend error body (common/response/ApiError). */
export interface ApiErrorBody {
  timestamp?: string
  status?: number
  error?: string
  message?: string
  path?: string
  fieldErrors?: Record<string, string> | null
}

export interface ParsedError {
  status: number
  message: string
  fieldErrors: Record<string, string>
}

export function parseError(err: unknown): ParsedError {
  if (err instanceof AxiosError) {
    if (!err.response) {
      return {
        status: 0,
        message: 'Cannot reach the server. Check that the backend is running.',
        fieldErrors: {},
      }
    }
    const status = err.response.status
    const body = err.response.data as ApiErrorBody | string | undefined
    if (body && typeof body === 'object') {
      return {
        status,
        message: body.message || body.error || `Request failed (${status})`,
        fieldErrors: body.fieldErrors ?? {},
      }
    }
    return { status, message: `Request failed (${status})`, fieldErrors: {} }
  }
  if (err instanceof Error) return { status: 0, message: err.message, fieldErrors: {} }
  return { status: 0, message: 'Something went wrong', fieldErrors: {} }
}

/** One line suitable for a toast. Validation errors list the fields that failed. */
export function errorMessage(err: unknown): string {
  const parsed = parseError(err)
  const fields = Object.entries(parsed.fieldErrors)
  if (fields.length > 0) {
    return fields.map(([field, msg]) => `${field}: ${msg}`).join('; ')
  }
  return parsed.message
}
