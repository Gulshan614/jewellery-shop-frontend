import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { customersApi, ordersApi } from '../api/sales'
import { AdminOnly } from '../auth/guards'
import {
  ActiveBadge,
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Facts,
  Modal,
  PageHeader,
  Pagination,
  Section,
  Spinner,
  StatusBadge,
} from '../components/ui'
import { dateOnly, dateTime, money } from '../utils/format'
import { CustomerPerks } from '../components/CustomerPerks'
import { useAction } from '../utils/hooks'
import { CustomerForm } from './CustomersPage'

export function CustomerDetailPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const [editing, setEditing] = useState(false)
  const [toggling, setToggling] = useState(false)
  const [page, setPage] = useState(0)

  const customer = useQuery({ queryKey: ['customers', id], queryFn: () => customersApi.get(id) })
  const orders = useQuery({
    queryKey: ['orders', 'search', { customerId: id, page }],
    queryFn: () => ordersApi.search({ customerId: id, page, size: 10 }),
    placeholderData: keepPreviousData,
  })
  const toggle = useAction(
    () => (customer.data?.active ? customersApi.deactivate(id) : customersApi.activate(id)),
    {
      success: customer.data?.active ? 'Customer deactivated' : 'Customer activated',
      invalidate: [['customers']],
      onSuccess: () => setToggling(false),
    },
  )

  if (customer.isLoading) return <Spinner />
  if (customer.error) return <ErrorState error={customer.error} onRetry={customer.refetch} />
  const c = customer.data!

  return (
    <>
      <p className="mb-2 text-sm">
        <Link to="/customers" className="text-ink-soft hover:text-ink">
          ← Customers
        </Link>
      </p>
      <PageHeader
        title={c.name}
        description={<ActiveBadge active={c.active} />}
        actions={
          <>
            <button className="btn btn-secondary" onClick={() => setEditing(true)}>
              Edit details
            </button>
            <AdminOnly>
              <button className="btn btn-secondary" onClick={() => setToggling(true)}>
                {c.active ? 'Deactivate' : 'Activate'}
              </button>
            </AdminOnly>
            {c.active && (
              <button className="btn btn-primary" onClick={() => navigate(`/orders/new?customerId=${c.id}`)}>
                New order
              </button>
            )}
          </>
        }
      />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[18rem_minmax(0,1fr)]">
        <div className="space-y-6">
        <Section title="Contact">
          <Facts
            items={[
              ['Mobile', c.phone],
              ['Email', c.email],
              ['Address', c.address],
              ['Customer since', dateOnly(c.createdAt)],
            ]}
          />
        </Section>
        <CustomerPerks customerId={id} />
        </div>
        <Section title="Orders" className="self-start">
          {orders.isLoading ? (
            <Spinner />
          ) : orders.error ? (
            <ErrorState error={orders.error} onRetry={orders.refetch} />
          ) : !orders.data?.items.length ? (
            <EmptyState title="No orders yet" />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Date</th>
                      <th>Status</th>
                      <th>Payment</th>
                      <th className="num">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.data.items.map((o) => (
                      <tr key={o.id} data-clickable="true" onClick={() => navigate(`/orders/${o.id}`)}>
                        <td className="font-medium">{o.orderNumber}</td>
                        <td className="whitespace-nowrap text-ink-soft">{dateTime(o.createdAt)}</td>
                        <td>
                          <StatusBadge value={o.orderStatus} />
                        </td>
                        <td>
                          <StatusBadge value={o.paymentStatus} />
                        </td>
                        <td className="num font-medium">{money(o.totalAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination {...orders.data} onChange={setPage} />
            </>
          )}
        </Section>
      </div>

      <Modal open={editing} title="Edit customer" onClose={() => setEditing(false)}>
        {editing && <CustomerForm customer={c} onDone={() => setEditing(false)} />}
      </Modal>
      <ConfirmDialog
        open={toggling}
        title={c.active ? 'Deactivate customer?' : 'Activate customer?'}
        message={
          c.active
            ? `${c.name} will not be available for new orders, and pending orders for them cannot be confirmed.`
            : `${c.name} can place orders again.`
        }
        confirmLabel={c.active ? 'Deactivate' : 'Activate'}
        danger={c.active}
        busy={toggle.isPending}
        onConfirm={() => toggle.mutate(undefined)}
        onClose={() => setToggling(false)}
      />
    </>
  )
}
