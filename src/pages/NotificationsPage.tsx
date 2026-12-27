import { zodResolver } from '@hookform/resolvers/zod'
import { useQuery } from '@tanstack/react-query'
import { useMemo, useState } from 'react'
import { useForm } from 'react-hook-form'
import { z } from 'zod'
import { notificationsApi } from '../api/admin'
import {
  EmptyState,
  ErrorState,
  Field,
  FormActions,
  Modal,
  PageHeader,
  Pagination,
  Section,
  Spinner,
  StatusBadge,
} from '../components/ui'
import { dateTime } from '../utils/format'
import { applyServerErrors } from '../utils/forms'
import { useAction } from '../utils/hooks'
import { pageArray } from '../utils/page'

export function NotificationsPage() {
  const [type, setType] = useState('')
  const [recipient, setRecipient] = useState('')
  const [page, setPage] = useState(0)
  const [adding, setAdding] = useState(false)
  const q = useQuery({ queryKey: ['notifications'], queryFn: notificationsApi.list })

  const types = useMemo(() => Array.from(new Set((q.data ?? []).map((n) => n.type))).sort(), [q.data])
  const filtered = useMemo(() => {
    const r = recipient.trim().toLowerCase()
    return (q.data ?? [])
      .filter((n) => !type || n.type === type)
      .filter((n) => !r || n.recipient.toLowerCase().includes(r))
      .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
  }, [q.data, type, recipient])
  const paged = pageArray(filtered, page, 25)

  return (
    <>
      <PageHeader
        title="Notifications"
        description="Messages the system created, such as order updates and low-stock alerts. They are kept here in the app."
        actions={
          <button className="btn btn-primary" onClick={() => setAdding(true)}>
            New notification
          </button>
        }
      />
      <Section>
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 lg:max-w-2xl">
          <select
            className="input"
            aria-label="Type"
            value={type}
            onChange={(e) => {
              setType(e.target.value)
              setPage(0)
            }}
          >
            <option value="">All types</option>
            {types.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>
          <input
            className="input"
            placeholder="Recipient email"
            aria-label="Recipient"
            value={recipient}
            onChange={(e) => {
              setRecipient(e.target.value)
              setPage(0)
            }}
          />
        </div>
        {q.isLoading ? (
          <Spinner />
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={q.refetch} />
        ) : paged.items.length === 0 ? (
          <EmptyState title="No notifications">They appear here when orders change or stock runs low.</EmptyState>
        ) : (
          <>
            <ul className="divide-y divide-line">
              {paged.items.map((n) => (
                <li key={n.id} className="grid gap-1 px-4 py-3 sm:grid-cols-[1fr_auto]">
                  <div className="min-w-0">
                    <p className="text-sm">{n.message}</p>
                    <p className="mt-0.5 text-xs text-ink-soft">
                      {n.type} · to {n.recipient}
                      {n.lastError && <span className="text-ruby"> · {n.lastError}</span>}
                    </p>
                  </div>
                  <div className="flex items-start gap-3 sm:flex-col sm:items-end sm:gap-1">
                    <StatusBadge value={n.status} />
                    <span className="text-xs whitespace-nowrap text-ink-soft">{dateTime(n.createdAt)}</span>
                  </div>
                </li>
              ))}
            </ul>
            <Pagination {...paged} onChange={setPage} />
          </>
        )}
      </Section>
      <Modal open={adding} title="New notification" onClose={() => setAdding(false)}>
        {adding && <NotificationForm onDone={() => setAdding(false)} />}
      </Modal>
    </>
  )
}

const schema = z.object({
  recipient: z.email('Enter a valid email address').max(225),
  type: z.string().trim().min(1, 'Enter a type, such as GENERAL').max(50),
  message: z.string().trim().min(1, 'Enter the message').max(1000),
})
type Values = z.infer<typeof schema>

function NotificationForm({ onDone }: { onDone: () => void }) {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { type: 'GENERAL' } })
  const save = useAction(notificationsApi.create, {
    success: 'Notification saved',
    invalidate: [['notifications']],
    onSuccess: onDone,
  })
  return (
    <form noValidate className="space-y-4" onSubmit={handleSubmit((v) => save.mutate(v, { onError: (e) => applyServerErrors(e, setError) }))}>
      <Field label="Recipient email" error={errors.recipient?.message}>
        {(id) => <input id={id} type="email" className="input" aria-invalid={!!errors.recipient} {...register('recipient')} />}
      </Field>
      <Field label="Type" error={errors.type?.message}>
        {(id) => <input id={id} className="input" aria-invalid={!!errors.type} {...register('type')} />}
      </Field>
      <Field label="Message" error={errors.message?.message}>
        {(id) => <textarea id={id} rows={4} className="input" aria-invalid={!!errors.message} {...register('message')} />}
      </Field>
      <FormActions onCancel={onDone} submitLabel="Save notification" busy={save.isPending} />
    </form>
  )
}
