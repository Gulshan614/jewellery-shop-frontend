import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export const CURRENCIES = [
  { code: 'INR', name: 'Indian rupee', locale: 'en-IN' },
  { code: 'AED', name: 'UAE dirham', locale: 'en-AE' },
  { code: 'USD', name: 'US dollar', locale: 'en-US' },
  { code: 'GBP', name: 'Pound sterling', locale: 'en-GB' },
  { code: 'SGD', name: 'Singapore dollar', locale: 'en-SG' },
] as const

export interface ShopSettings {
  shopName: string
  tagline: string
  phone: string
  address: string
  gstin: string
  /** Used by the demo modules only; backend amounts are always rupees. */
  currency: string
  /** Tax % used by the demo modules only; orders and invoices are taxed by the backend. */
  taxRate: number
  /** Share of net sales assumed to be gross margin, for the dashboard's profit estimate. */
  marginPercent: number
  branches: string[]
  branch: string
}

interface SettingsState extends ShopSettings {
  save: (patch: Partial<ShopSettings>) => void
}

/** Shop settings kept in this browser: the backend has no settings endpoint yet. */
export const useSettings = create<SettingsState>()(
  persist(
    (set) => ({
      shopName: 'AURÉLLE',
      tagline: 'Fine gold, diamonds and platinum',
      phone: '',
      address: '',
      gstin: '',
      currency: 'INR',
      taxRate: 3,
      marginPercent: 14,
      branches: ['Main boutique'],
      branch: 'Main boutique',
      save: (patch) =>
        set((s) => {
          const next = { ...s, ...patch }
          if (!next.branches.includes(next.branch)) next.branch = next.branches[0]
          return next
        }),
    }),
    { name: 'aurelle.settings' },
  ),
)

/** Formats an amount held by a demo module in the currency chosen in Settings. */
export function studioMoney(value: number): string {
  const { currency } = useSettings.getState()
  const locale = CURRENCIES.find((c) => c.code === currency)?.locale ?? 'en-IN'
  return new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(value)
}
