import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { billingApi, ordersApi, paymentsApi } from '../api/sales'
import { AdminOnly } from '../auth/guards'
import { PaymentActions } from '../components/PaymentActions'
import {
  ConfirmDialog,
  EmptyState,
  EnumOptions,
  ErrorState,
  Facts,
  PageHeader,
  Section,
  Spinner,
  StatusBadge,
} from '../components/ui'
import type { Invoice } from '../types/api'
import { PAYMENT_METHODS, label, type PaymentMethod } from '../types/enums'
import { dateTime, money, weight } from '../utils/format'
import { useAction } from '../utils/hooks'
import { netReceived } from '../utils/payments'
import { openInvoicePrint } from '../utils/print'

export function InvoicePage() {
  const id = Number(useParams().id)
  const [cancelling, setCancelling] = useState(false)
  const invoice = useQuery({ queryKey: ['invoices', id], queryFn: () => billingApi.get(id) })
  const orderId = invoice.data?.orderId
  const order = useQuery({
    queryKey: ['orders', orderId],
    queryFn: () => ordersApi.get(orderId!),
    enabled: !!orderId,
  })
  const payments = useQuery({ queryKey: ['payments', 'invoice', id], queryFn: () => paymentsApi.forInvoice(id) })

  const cancel = useAction(() => billingApi.cancel(id), {
    success: 'Invoice cancelled',
    invalidate: [['invoices'], ['orders']],
    onSuccess: () => setCancelling(false),
  })

  if (invoice.isLoading) return <Spinner />
  if (invoice.error) return <ErrorState error={invoice.error} onRetry={invoice.refetch} />
  const inv = invoice.data!
  const list = payments.data ?? []
  const received = list.reduce((s, p) => s + netReceived(p), 0)
  const pending = list.filter((p) => p.status === 'PENDING').reduce((s, p) => s + p.amount, 0)
  const due = Math.max(0, round2(inv.grandTotal - received - pending))
  const nameFor = (productId: number) => order.data?.items.find((i) => i.productId === productId)

  return (
    <>
      <p className="mb-2 text-sm">
        <Link to={`/orders/${inv.orderId}`} className="text-ink-soft hover:text-ink">
          ← Order {order.data?.orderNumber ?? `#${inv.orderId}`}
        </Link>
      </p>
      <PageHeader
        title={`Invoice ${inv.invoiceNumber}`}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <StatusBadge value={inv.status} />
            <span>Issued {dateTime(inv.createdAt)}</span>
          </span>
        }
        actions={
          <>
            <button className="btn btn-secondary" onClick={() => openInvoicePrint(inv.id)}>
              Print invoice
            </button>
            {inv.status === 'GENERATED' && received === 0 && (
              <AdminOnly>
                <button className="btn btn-secondary" onClick={() => setCancelling(true)}>
                  Cancel invoice
                </button>
              </AdminOnly>
            )}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="space-y-6">
          <Section title="Bill">
            <div className="overflow-x-auto">
              <table className="data-table">
                <thead>
                  <tr>
                    <th className="min-w-[13rem]">Product</th>
                    <th className="num">Qty</th>
                    <th className="num">Net weight</th>
                    <th className="num">Rate / g</th>
                    <th className="num">Metal value</th>
                    <th className="num">Making</th>
                    <th className="num">Line total</th>
                  </tr>
                </thead>
                <tbody>
                  {inv.items.map((i, idx) => {
                    const item = nameFor(i.productId)
                    return (
                      <tr key={idx}>
                        <td>
                          <p className="font-medium">{item?.productName ?? `Product #${i.productId}`}</p>
                          {item && <p className="text-xs text-ink-soft">{item.productSku}</p>}
                        </td>
                        <td className="num">{i.quantity}</td>
                        <td className="num">{weight(i.netWeight)}</td>
                        <td className="num">{money(i.ratePerGram)}</td>
                        <td className="num">{money(i.metalValue)}</td>
                        <td className="num">{money(i.makingCharge)}</td>
                        <td className="num font-medium">{money(i.lineTotal)}</td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <dl className="ml-auto max-w-xs space-y-1.5 border-t border-line p-4 text-sm">
              <Row k="Subtotal" v={money(inv.subtotal)} />
              <Row k="Discount" v={inv.discount ? `− ${money(inv.discount)}` : money(0)} />
              <Row k="Taxable amount" v={money(inv.taxableAmount)} />
              <Row k="Tax" v={money(inv.tax)} />
              <div className="flex justify-between border-t border-line pt-2 text-base">
                <dt className="font-display text-maroon">Grand total</dt>
                <dd className="font-semibold">{money(inv.grandTotal)}</dd>
              </div>
            </dl>
          </Section>

          <Section title="Payments">
            {payments.isLoading ? (
              <Spinner />
            ) : payments.error ? (
              <ErrorState error={payments.error} onRetry={payments.refetch} />
            ) : list.length === 0 ? (
              <EmptyState title="No payments yet" />
            ) : (
              <div className="overflow-x-auto">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Recorded</th>
                      <th>Method</th>
                      <th>Reference</th>
                      <th>Status</th>
                      <th className="num">Amount</th>
                      <th className="num">Refunded</th>
                      <th />
                    </tr>
                  </thead>
                  <tbody>
                    {list.map((p) => (
                      <tr key={p.id}>
                        <td className="whitespace-nowrap">
                          {dateTime(p.createdAt)}
                          <span className="block text-xs text-ink-soft">{p.createdBy}</span>
                        </td>
                        <td>{label(p.paymentMethod)}</td>
                        <td className="text-ink-soft">{p.externalReference || '—'}</td>
                        <td>
                          <StatusBadge value={p.status} />
                          {p.test && <span className="ml-1 text-xs text-amber">test</span>}
                        </td>
                        <td className="num font-medium">{money(p.amount)}</td>
                        <td className="num text-ink-soft" title={p.refundReason ?? ''}>
                          {p.refundedAmount ? money(p.refundedAmount) : '—'}
                        </td>
                        <td>
                          <PaymentActions payment={p} />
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
          <Section title="Balance">
            <dl className="space-y-1.5 p-4 text-sm">
              <Row k="Grand total" v={money(inv.grandTotal)} />
              <Row k="Received" v={money(received)} />
              {pending > 0 && <Row k="Awaiting confirmation" v={money(pending)} />}
              <div className="flex justify-between border-t border-line pt-2 text-base">
                <dt className="font-display text-maroon">Still due</dt>
                <dd className={`font-semibold ${due > 0 ? 'text-ruby' : 'text-leaf'}`}>{money(due)}</dd>
              </div>
            </dl>
            {/* Wait for the payment list so the amount starts at the real balance; the key resets it when the balance changes. */}
            {inv.status === 'GENERATED' && payments.isSuccess && due > 0 && (
              <RecordPayment key={due} invoice={inv} due={due} />
            )}
          </Section>
          <Section title="Billed to">
            <Facts
              items={[
                ['Name', inv.customerName ?? '—'],
                ['Mobile', inv.customerPhone ?? '—'],
                ['Email', inv.customerEmail ?? '—'],
                ['Address', inv.customerAddress ?? '—'],
              ]}
            />
          </Section>
        </div>
      </div>

      <ConfirmDialog
        open={cancelling}
        title="Cancel this invoice?"
        message="The invoice is voided. You can generate a new one for the order afterwards. Invoices with payments cannot be cancelled."
        confirmLabel="Cancel invoice"
        danger
        busy={cancel.isPending}
        onConfirm={() => cancel.mutate(undefined)}
        onClose={() => setCancelling(false)}
      />
    </>
  )
}

function round2(n: number) {
  return Math.round(n * 100) / 100
}

function RecordPayment({ invoice, due }: { invoice: Invoice; due: number }) {
  const [amount, setAmount] = useState(due.toFixed(2))
  const [method, setMethod] = useState<PaymentMethod>('CASH')
  const [reference, setReference] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const record = useAction(
    () =>
      paymentsApi.create({
        orderId: invoice.orderId,
        amount: Number(amount),
        paymentMethod: method,
        externalReference: reference.trim() || undefined,
      }),
    {
      success: (p) => `Payment of ${money(p.amount)} recorded. Confirm it once the money is in.`,
      invalidate: [['payments'], ['invoices'], ['orders']],
      onSuccess: () => setReference(''),
    },
  )
  return (
    <form
      noValidate
      className="space-y-3 border-t border-line p-4"
      onSubmit={(e) => {
        e.preventDefault()
        const a = Number(amount)
        if (!(a >= 0.01) || a > due) return setProblem(`Enter an amount between ₹0.01 and ${money(due)}`)
        setProblem(null)
        record.mutate(undefined)
      }}
    >
      <h3 className="text-base text-maroon">Take payment</h3>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="pay-amount" className="label">
            Amount (₹)
          </label>
          <input
            id="pay-amount"
            type="number"
            min="0.01"
            step="0.01"
            max={due}
            className="input"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
        </div>
        <div>
          <label htmlFor="pay-method" className="label">
            Method
          </label>
          <select
            id="pay-method"
            className="input"
            value={method}
            onChange={(e) => setMethod(e.target.value as PaymentMethod)}
          >
            <EnumOptions values={PAYMENT_METHODS} />
          </select>
        </div>
      </div>
      <div>
        <label htmlFor="pay-ref" className="label">
          Reference
        </label>
        <input
          id="pay-ref"
          className="input"
          maxLength={100}
          placeholder={method === 'CASH' ? 'Optional' : 'UTR, card slip or transfer number'}
          value={reference}
          onChange={(e) => setReference(e.target.value)}
        />
      </div>
      <p className="text-xs text-ink-soft">Lower the amount to take part payment now and the rest later.</p>
      {problem && <p className="text-sm text-ruby">{problem}</p>}
      <button type="submit" className="btn btn-primary w-full" disabled={record.isPending}>
        {record.isPending ? 'Recording…' : 'Record payment'}
      </button>
    </form>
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
