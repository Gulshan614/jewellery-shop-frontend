import { zodResolver } from '@hookform/resolvers/zod'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { z } from 'zod'
import { customersApi } from '../api/sales'
import {
  ActiveBadge,
  EmptyState,
  ErrorState,
  Field,
  FormActions,
  Modal,
  PageHeader,
  Pagination,
  Section,
  Spinner,
} from '../components/ui'
import type { Customer } from '../types/api'
import { dateOnly } from '../utils/format'
import { applyServerErrors } from '../utils/forms'
import { useAction, useCustomers } from '../utils/hooks'
import { pageArray } from '../utils/page'

export function CustomersPage() {
  const navigate = useNavigate()
  const customers = useCustomers()
  const [query, setQuery] = useState('')
  const [showInactive, setShowInactive] = useState(false)
  const [page, setPage] = useState(0)
  const [params] = useSearchParams()
  const [adding, setAdding] = useState(params.has('new'))

  // The API returns every customer in one list, so search and paging happen here.
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return (customers.data ?? [])
      .filter((c) => showInactive || c.active)
      .filter(
        (c) =>
          !q ||
          c.name.toLowerCase().includes(q) ||
          c.phone.includes(q) ||
          c.email.toLowerCase().includes(q),
      )
      .sort((a, b) => a.name.localeCompare(b.name))
  }, [customers.data, query, showInactive])
  const paged = pageArray(filtered, page, 20)

  return (
    <>
      <PageHeader
        title="Customers"
        description="Find a customer by name, mobile number or email before starting an order."
        actions={
          <button className="btn btn-primary" onClick={() => setAdding(true)}>
            Add customer
          </button>
        }
      />
      <Section>
        <div className="flex flex-wrap items-center gap-4 border-b border-line p-4">
          <input
            className="input max-w-md"
            placeholder="Name, mobile number or email"
            aria-label="Search customers"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setPage(0)
            }}
            autoFocus
          />
          <label className="flex items-center gap-2 text-sm text-ink-soft">
            <input
              type="checkbox"
              checked={showInactive}
              onChange={(e) => {
                setShowInactive(e.target.checked)
                setPage(0)
              }}
              className="accent-brand"
            />
            Include inactive customers
          </label>
        </div>
        {customers.isLoading ? (
          <Spinner />
        ) : customers.error ? (
          <ErrorState error={customers.error} onRetry={customers.refetch} />
        ) : paged.items.length === 0 ? (
          <EmptyState title={query ? 'No customer matches that search' : 'No customers yet'}>
            Add the customer to start their first order.
          </EmptyState>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Mobile</th>
                    <th>Email</th>
                    <th>Address</th>
                    <th>Since</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody className="stagger-rows">
                  {paged.items.map((c) => (
                    <tr key={c.id} data-clickable="true" onClick={() => navigate(`/customers/${c.id}`)}>
                      <td className="font-medium">{c.name}</td>
                      <td className="whitespace-nowrap">{c.phone}</td>
                      <td>{c.email}</td>
                      <td className="max-w-[18rem] truncate text-ink-soft" title={c.address}>
                        {c.address}
                      </td>
                      <td className="whitespace-nowrap text-ink-soft">{dateOnly(c.createdAt)}</td>
                      <td>
                        <ActiveBadge active={c.active} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination {...paged} onChange={setPage} />
          </>
        )}
      </Section>
      <Modal open={adding} title="Add customer" onClose={() => setAdding(false)}>
        <CustomerForm
          customer={null}
          onDone={(c) => {
            setAdding(false)
            if (c) navigate(`/customers/${c.id}`)
          }}
        />
      </Modal>
    </>
  )
}

const customerSchema = z.object({
  name: z.string().trim().min(1, 'Enter the customer name').max(100),
  phone: z.string().trim().regex(/^[0-9]{10}$/, 'Enter a 10-digit mobile number'),
  email: z
    .string()
    .trim()
    .max(150)
    .regex(/^[A-Za-z0-9+_.-]+@[A-Za-z0-9-]+\.[A-Za-z]{2,}$/, 'Enter a valid email address'),
  address: z.string().trim().min(1, 'Enter the address').max(255),
})
type CustomerValues = z.infer<typeof customerSchema>

export function CustomerForm({
  customer,
  onDone,
}: {
  customer: Customer | null
  onDone: (saved?: Customer) => void
}) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CustomerValues>({
    resolver: zodResolver(customerSchema),
    defaultValues: customer
      ? { name: customer.name, phone: customer.phone, email: customer.email, address: customer.address }
      : undefined,
  })
  const save = useAction(
    (v: CustomerValues) => (customer ? customersApi.update(customer.id, v) : customersApi.create(v)),
    {
      success: (c) => (customer ? `${c.name} saved` : `${c.name} added`),
      invalidate: [['customers']],
      onSuccess: (c) => onDone(c),
    },
  )
  return (
    <form
      noValidate
      className="grid gap-4 sm:grid-cols-2"
      onSubmit={handleSubmit((v) => save.mutate(v, { onError: (err) => applyServerErrors(err, setError) }))}
    >
      <Field label="Name" error={errors.name?.message} className="sm:col-span-2">
        {(id) => <input id={id} className="input" aria-invalid={!!errors.name} {...register('name')} />}
      </Field>
      <Field label="Mobile number" error={errors.phone?.message}>
        {(id) => (
          <input
            id={id}
            className="input"
            inputMode="numeric"
            maxLength={10}
            aria-invalid={!!errors.phone}
            {...register('phone')}
          />
        )}
      </Field>
      <Field label="Email" error={errors.email?.message}>
        {(id) => <input id={id} type="email" className="input" aria-invalid={!!errors.email} {...register('email')} />}
      </Field>
      <Field label="Address" error={errors.address?.message} className="sm:col-span-2">
        {(id) => (
          <textarea id={id} rows={2} className="input" aria-invalid={!!errors.address} {...register('address')} />
        )}
      </Field>
      <div className="sm:col-span-2">
        <FormActions
          onCancel={() => onDone()}
          submitLabel={customer ? 'Save changes' : 'Add customer'}
          busy={save.isPending}
        />
      </div>
    </form>
  )
}
