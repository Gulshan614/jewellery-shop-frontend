import { useState } from 'react'
import { paymentsApi } from '../api/sales'
import { useAuth } from '../auth/AuthContext'
import type { Payment } from '../types/api'
import { label } from '../types/enums'
import { money } from '../utils/format'
import { useAction } from '../utils/hooks'
import { ConfirmDialog, Modal } from './ui'

const INVALIDATE = [['payments'], ['orders'], ['invoices'], ['reports']]

type Kind = 'confirm' | 'fail' | 'cancel'

/** Confirm / fail / cancel a pending payment, or refund a completed one (admin). */
export function PaymentActions({ payment }: { payment: Payment }) {
  const { isAdmin } = useAuth()
  const [kind, setKind] = useState<Kind | null>(null)
  const [refunding, setRefunding] = useState(false)

  const act = useAction(
    (k: Kind) =>
      k === 'confirm'
        ? paymentsApi.confirm(payment.id)
        : k === 'fail'
          ? paymentsApi.fail(payment.id)
          : paymentsApi.cancel(payment.id),
    {
      success: (p) => `Payment of ${money(p.amount)} is now ${label(p.status).toLowerCase()}`,
      invalidate: INVALIDATE,
      onSuccess: () => setKind(null),
    },
  )

  const refundable = payment.amount - (payment.refundedAmount ?? 0)
  const canRefund = isAdmin && (payment.status === 'COMPLETED' || payment.status === 'PARTIALLY_REFUNDED') && refundable > 0

  const texts: Record<Kind, { title: string; message: string; button: string; danger: boolean }> = {
    confirm: {
      title: 'Confirm payment received?',
      message: `Only confirm once ${money(payment.amount)} by ${label(payment.paymentMethod)} has actually reached the shop. The invoice and order are marked paid when the full amount is in.`,
      button: 'Confirm payment',
      danger: false,
    },
    fail: {
      title: 'Mark payment as failed?',
      message: `Use this when the ${label(payment.paymentMethod)} payment did not go through. The amount becomes due again.`,
      button: 'Mark as failed',
      danger: true,
    },
    cancel: {
      title: 'Cancel this payment?',
      message: 'The pending payment is dropped and the amount becomes due again.',
      button: 'Cancel payment',
      danger: true,
    },
  }

  return (
    <div className="flex flex-wrap justify-end gap-1">
      {payment.status === 'PENDING' && (
        <>
          <button className="btn btn-primary btn-sm" onClick={() => setKind('confirm')}>
            Confirm
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => setKind('fail')}>
            Failed
          </button>
          <button className="btn btn-ghost btn-sm" onClick={() => setKind('cancel')}>
            Cancel
          </button>
        </>
      )}
      {canRefund && (
        <button className="btn btn-ghost btn-sm" onClick={() => setRefunding(true)}>
          Refund
        </button>
      )}
      {kind && (
        <ConfirmDialog
          open
          title={texts[kind].title}
          message={texts[kind].message}
          confirmLabel={texts[kind].button}
          danger={texts[kind].danger}
          busy={act.isPending}
          onConfirm={() => act.mutate(kind)}
          onClose={() => setKind(null)}
        />
      )}
      <Modal open={refunding} title="Refund payment" onClose={() => setRefunding(false)}>
        {refunding && <RefundForm payment={payment} max={refundable} onDone={() => setRefunding(false)} />}
      </Modal>
    </div>
  )
}

function RefundForm({ payment, max, onDone }: { payment: Payment; max: number; onDone: () => void }) {
  const [amount, setAmount] = useState(max.toFixed(2))
  const [reason, setReason] = useState('')
  const [problem, setProblem] = useState<string | null>(null)
  const refund = useAction(
    () => paymentsApi.refund(payment.id, { amount: Number(amount), reason: reason.trim() }),
    { success: (p) => `Refunded ${money(Number(amount))} · payment is now ${label(p.status).toLowerCase()}`, invalidate: INVALIDATE, onSuccess: onDone },
  )
  return (
    <form
      noValidate
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault()
        const a = Number(amount)
        if (!(a > 0) || a > max) return setProblem(`Enter an amount between ₹0.01 and ${money(max)}`)
        if (!reason.trim()) return setProblem('Enter the reason for the refund')
        setProblem(null)
        refund.mutate(undefined)
      }}
    >
      <p className="text-sm text-ink-soft">
        This records the refund in the books. Hand the money back to the customer yourself; nothing is sent
        through a bank or gateway.
      </p>
      <div>
        <label htmlFor="r-amount" className="label">
          Amount (₹)
        </label>
        <input
          id="r-amount"
          type="number"
          step="0.01"
          min="0.01"
          max={max}
          className="input"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
        />
        <p className="mt-1 text-xs text-ink-soft">Up to {money(max)} can be refunded.</p>
      </div>
      <div>
        <label htmlFor="r-reason" className="label">
          Reason
        </label>
        <input
          id="r-reason"
          className="input"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Piece returned"
        />
      </div>
      {problem && <p className="text-sm text-ruby">{problem}</p>}
      <div className="flex justify-end gap-2">
        <button type="button" className="btn btn-secondary" onClick={onDone}>
          Cancel
        </button>
        <button type="submit" className="btn btn-danger" disabled={refund.isPending}>
          {refund.isPending ? 'Refunding…' : 'Record refund'}
        </button>
      </div>
    </form>
  )
}
