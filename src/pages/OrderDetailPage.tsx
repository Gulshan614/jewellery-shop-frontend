import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { billingApi, customersApi, ordersApi } from '../api/sales'
import { AdminOnly } from '../auth/guards'
import {
  ConfirmDialog,
  EmptyState,
  ErrorState,
  Facts,
  PageHeader,
  Section,
  Spinner,
  StatusBadge,
} from '../components/ui'
import {
  ORDER_PAYMENT_STATUS_NEXT,
  ORDER_STATUS_NEXT,
  label,
  type OrderPaymentStatus,
  type OrderStatus,
} from '../types/enums'
import { dateTime, money, weight } from '../utils/format'
import { useAction } from '../utils/hooks'
import { openInvoicePrint } from '../utils/print'

const INVOICEABLE: OrderStatus[] = ['CONFIRMED', 'READY_FOR_BILLING']

const STATUS_HELP: Partial<Record<OrderStatus, string>> = {
  CONFIRMED: 'Takes the pieces out of stock. Fails if there is not enough stock.',
  CANCELLED: 'Puts any reserved stock back. A paid invoice blocks cancelling.',
  REJECTED: 'Turns the order down without touching stock.',
}

const ACTION_TEXT: Record<OrderStatus, string> = {
  PENDING: 'Back to pending',
  CONFIRMED: 'Confirm order',
  IN_PROGRESS: 'Start work',
  READY_FOR_BILLING: 'Ready for billing',
  COMPLETED: 'Mark completed',
  DELIVERED: 'Mark delivered',
  CANCELLED: 'Cancel order',
  REJECTED: 'Reject order',
}

export function OrderDetailPage() {
  const id = Number(useParams().id)
  const navigate = useNavigate()
  const [nextStatus, setNextStatus] = useState<OrderStatus | null>(null)
  const [nextPayment, setNextPayment] = useState<OrderPaymentStatus | null>(null)

  const order = useQuery({ queryKey: ['orders', id], queryFn: () => ordersApi.get(id) })
  const customerId = order.data?.customerId
  const customer = useQuery({
    queryKey: ['customers', customerId],
    queryFn: () => customersApi.get(customerId!),
    enabled: !!customerId,
  })
  const invoices = useQuery({ queryKey: ['invoices', 'order', id], queryFn: () => billingApi.forOrder(id) })

  const changeStatus = useAction((s: OrderStatus) => ordersApi.setStatus(id, s), {
    success: (o) => `Order is now ${label(o.orderStatus).toLowerCase()}`,
    invalidate: [['orders'], ['inventory'], ['invoices'], ['reports']],
    onSuccess: () => setNextStatus(null),
  })
  const changePayment = useAction((s: OrderPaymentStatus) => ordersApi.setPaymentStatus(id, s), {
    success: (o) => `Payment status set to ${label(o.paymentStatus).toLowerCase()}`,
    invalidate: [['orders']],
    onSuccess: () => setNextPayment(null),
  })
  const makeInvoice = useAction(() => billingApi.createInvoice(id), {
    success: (inv) => `Invoice ${inv.invoiceNumber} generated`,
    invalidate: [['invoices'], ['orders']],
    onSuccess: (inv) => navigate(`/invoices/${inv.id}`),
  })

  if (order.isLoading) return <Spinner />
  if (order.error) return <ErrorState error={order.error} onRetry={order.refetch} />
  const o = order.data!
  const next = ORDER_STATUS_NEXT[o.orderStatus]
  const terminal = o.orderStatus === 'CANCELLED' || o.orderStatus === 'REJECTED'
  const paymentNext = ORDER_PAYMENT_STATUS_NEXT[o.paymentStatus].filter((s) => !terminal || s === 'REFUNDED')
  const activeInvoice = (invoices.data ?? []).find((i) => i.status !== 'CANCELLED')
  const canInvoice = INVOICEABLE.includes(o.orderStatus) && !activeInvoice

  return (
    <>
      <p className="mb-2 text-sm">
        <Link to="/orders" className="text-ink-soft hover:text-ink">
          ← Orders
        </Link>
      </p>
      <PageHeader
        title={`Order ${o.orderNumber}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge value={o.orderStatus} />
            <StatusBadge value={o.paymentStatus} />
            <span>Created {dateTime(o.createdAt)}{o.createdBy ? ` by ${o.createdBy}` : ''}</span>
          </span>
        }
        actions={next.map((s) => (
          <button
            key={s}
            className={`btn ${s === 'CANCELLED' || s === 'REJECTED' ? 'btn-secondary' : 'btn-primary'}`}
            onClick={() => setNextStatus(s)}
          >
            {ACTION_TEXT[s]}
          </button>
        ))}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <Section title="Pieces">
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="min-w-52">Product</th>
                    <th className="num">Qty</th>
                    <th className="num">Net weight (each)</th>
                    <th className="num">Rate / g</th>
                    <th className="num">Metal value (each)</th>
                    <th className="num">Making (each)</th>
                    <th className="num">Line total</th>
                  </tr>
                </thead>
                <tbody>
                  {o.items.map((i) => (
                    <tr key={i.id}>
                      <td>
                        <p className="font-medium">{i.productName}</p>
                        <p className="text-xs text-ink-soft">{i.productSku}</p>
                      </td>
                      <td className="num">{i.quantity}</td>
                      <td className="num">{weight(i.netWeight)}</td>
                      <td className="num">{money(i.ratePerGram)}</td>
                      <td className="num">{money(i.metalValue)}</td>
                      <td className="num">{money(i.makingCharge)}</td>
                      <td className="num font-medium">{money(i.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <dl className="ml-auto max-w-xs space-y-1.5 border-t border-line p-4 text-sm">
              <Row k="Subtotal" v={money(o.subtotalAmount)} />
              <Row k="Discount" v={o.discountAmount ? `− ${money(o.discountAmount)}` : money(0)} />
              <Row k={`Tax (${o.taxRatePercent}%)`} v={money(o.taxAmount)} />
              <div className="flex justify-between border-t border-line pt-2 text-base">
                <dt className="font-display text-maroon">Total</dt>
                <dd className="font-semibold">{money(o.totalAmount)}</dd>
              </div>
            </dl>
          </Section>

          <Section
            title="Invoice"
            actions={
              canInvoice && (
                <button className="btn btn-primary btn-sm" onClick={() => makeInvoice.mutate(undefined)} disabled={makeInvoice.isPending}>
                  {makeInvoice.isPending ? 'Generating…' : 'Generate invoice'}
                </button>
              )
            }
          >
            {invoices.isLoading ? (
              <Spinner />
            ) : invoices.error ? (
              <ErrorState error={invoices.error} onRetry={invoices.refetch} />
            ) : !invoices.data?.length ? (
              <EmptyState title="No invoice yet">
                {canInvoice
                  ? 'Generate the invoice to take payment.'
                  : terminal
                    ? 'This order is closed.'
                    : 'An invoice can be generated once the order is confirmed or ready for billing.'}
              </EmptyState>
            ) : (
              <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Invoice</th>
                    <th>Date</th>
                    <th>Status</th>
                    <th className="num">Total</th>
                    <th />
                  </tr>
                </thead>
                <tbody>
                  {invoices.data.map((inv) => (
                    <tr key={inv.id}>
                      <td className="font-medium">
                        <Link to={`/invoices/${inv.id}`} className="underline-offset-4 hover:underline">
                          {inv.invoiceNumber}
                        </Link>
                      </td>
                      <td className="text-ink-soft">{dateTime(inv.createdAt)}</td>
                      <td>
                        <StatusBadge value={inv.status} />
                      </td>
                      <td className="num">{money(inv.grandTotal)}</td>
                      <td className="whitespace-nowrap text-right">
                        <button className="btn btn-ghost btn-sm" onClick={() => openInvoicePrint(inv.id)}>
                          Print
                        </button>
                        <Link to={`/invoices/${inv.id}`} className="btn btn-secondary btn-sm">
                          {inv.status === 'GENERATED' ? 'Take payment' : 'Open'}
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              </div>
            )}
          </Section>
        </div>

        <div className="space-y-6">
          <Section title="Customer">
            {customer.data ? (
              <Facts
                items={[
                  [
                    'Name',
                    <Link to={`/customers/${customer.data.id}`} className="underline-offset-4 hover:underline">
                      {customer.data.name}
                    </Link>,
                  ],
                  ['Mobile', customer.data.phone],
                  ['Email', customer.data.email],
                ]}
              />
            ) : (
              <p className="p-4 text-sm text-ink-soft">Customer #{o.customerId}</p>
            )}
          </Section>
          {next.length > 0 && (
            <Section title="What happens next">
              <ul className="space-y-2 p-4 text-sm">
                {next.map((s) => (
                  <li key={s}>
                    <span className="font-medium">{ACTION_TEXT[s]}.</span>{' '}
                    <span className="text-ink-soft">{STATUS_HELP[s] ?? `Moves the order to ${label(s).toLowerCase()}.`}</span>
                  </li>
                ))}
              </ul>
            </Section>
          )}
          <AdminOnly>
            {paymentNext.length > 0 && (
              <Section title="Payment status override">
                <div className="space-y-3 p-4">
                  <p className="text-sm text-ink-soft">
                    Payments recorded against the invoice update this automatically. Change it by hand only to
                    correct a mistake.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {paymentNext.map((s) => (
                      <button key={s} className="btn btn-secondary btn-sm" onClick={() => setNextPayment(s)}>
                        Set {label(s).toLowerCase()}
                      </button>
                    ))}
                  </div>
                </div>
              </Section>
            )}
          </AdminOnly>
          <Section title="Record">
            <Facts
              items={[
                ['Created', `${dateTime(o.createdAt)}${o.createdBy ? ` · ${o.createdBy}` : ''}`],
                ['Last updated', `${dateTime(o.updatedAt)}${o.updatedBy ? ` · ${o.updatedBy}` : ''}`],
              ]}
            />
          </Section>
        </div>
      </div>

      <ConfirmDialog
        open={!!nextStatus}
        title={nextStatus ? `${ACTION_TEXT[nextStatus]}?` : ''}
        message={
          nextStatus && (
            <>
              <p>
                Order {o.orderNumber} moves from {label(o.orderStatus).toLowerCase()} to{' '}
                {label(nextStatus).toLowerCase()}.
              </p>
              {STATUS_HELP[nextStatus] && <p className="mt-2 text-ink-soft">{STATUS_HELP[nextStatus]}</p>}
            </>
          )
        }
        confirmLabel={nextStatus ? ACTION_TEXT[nextStatus] : ''}
        danger={nextStatus === 'CANCELLED' || nextStatus === 'REJECTED'}
        busy={changeStatus.isPending}
        onConfirm={() => nextStatus && changeStatus.mutate(nextStatus)}
        onClose={() => setNextStatus(null)}
      />
      <ConfirmDialog
        open={!!nextPayment}
        title="Change payment status?"
        message={nextPayment && `The order's payment status will be set to ${label(nextPayment).toLowerCase()}.`}
        confirmLabel="Change status"
        busy={changePayment.isPending}
        onConfirm={() => nextPayment && changePayment.mutate(nextPayment)}
        onClose={() => setNextPayment(null)}
      />
    </>
  )
}

function Row({ k, v }: { k: string; v: string }) {
  return (
    <div className="flex justify-between">
      <dt className="text-ink-soft">{k}</dt>
      <dd>{v}</dd>
    </div>
  )
}
