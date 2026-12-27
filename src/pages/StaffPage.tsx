import { zodResolver } from '@hookform/resolvers/zod'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { staffApi } from '../api/auth'
import { useAuth } from '../auth/AuthContext'
import {
  ActiveBadge,
  ConfirmDialog,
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
import type { SalesStaff } from '../types/api'
import { label } from '../types/enums'
import { applyServerErrors } from '../utils/forms'
import { useAction } from '../utils/hooks'

export function StaffPage() {
  const { session } = useAuth()
  const [page, setPage] = useState(0)
  const [sort, setSort] = useState('name:ASC')
  const [editing, setEditing] = useState<SalesStaff | 'new' | null>(null)
  const [toggling, setToggling] = useState<SalesStaff | null>(null)
  const [sortBy, direction] = sort.split(':')

  const staff = useQuery({
    queryKey: ['staff', page, sort],
    queryFn: () => staffApi.list({ page, size: 20, sortBy, direction }),
    placeholderData: keepPreviousData,
  })
  const toggle = useAction((s: SalesStaff) => staffApi.setActive(s.id, !s.active), {
    success: (s) => `${s.name} can ${s.active ? 'now sign in' : 'no longer sign in'}`,
    invalidate: [['staff']],
    onSuccess: () => setToggling(null),
  })

  return (
    <>
      <PageHeader
        title="Staff"
        description="Sales staff can take orders, bill and record payments. Only admins can change prices, stock and staff."
        actions={
          <button className="btn btn-primary" onClick={() => setEditing('new')}>
            Add staff member
          </button>
        }
      />
      <Section>
        <div className="border-b border-line p-4">
          <select className="input max-w-xs" aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="name:ASC">Name, A to Z</option>
            <option value="email:ASC">Email</option>
            <option value="createdAt:DESC">Newest first</option>
          </select>
        </div>
        {staff.isLoading ? (
          <Spinner />
        ) : staff.error ? (
          <ErrorState error={staff.error} onRetry={staff.refetch} />
        ) : !staff.data?.items.length ? (
          <EmptyState title="No staff accounts yet">Add a staff member so they can sign in at the counter.</EmptyState>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {staff.data.items.map((s) => (
                    <tr key={s.id}>
                      <td className="font-medium">{s.name}</td>
                      <td>{s.email}</td>
                      <td>{label(s.role)}</td>
                      <td>
                        <ActiveBadge active={s.active} />
                      </td>
                      <td className="whitespace-nowrap text-right">
                        <button className="btn btn-ghost btn-sm" onClick={() => setEditing(s)}>
                          Edit
                        </button>
                        {s.id !== session?.userId && (
                          <button className="btn btn-ghost btn-sm" onClick={() => setToggling(s)}>
                            {s.active ? 'Deactivate' : 'Activate'}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination {...staff.data} onChange={setPage} />
          </>
        )}
      </Section>

      <Modal
        open={editing !== null}
        title={editing === 'new' ? 'Add staff member' : 'Edit staff member'}
        onClose={() => setEditing(null)}
      >
        {editing === 'new' && <CreateStaffForm onDone={() => setEditing(null)} />}
        {editing && editing !== 'new' && <EditStaffForm staff={editing} onDone={() => setEditing(null)} />}
      </Modal>
      <ConfirmDialog
        open={!!toggling}
        title={toggling?.active ? 'Deactivate staff member?' : 'Activate staff member?'}
        message={
          toggling?.active
            ? `${toggling.name} will not be able to sign in. Their past orders and payments stay as they are.`
            : `${toggling?.name} will be able to sign in again.`
        }
        confirmLabel={toggling?.active ? 'Deactivate' : 'Activate'}
        danger={toggling?.active}
        busy={toggle.isPending}
        onConfirm={() => toggling && toggle.mutate(toggling)}
        onClose={() => setToggling(null)}
      />
    </>
  )
}

const createSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name').max(100),
  email: z.email('Enter a valid email address').max(150),
  password: z.string().min(12, 'Use at least 12 characters').max(72, 'Use at most 72 characters'),
})
type CreateValues = z.infer<typeof createSchema>

function CreateStaffForm({ onDone }: { onDone: () => void }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<CreateValues>({ resolver: zodResolver(createSchema) })
  const save = useAction(staffApi.create, { success: (s) => `${s.name} can now sign in`, invalidate: [['staff']], onSuccess: onDone })
  return (
    <form noValidate className="space-y-4" onSubmit={handleSubmit((v) => save.mutate(v, { onError: (e) => applyServerErrors(e, setError) }))}>
      <Field label="Name" error={errors.name?.message}>
        {(id) => <input id={id} className="input" aria-invalid={!!errors.name} {...register('name')} />}
      </Field>
      <Field label="Email" error={errors.email?.message} hint="They sign in with this email">
        {(id) => <input id={id} type="email" className="input" aria-invalid={!!errors.email} {...register('email')} />}
      </Field>
      <Field label="Temporary password" error={errors.password?.message} hint="12 to 72 characters. Share it with them in person.">
        {(id) => (
          <input id={id} type="text" autoComplete="new-password" className="input" aria-invalid={!!errors.password} {...register('password')} />
        )}
      </Field>
      <FormActions onCancel={onDone} submitLabel="Add staff member" busy={save.isPending} />
    </form>
  )
}

const editSchema = createSchema.pick({ name: true, email: true })
type EditValues = z.infer<typeof editSchema>

function EditStaffForm({ staff, onDone }: { staff: SalesStaff; onDone: () => void }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<EditValues>({ resolver: zodResolver(editSchema), defaultValues: { name: staff.name, email: staff.email } })
  const save = useAction((v: EditValues) => staffApi.update(staff.id, v), {
    success: (s) => `${s.name} saved`,
    invalidate: [['staff']],
    onSuccess: onDone,
  })
  return (
    <form noValidate className="space-y-4" onSubmit={handleSubmit((v) => save.mutate(v, { onError: (e) => applyServerErrors(e, setError) }))}>
      <Field label="Name" error={errors.name?.message}>
        {(id) => <input id={id} className="input" aria-invalid={!!errors.name} {...register('name')} />}
      </Field>
      <Field label="Email" error={errors.email?.message}>
        {(id) => <input id={id} type="email" className="input" aria-invalid={!!errors.email} {...register('email')} />}
      </Field>
      <FormActions onCancel={onDone} submitLabel="Save changes" busy={save.isPending} />
    </form>
  )
}
