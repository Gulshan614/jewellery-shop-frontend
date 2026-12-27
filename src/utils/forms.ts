import type { FieldValues, Path, UseFormSetError } from 'react-hook-form'
import toast from 'react-hot-toast'
import { parseError } from '../api/errors'

/**
 * Put backend fieldErrors on the matching form fields and show the overall message
 * as a toast. Field names in the backend DTOs match the form field names.
 */
export function applyServerErrors<T extends FieldValues>(err: unknown, setError: UseFormSetError<T>) {
  const parsed = parseError(err)
  const entries = Object.entries(parsed.fieldErrors)
  for (const [field, message] of entries) {
    setError(field as Path<T>, { type: 'server', message })
  }
  toast.error(entries.length > 0 ? 'Some details need fixing. Check the highlighted fields.' : parsed.message)
}

/** Turn an empty number input into undefined so zod can treat it as missing. */
export const numberOrUndefined = (v: unknown) => (v === '' || v === null || Number.isNaN(v) ? undefined : Number(v))
