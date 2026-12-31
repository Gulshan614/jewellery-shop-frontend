import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Handbag, Users } from 'lucide-react'
import { useState, type ComponentType, type ReactNode, type SVGProps } from 'react'
import { Link } from 'react-router-dom'
import { ordersApi, paymentsApi } from '../../api/sales'
import { useAuth } from '../../auth/AuthContext'
import { useSettings } from '../../stores/settings'
import { useStudio } from '../../stores/studio'
import { SALE_STATUSES } from '../../types/enums'
import { count, dateOnly, daysAgoIso, moneyWhole, todayIso } from '../../utils/format'
import { useCustomers } from '../../utils/hooks'
import { change, useSalesPulse } from '../../utils/insights'
import { Facts, Modal } from '../ui'
import { Change, Counter } from './bits'
import { CoinStacks, CrossedTools, PayCard } from './icons'

interface Kpi {
  id: string
  title: string
  note?: string
  icon: ComponentType<SVGProps<SVGSVGElement>>
  value: number | undefined
  format: (n: number) => string
  facts: [string, ReactNode][]
  explain: string
  to: string
  linkText: string
}

const whole = (n: number) => count(Math.round(n))

/** Four headline cards under the banner. Each opens what its figure is made of. */
export function Kpis() {
  const { isAdmin } = useAuth()
  const { pulse } = useSalesPulse()
  const customers = useCustomers()
  const margin = useSettings((s) => s.marginPercent)
  const repairs = useStudio((s) => s.repairs)
  const pending = useQuery({ queryKey: ['payments', 'pending'], queryFn: paymentsApi.pending })
  const latest = useQuery({ queryKey: ['orders', 'search', 'latest-100'], queryFn: () => ordersApi.search({ page: 0, size: 100 }), staleTime: 60_000 })
  const [open, setOpen] = useState<string | null>(null)

  const today = todayIso()
  const todays = latest.data?.items.filter((o) => new Date(o.createdAt).toDateString() === new Date().toDateString())
  const sales = todays?.filter((o) => SALE_STATUSES.includes(o.orderStatus))
  const having = (status: string) => count(todays?.filter((o) => o.orderStatus === status).length)
  const waiting = pending.data ?? []
  const due = repairs.filter((r) => r.stage !== 'Delivered' && r.due <= daysAgoIso(-7)).sort((a, b) => (a.due < b.due ? -1 : 1))

  const cards: Kpi[] = [
    {
      id: 'orders',
      title: 'Orders',
      note: 'today',
      icon: Handbag,
      // The daily report counts every order; the list only holds the latest hundred.
      value: isAdmin ? pulse?.ordersToday : sales?.length,
      format: whole,
      facts: [
        ['To confirm', having('PENDING')],
        ['Ready for billing', having('READY_FOR_BILLING')],
        ['Cancelled', having('CANCELLED')],
      ],
      explain: 'Orders placed today and confirmed. New ones count once they are confirmed.',
      to: '/orders',
      linkText: 'See orders',
    },
    isAdmin
      ? {
          id: 'profit',
          title: 'Net profit',
          note: 'month, est.',
          icon: CoinStacks,
          value: pulse ? (pulse.monthBeforeTax * margin) / 100 : undefined,
          format: moneyWhole,
          facts: [
            ['Revenue this month', moneyWhole(pulse?.month)],
            ['Without GST', moneyWhole(pulse?.monthBeforeTax)],
            ['Against last month', pulse ? <Change value={change(pulse.month, pulse.lastMonth)} /> : '—'],
            ['Margin used', `${margin}%`],
          ],
          explain: 'The backend does not record cost prices, so this applies the margin from Settings to this month’s revenue without GST. It is a guide, not an accounting figure.',
          to: '/settings?tab=money',
          linkText: 'Change the margin',
        }
      : {
          id: 'customers',
          title: 'Customers',
          icon: Users,
          value: customers.data?.length,
          format: whole,
          facts: [['Active', count(customers.data?.filter((c) => c.active).length)]],
          explain: 'Everyone on file.',
          to: '/customers',
          linkText: 'Open customers',
        },
    {
      id: 'pending',
      title: 'Pending payments',
      icon: PayCard,
      value: pending.data && waiting.reduce((s, p) => s + p.amount, 0),
      format: moneyWhole,
      facts: waiting.slice(0, 6).map((p) => [`Payment #${p.id}`, moneyWhole(p.amount)]),
      explain: waiting.length ? 'Payments recorded at the counter that nobody has confirmed yet.' : 'Nothing is waiting. Every recorded payment is settled.',
      to: '/payments',
      linkText: 'Review payments',
    },
    {
      id: 'repairs',
      title: 'Repairs due',
      note: 'demo',
      icon: CrossedTools,
      value: due.length,
      format: whole,
      facts: due.slice(0, 6).map((r) => [`${r.item} for ${r.customer}`, r.due < today ? <span className="text-ruby">Overdue, {dateOnly(r.due)}</span> : dateOnly(r.due)]),
      explain: 'Repairs overdue or due within seven days. The Repairs module is a demo: its records are kept in this browser only.',
      to: '/repairs',
      linkText: 'Open repairs',
    },
  ]
  const shown = cards.find((c) => c.id === open)

  return (
    <>
      <motion.ul initial="hidden" animate="show" variants={{ show: { transition: { staggerChildren: 0.07, delayChildren: 0.2 } } }} className="grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-3.5">
        {cards.map((k) => (
          <motion.li key={k.id} variants={{ hidden: { opacity: 0, y: 14 }, show: { opacity: 1, y: 0, transition: { duration: 0.4 } } }}>
            <button
              type="button"
              onClick={() => setOpen(k.id)}
              aria-label={`${k.title}${k.note ? `, ${k.note}` : ''}: ${k.value === undefined ? 'loading' : k.format(k.value)}. Show details`}
              className="aur-card flex h-full min-h-[4.875rem] w-full items-center gap-3 px-3.5 py-2.5 text-left sm:gap-5 sm:px-6 lg:gap-3.5 lg:px-4 xl:gap-5 xl:px-6"
            >
              <k.icon className="h-7 w-7 shrink-0 text-[var(--card-icon)] sm:h-[2.35rem] sm:w-[2.35rem]" strokeWidth={1.45} aria-hidden="true" />
              <span className="min-w-0">
                <span className="block text-[0.78rem] leading-tight tracking-[-0.01em] sm:text-[0.9rem]">
                  {k.title}
                  {k.note && <span className="text-[0.7rem] text-[var(--card-soft)] sm:text-[0.74rem]"> ({k.note})</span>}
                </span>
                {k.value === undefined ? (
                  <span className="font-display text-2xl text-[var(--card-ink)]">—</span>
                ) : (
                  <Counter value={k.value} format={k.format} className="block font-display text-[clamp(1.2rem,1.95vw,1.7rem)] leading-[1.25] font-semibold tracking-[-0.01em] whitespace-nowrap text-[var(--card-ink)]" />
                )}
              </span>
            </button>
          </motion.li>
        ))}
      </motion.ul>
      <Modal open={!!shown} title={shown?.title ?? ''} onClose={() => setOpen(null)}>
        {shown && (
          <>
            <p className="font-display text-3xl font-semibold text-brand">{shown.value === undefined ? '—' : shown.format(shown.value)}</p>
            <p className="mt-2 text-sm text-ink-soft">{shown.explain}</p>
            {shown.facts.length > 0 && (
              <div className="-mx-5">
                <Facts items={shown.facts} />
              </div>
            )}
            <Link to={shown.to} className="btn btn-primary mt-2">
              {shown.linkText}
            </Link>
          </>
        )}
      </Modal>
    </>
  )
}
