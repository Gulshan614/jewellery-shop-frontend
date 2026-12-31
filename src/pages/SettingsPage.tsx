import { zodResolver } from '@hookform/resolvers/zod'
import { Check, ExternalLink, Minus } from 'lucide-react'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import toast from 'react-hot-toast'
import { Link, useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { API_BASE_URL } from '../api/client'
import { useAuth } from '../auth/AuthContext'
import { ConfirmDialog, Field, PageHeader, Section, Tabs } from '../components/ui'
import { CURRENCIES, useSettings } from '../stores/settings'
import { useStudio } from '../stores/studio'
import { useUi } from '../stores/ui'
import { AppearanceActions, AppearanceEditor } from '../components/appearance/AppearanceEditor'

const TABS = ['look', 'shop', 'money', 'roles', 'data'] as const
type Tab = (typeof TABS)[number]

export function SettingsPage() {
  const [params, setParams] = useSearchParams()
  const tab = TABS.find((t) => t === params.get('tab')) ?? 'look'
  const setTab = (t: Tab) => setParams(t === 'look' ? {} : { tab: t }, { replace: true })
  return (
    <>
      <PageHeader title="Settings" description="Kept in this browser. Other computers and staff have their own." />
      <Tabs
        value={tab}
        onChange={setTab}
        options={[
          { value: 'look', label: 'Appearance' },
          { value: 'shop', label: 'Shop' },
          { value: 'money', label: 'Money and tax' },
          { value: 'roles', label: 'Roles' },
          { value: 'data', label: 'Demo data' },
        ]}
      />
      <div className="mt-6">
        {tab === 'look' && <Appearance />}
        {tab === 'shop' && <Shop />}
        {tab === 'money' && <Money />}
        {tab === 'roles' && <Roles />}
        {tab === 'data' && <Data />}
      </div>
    </>
  )
}

function Appearance() {
  const { collapsed, toggleSidebar, draft } = useUi()
  return (
    <>
      <AppearanceEditor wide />
      <label className="mt-8 flex items-center gap-3 text-sm">
        <input type="checkbox" className="h-4 w-4 accent-brand-solid" checked={collapsed} onChange={toggleSidebar} />
        Show the side menu as icons only
      </label>
      <div className="panel sticky bottom-24 z-10 mt-8 px-5 py-4 lg:bottom-4">
        <p className="mb-3 text-sm text-ink-soft">{draft ? 'You are previewing changes. Apply them to keep them.' : 'Changes show straight away and are kept once you apply them.'}</p>
        <AppearanceActions />
      </div>
    </>
  )
}

const shopSchema = z.object({
  shopName: z.string().trim().min(1, 'Enter the shop name.').max(60),
  tagline: z.string().trim().max(90),
  phone: z.string().trim().max(20),
  address: z.string().trim().max(200),
  gstin: z.union([z.literal(''), z.string().trim().toUpperCase().regex(/^\d{2}[A-Z]{5}\d{4}[A-Z][A-Z\d]Z[A-Z\d]$/, 'Enter a 15-character GSTIN, or leave it empty.')]),
  branches: z.string().refine((v) => v.split('\n').some((b) => b.trim()), 'Enter at least one branch.'),
})

function Shop() {
  const { shopName, tagline, phone, address, gstin, branches, save } = useSettings()
  const { register, handleSubmit, formState } = useForm<z.infer<typeof shopSchema>>({
    resolver: zodResolver(shopSchema),
    defaultValues: { shopName, tagline, phone, address, gstin, branches: branches.join('\n') },
  })
  const e = formState.errors
  return (
    <Section title="Shop details" className="max-w-3xl">
      <form
        noValidate
        className="grid gap-4 p-6 sm:grid-cols-2"
        onSubmit={handleSubmit((v) => {
          save({ ...v, branches: [...new Set(v.branches.split('\n').map((b) => b.trim()).filter(Boolean))] })
          toast.success('Shop details saved')
        })}
      >
        <Field label="Shop name" error={e.shopName?.message}>
          {(id) => <input id={id} className="input" aria-invalid={!!e.shopName} {...register('shopName')} />}
        </Field>
        <Field label="Tagline" error={e.tagline?.message}>
          {(id) => <input id={id} className="input" {...register('tagline')} />}
        </Field>
        <Field label="Phone" error={e.phone?.message}>
          {(id) => <input id={id} type="tel" className="input" {...register('phone')} />}
        </Field>
        <Field label="GSTIN" error={e.gstin?.message}>
          {(id) => <input id={id} className="input uppercase" aria-invalid={!!e.gstin} {...register('gstin')} />}
        </Field>
        <Field label="Address" error={e.address?.message} className="sm:col-span-2">
          {(id) => <textarea id={id} rows={2} className="input" {...register('address')} />}
        </Field>
        <Field label="Branches" error={e.branches?.message} hint="One per line. With two or more, a branch switcher appears in the top bar." className="sm:col-span-2">
          {(id) => <textarea id={id} rows={3} className="input" {...register('branches')} />}
        </Field>
        <p className="text-xs text-ink-soft sm:col-span-2">Printed invoices use the shop details set on the server, not these.</p>
        <div className="sm:col-span-2">
          <button type="submit" className="btn btn-primary">
            Save shop details
          </button>
        </div>
      </form>
    </Section>
  )
}

const percent = (max: number) => z.string().refine((v) => v.trim() !== '' && Number(v) >= 0 && Number(v) <= max, `Enter a number from 0 to ${max}.`)
const moneySchema = z.object({ currency: z.string(), taxRate: percent(50), marginPercent: percent(100) })

function Money() {
  const s = useSettings()
  const { register, handleSubmit, formState } = useForm<z.infer<typeof moneySchema>>({
    resolver: zodResolver(moneySchema),
    defaultValues: { currency: s.currency, taxRate: String(s.taxRate), marginPercent: String(s.marginPercent) },
  })
  const e = formState.errors
  return (
    <Section title="Money and tax" className="max-w-3xl">
      <form
        noValidate
        className="grid gap-4 p-6 sm:grid-cols-2"
        onSubmit={handleSubmit((v) => {
          s.save({ currency: v.currency, taxRate: Number(v.taxRate), marginPercent: Number(v.marginPercent) })
          toast.success('Money settings saved')
        })}
      >
        <Field label="Currency" hint="For the demo modules. Sales are always in rupees.">
          {(id) => (
            <select id={id} className="input" {...register('currency')}>
              {CURRENCIES.map((c) => (
                <option key={c.code} value={c.code}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          )}
        </Field>
        <Field label="Repair tax (%)" error={e.taxRate?.message} hint="Shown on repair totals. Orders are taxed by the server.">
          {(id) => <input id={id} type="number" min="0" step="0.1" className="input" aria-invalid={!!e.taxRate} {...register('taxRate')} />}
        </Field>
        <Field label="Profit margin (%)" error={e.marginPercent?.message} hint="Used for every profit estimate.">
          {(id) => <input id={id} type="number" min="0" step="0.1" className="input" aria-invalid={!!e.marginPercent} {...register('marginPercent')} />}
        </Field>
        <div className="self-end pb-5">
          <button type="submit" className="btn btn-primary">
            Save money settings
          </button>
        </div>
      </form>
    </Section>
  )
}

const RIGHTS: [string, boolean, boolean][] = [
  ['Sell, bill and take payments', true, true],
  ['Customers and orders', true, true],
  ['Browse products and stock', true, true],
  ['Add or change products', true, false],
  ['Set metal rates', true, false],
  ['Refund payments', true, false],
  ['Reports, profit and accounts', true, false],
  ['Staff, notifications and audit log', true, false],
]

function Roles() {
  const { isAdmin } = useAuth()
  return (
    <Section title="Roles and permissions" className="max-w-3xl" actions={isAdmin ? <Link to="/staff" className="btn btn-secondary btn-sm">Manage staff</Link> : undefined}>
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>What they can do</th>
              <th>Admin</th>
              <th>Sales staff</th>
            </tr>
          </thead>
          <tbody>
            {RIGHTS.map(([what, admin, staff]) => (
              <tr key={what}>
                <td>{what}</td>
                <td>
                  <Allowed yes={admin} />
                </td>
                <td>
                  <Allowed yes={staff} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="px-5 py-4 text-xs text-ink-soft">The server decides these two roles, so they cannot be changed here.</p>
    </Section>
  )
}

function Allowed({ yes }: { yes: boolean }) {
  return yes ? <Check className="h-4 w-4 text-leaf" aria-label="Yes" /> : <Minus className="h-4 w-4 text-ink-soft" aria-label="No" />
}

function Data() {
  const { resetSample, clearAll } = useStudio()
  const [ask, setAsk] = useState<'reset' | 'clear' | null>(null)
  return (
    <div className="max-w-3xl space-y-6">
      <Section title="Demo module records">
        <div className="space-y-4 p-6 text-sm">
          <p>Repairs, custom jewellery, old gold, purchases, suppliers, expenses and wishlists are stored in this browser. Your products, customers, orders and payments are not affected by these buttons.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" className="btn btn-secondary" onClick={() => setAsk('reset')}>
              Restore sample records
            </button>
            <button type="button" className="btn btn-danger" onClick={() => setAsk('clear')}>
              Delete all demo records
            </button>
          </div>
        </div>
      </Section>
      <Section title="Online payment desk">
        <div className="flex flex-wrap items-center justify-between gap-4 p-6 text-sm">
          <p>For UPI checkout, when the gateway is switched on.</p>
          <a href={`${API_BASE_URL}/gateway.html`} target="_blank" rel="noreferrer" className="btn btn-secondary">
            <ExternalLink className="h-4 w-4" aria-hidden="true" /> Open desk
          </a>
        </div>
      </Section>
      <ConfirmDialog
        open={!!ask}
        title={ask === 'reset' ? 'Restore sample records?' : 'Delete all demo records?'}
        message="Everything recorded in the demo modules in this browser will be replaced. This cannot be undone."
        confirmLabel={ask === 'reset' ? 'Restore samples' : 'Delete records'}
        danger
        onClose={() => setAsk(null)}
        onConfirm={() => {
          if (ask === 'reset') resetSample()
          else clearAll()
          toast.success(ask === 'reset' ? 'Sample records restored' : 'Demo records deleted')
          setAsk(null)
        }}
      />
    </div>
  )
}
