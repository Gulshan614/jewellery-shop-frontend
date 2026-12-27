import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { auditApi } from '../api/admin'
import {
  EmptyState,
  EnumOptions,
  ErrorState,
  PageHeader,
  Pagination,
  Section,
  Spinner,
} from '../components/ui'
import { AUDIT_ACTIONS, label, type AuditAction } from '../types/enums'
import { dateTime, toLocalDateTime } from '../utils/format'

export function AuditLogsPage() {
  const [f, setF] = useState({ action: '' as AuditAction | '', actorUserId: '', targetId: '', fromDate: '', toDate: '' })
  const [page, setPage] = useState(0)
  const [direction, setDirection] = useState<'ASC' | 'DESC'>('DESC')
  const q = useQuery({
    queryKey: ['audit', f, page, direction],
    queryFn: () =>
      auditApi.search({
        action: f.action,
        actorUserId: f.actorUserId ? Number(f.actorUserId) : '',
        targetId: f.targetId ? Number(f.targetId) : '',
        fromDate: toLocalDateTime(f.fromDate),
        toDate: toLocalDateTime(f.toDate),
        page,
        size: 25,
        sortBy: 'createdAt',
        direction,
      }),
    placeholderData: keepPreviousData,
  })
  const set = (patch: Partial<typeof f>) => {
    setPage(0)
    setF((x) => ({ ...x, ...patch }))
  }

  return (
    <>
      <PageHeader title="Audit log" description="Who changed staff, metal rates and orders, and when." />
      <Section>
        <div className="grid grid-cols-2 gap-3 border-b border-line p-4 md:grid-cols-3 xl:grid-cols-6">
          <select className="input col-span-2 md:col-span-1" aria-label="Action" value={f.action} onChange={(e) => set({ action: e.target.value as AuditAction | '' })}>
            <EnumOptions values={AUDIT_ACTIONS} any="All actions" />
          </select>
          <input
            className="input"
            type="number"
            min="1"
            placeholder="User ID"
            aria-label="User ID"
            value={f.actorUserId}
            onChange={(e) => set({ actorUserId: e.target.value })}
          />
          <input
            className="input"
            type="number"
            min="1"
            placeholder="Record ID"
            aria-label="Record ID"
            value={f.targetId}
            onChange={(e) => set({ targetId: e.target.value })}
          />
          <input className="input" type="datetime-local" aria-label="From" value={f.fromDate} onChange={(e) => set({ fromDate: e.target.value })} />
          <input className="input" type="datetime-local" aria-label="To" value={f.toDate} onChange={(e) => set({ toDate: e.target.value })} />
          <select className="input" aria-label="Order" value={direction} onChange={(e) => setDirection(e.target.value as 'ASC' | 'DESC')}>
            <option value="DESC">Newest first</option>
            <option value="ASC">Oldest first</option>
          </select>
        </div>
        {q.isLoading ? (
          <Spinner />
        ) : q.error ? (
          <ErrorState error={q.error} onRetry={q.refetch} />
        ) : !q.data?.items.length ? (
          <EmptyState title="No entries match these filters" />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>When</th>
                    <th>Who</th>
                    <th>Action</th>
                    <th>Record</th>
                    <th>Details</th>
                  </tr>
                </thead>
                <tbody>
                  {q.data.items.map((a) => (
                    <tr key={a.id}>
                      <td className="whitespace-nowrap">{dateTime(a.createdAt)}</td>
                      <td>
                        {a.actorEmail ?? '—'}
                        {a.actorUserId && <span className="block text-xs text-ink-soft">User #{a.actorUserId}</span>}
                      </td>
                      <td className="whitespace-nowrap">{label(a.action)}</td>
                      <td className="whitespace-nowrap text-ink-soft">
                        {a.targetType ? `${label(a.targetType)} #${a.targetId ?? ''}` : '—'}
                      </td>
                      <td className="max-w-md wrap-break-word text-ink-soft">{a.details || '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination {...q.data} onChange={setPage} />
          </>
        )}
      </Section>
    </>
  )
}
