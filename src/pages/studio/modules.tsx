import { useMemo } from 'react'
import {
  CUSTOM_STAGES,
  EXCHANGE_STAGES,
  EXPENSE_CATEGORIES,
  PURCHASE_STAGES,
  REPAIR_STAGES,
  useStudio,
  type CustomOrder,
  type Expense,
  type OldGold,
  type Purchase,
  type Repair,
  type Supplier,
} from '../../stores/studio'
import { studioMoney, useSettings } from '../../stores/settings'
import { label, PURITIES, type Purity } from '../../types/enums'
import { count, dateOnly, daysAgoIso, todayIso, weight } from '../../utils/format'
import { useCurrentRates } from '../../utils/hooks'
import { Spinner } from '../../components/ui'
import { StudioPage } from './StudioPage'

const total = <T,>(rows: T[], pick: (r: T) => number) => rows.reduce((s, r) => s + pick(r), 0)
const n = Number

function Due({ date, done }: { date: string; done: boolean }) {
  const late = !done && date < todayIso()
  return <span className={late ? 'text-ruby' : ''}>{late ? `Overdue, ${dateOnly(date)}` : dateOnly(date)}</span>
}

export function RepairsPage() {
  const tax = useSettings((s) => s.taxRate)
  const due = (r: Repair) => r.charge * (1 + tax / 100)
  return (
    <StudioPage
      table="repairs"
      title="Repairs"
      noun="repair"
      description="Pieces left for repair, who has them and when they are due back."
      stages={REPAIR_STAGES}
      fields={[
        { name: 'customer', label: 'Customer' },
        { name: 'phone', label: 'Phone', type: 'tel' },
        { name: 'item', label: 'Item' },
        { name: 'staff', label: 'Assigned to' },
        { name: 'issue', label: 'Work needed', type: 'textarea' },
        { name: 'charge', label: 'Charge', type: 'number' },
        { name: 'due', label: 'Due date', type: 'date' },
      ]}
      blank={() => ({ customer: '', phone: '', item: '', staff: '', issue: '', charge: '', due: daysAgoIso(-5) })}
      build={(v, old) => ({ ...v, received: old?.received ?? todayIso(), stage: old?.stage ?? 'Received' }) as Omit<Repair, 'id'>}
      summary={(rows) => {
        const open = rows.filter((r) => r.stage !== 'Delivered')
        return [
          ['Open repairs', count(open.length)],
          ['Ready to collect', count(open.filter((r) => r.stage === 'Ready').length)],
          ['Overdue', count(open.filter((r) => r.stage !== 'Ready' && r.due < todayIso()).length)],
          ['To collect, with tax', studioMoney(total(open, due))],
        ]
      }}
      columns={[
        { title: 'Customer', csv: (r) => `${r.customer} ${r.phone}`, cell: (r) => <Two a={r.customer} b={r.phone} /> },
        { title: 'Item', csv: (r) => `${r.item}: ${r.issue}`, cell: (r) => <Two a={r.item} b={r.issue} /> },
        { title: 'Assigned to', csv: (r) => r.staff, cell: (r) => r.staff },
        { title: 'Due', csv: (r) => r.due, cell: (r) => <Due date={r.due} done={r.stage === 'Delivered' || r.stage === 'Ready'} /> },
        { title: 'Charge', num: true, csv: (r) => r.charge, cell: (r) => studioMoney(r.charge) },
        { title: `With ${tax}% tax`, num: true, csv: (r) => Math.round(due(r)), cell: (r) => studioMoney(due(r)) },
      ]}
    />
  )
}

export function CustomOrdersPage() {
  return (
    <StudioPage
      table="customOrders"
      title="Custom jewellery"
      noun="commission"
      description="Bespoke pieces, from the first sketch to delivery."
      stages={CUSTOM_STAGES}
      layout="cards"
      fields={[
        { name: 'customer', label: 'Customer' },
        { name: 'phone', label: 'Phone', type: 'tel' },
        { name: 'design', label: 'Design', wide: true },
        { name: 'requirements', label: 'Requirements', type: 'textarea' },
        { name: 'reference', label: 'Design reference', type: 'image', optional: true },
        { name: 'estimate', label: 'Estimate', type: 'number' },
        { name: 'advance', label: 'Advance paid', type: 'number' },
        { name: 'due', label: 'Delivery date', type: 'date' },
      ]}
      blank={() => ({ customer: '', phone: '', design: '', requirements: '', reference: '', estimate: '', advance: '0', due: daysAgoIso(-21) })}
      check={(v) => (n(v.advance) > n(v.estimate) ? ['advance', 'The advance is more than the estimate.'] : null)}
      build={(v, old) => ({ ...v, stage: old?.stage ?? 'Design' }) as Omit<CustomOrder, 'id'>}
      summary={(rows) => {
        const open = rows.filter((r) => r.stage !== 'Delivered')
        return [
          ['In progress', count(open.length)],
          ['Order value', studioMoney(total(open, (r) => r.estimate))],
          ['Balance to collect', studioMoney(total(open, (r) => r.estimate - r.advance))],
        ]
      }}
      columns={[
        { title: 'Customer', csv: (r) => r.customer, cell: (r) => r.customer },
        { title: 'Design', csv: (r) => r.design, cell: (r) => r.design },
        { title: 'Estimate', csv: (r) => r.estimate, cell: (r) => r.estimate },
        { title: 'Advance', csv: (r) => r.advance, cell: (r) => r.advance },
        { title: 'Delivery', csv: (r) => r.due, cell: (r) => r.due },
      ]}
      card={(r) => (
        <div className="flex gap-4">
          <div className="min-w-0 flex-1">
            <h2 className="text-xl leading-tight text-brand">{r.design}</h2>
            <p className="mt-0.5 text-xs text-ink-soft">
              {r.id} for {r.customer}
            </p>
            <p className="mt-3 text-sm">{r.requirements}</p>
            <dl className="mt-4 grid grid-cols-3 gap-3 text-sm">
              <Fact k="Estimate" v={studioMoney(r.estimate)} />
              <Fact k="Advance" v={studioMoney(r.advance)} />
              <div>
                <dt className="text-xs text-ink-soft">Delivery</dt>
                <dd>
                  <Due date={r.due} done={r.stage === 'Delivered'} />
                </dd>
              </div>
            </dl>
          </div>
          {r.reference && <img src={r.reference} alt={`Reference for ${r.design}`} className="h-24 w-24 shrink-0 rounded-2xl object-cover" />}
        </div>
      )}
    />
  )
}

function exchangeValue(v: Record<string, string | number>) {
  const fine = Math.max(0, n(v.grossWeight) - n(v.stoneWeight))
  const payable = fine * (1 - n(v.deductionPercent) / 100)
  return { net: fine, payable, value: Math.round(payable * n(v.ratePerGram)) }
}

export function OldGoldPage() {
  const { byPurity, isLoading } = useCurrentRates()
  const rate = (p: string) => String(byPurity.get(p as Purity)?.ratePerGram ?? '')
  if (isLoading) return <Spinner /> // the form starts from today's rate
  return (
    <StudioPage
      table="oldGold"
      title="Old gold exchange"
      noun="exchange"
      description="Weigh, test and value old jewellery against today's rate."
      stages={EXCHANGE_STAGES}
      fields={[
        { name: 'customer', label: 'Customer' },
        { name: 'item', label: 'Item' },
        { name: 'purity', label: 'Tested purity', type: 'select', options: PURITIES.map((p) => ({ value: p, label: label(p) })), onChange: (p, set) => set('ratePerGram', rate(p)) },
        { name: 'ratePerGram', label: 'Rate per gram', type: 'number', hint: "Filled from today's rate. Change it if you agreed another." },
        { name: 'grossWeight', label: 'Gross weight (g)', type: 'number' },
        { name: 'stoneWeight', label: 'Stone weight (g)', type: 'number' },
        { name: 'deductionPercent', label: 'Deduction (%)', type: 'number', max: 100, hint: 'Melting loss and testing.' },
      ]}
      blank={() => ({ customer: '', item: '', purity: 'K22', ratePerGram: rate('K22'), grossWeight: '', stoneWeight: '0', deductionPercent: '2.5' })}
      check={(v) =>
        n(v.grossWeight) <= 0 ? ['grossWeight', 'Enter the gross weight.'] : n(v.stoneWeight) >= n(v.grossWeight) ? ['stoneWeight', 'Stones cannot weigh as much as the piece.'] : n(v.ratePerGram) <= 0 ? ['ratePerGram', 'Enter a rate above 0.'] : null
      }
      build={(v, old) => ({ ...v, value: exchangeValue(v).value, date: old?.date ?? todayIso(), stage: old?.stage ?? 'Quoted' }) as Omit<OldGold, 'id'>}
      preview={(v) => {
        const x = exchangeValue(v)
        return (
          <div className="flex flex-wrap items-end justify-between gap-3">
            <p className="text-sm text-ink-soft">
              Net {weight(x.net)}, payable {weight(x.payable)} after deduction
            </p>
            <p className="font-display text-3xl font-semibold text-brand">{studioMoney(x.value)}</p>
          </div>
        )
      }}
      summary={(rows) => [
        ['Quoted, not accepted', studioMoney(total(rows.filter((r) => r.stage === 'Quoted'), (r) => r.value))],
        ['Accepted value', studioMoney(total(rows.filter((r) => r.stage !== 'Quoted'), (r) => r.value))],
        ['Gold taken in', weight(total(rows.filter((r) => r.stage !== 'Quoted'), (r) => r.grossWeight - r.stoneWeight))],
      ]}
      columns={[
        { title: 'Customer', csv: (r) => r.customer, cell: (r) => <Two a={r.customer} b={dateOnly(r.date)} /> },
        { title: 'Item', csv: (r) => r.item, cell: (r) => <Two a={r.item} b={label(r.purity)} /> },
        { title: 'Net weight', num: true, csv: (r) => r.grossWeight - r.stoneWeight, cell: (r) => weight(r.grossWeight - r.stoneWeight) },
        { title: 'Deduction', num: true, csv: (r) => r.deductionPercent, cell: (r) => `${r.deductionPercent}%` },
        { title: 'Rate', num: true, csv: (r) => r.ratePerGram, cell: (r) => studioMoney(r.ratePerGram) },
        { title: 'Value', num: true, csv: (r) => r.value, cell: (r) => <strong>{studioMoney(r.value)}</strong> },
      ]}
    />
  )
}

export function SuppliersPage() {
  const purchases = useStudio((s) => s.purchases)
  const owed = useMemo(() => {
    const m = new Map<string, number>()
    for (const p of purchases) m.set(p.supplierId, (m.get(p.supplierId) ?? 0) + p.amount - p.paid)
    return m
  }, [purchases])
  return (
    <StudioPage
      table="suppliers"
      title="Suppliers"
      noun="supplier"
      description="Bullion houses, gem dealers and workshops you buy from."
      fields={[
        { name: 'name', label: 'Business name' },
        { name: 'contact', label: 'Contact person' },
        { name: 'phone', label: 'Phone', type: 'tel' },
        { name: 'city', label: 'City' },
        { name: 'speciality', label: 'Supplies', wide: true },
      ]}
      blank={() => ({ name: '', contact: '', phone: '', city: '', speciality: '' })}
      build={(v) => v as unknown as Omit<Supplier, 'id'>}
      guardDelete={(r) => (purchases.some((p) => p.supplierId === r.id) ? 'This supplier has purchases. Delete those first.' : null)}
      summary={(rows) => [
        ['Suppliers', count(rows.length)],
        ['Balance owed', studioMoney([...owed.values()].reduce((a, b) => a + b, 0))],
      ]}
      columns={[
        { title: 'Supplier', csv: (r) => r.name, cell: (r) => <Two a={r.name} b={r.city} /> },
        { title: 'Supplies', csv: (r) => r.speciality, cell: (r) => r.speciality },
        { title: 'Contact', csv: (r) => `${r.contact} ${r.phone}`, cell: (r) => <Two a={r.contact} b={r.phone} /> },
        { title: 'Balance owed', num: true, csv: (r) => owed.get(r.id) ?? 0, cell: (r) => studioMoney(owed.get(r.id) ?? 0) },
      ]}
    />
  )
}

export function PurchasesPage() {
  const suppliers = useStudio((s) => s.suppliers)
  const name = (id: string) => suppliers.find((s) => s.id === id)?.name ?? id
  return (
    <StudioPage
      table="purchases"
      title="Purchases"
      noun="purchase order"
      description="Metal, stones and castings ordered from suppliers, and what is still to pay."
      stages={PURCHASE_STAGES}
      fields={[
        { name: 'supplierId', label: 'Supplier', type: 'select', options: suppliers.map((s) => ({ value: s.id, label: s.name })), hint: suppliers.length ? undefined : 'Add a supplier first.' },
        { name: 'date', label: 'Order date', type: 'date' },
        { name: 'description', label: 'What you are buying', wide: true },
        { name: 'weight', label: 'Weight (g)', type: 'number' },
        { name: 'amount', label: 'Amount', type: 'number' },
        { name: 'paid', label: 'Paid so far', type: 'number' },
      ]}
      blank={() => ({ supplierId: '', date: todayIso(), description: '', weight: '', amount: '', paid: '0' })}
      check={(v) => (n(v.paid) > n(v.amount) ? ['paid', 'This is more than the order amount.'] : null)}
      build={(v, old) => ({ ...v, stage: old?.stage ?? 'Ordered' }) as Omit<Purchase, 'id'>}
      summary={(rows) => [
        ['Ordered, not received', count(rows.filter((r) => r.stage === 'Ordered').length)],
        ['Total purchases', studioMoney(total(rows, (r) => r.amount))],
        ['Still to pay', studioMoney(total(rows, (r) => r.amount - r.paid))],
      ]}
      columns={[
        { title: 'Supplier', csv: (r) => name(r.supplierId), cell: (r) => <Two a={name(r.supplierId)} b={dateOnly(r.date)} /> },
        { title: 'Description', csv: (r) => r.description, cell: (r) => r.description },
        { title: 'Weight', num: true, csv: (r) => r.weight, cell: (r) => weight(r.weight) },
        { title: 'Amount', num: true, csv: (r) => r.amount, cell: (r) => studioMoney(r.amount) },
        { title: 'To pay', num: true, csv: (r) => r.amount - r.paid, cell: (r) => <span className={r.amount > r.paid ? 'text-amber' : 'text-leaf'}>{r.amount > r.paid ? studioMoney(r.amount - r.paid) : 'Paid'}</span> },
      ]}
    />
  )
}

export function ExpensesPage() {
  return (
    <StudioPage
      table="expenses"
      title="Expenses"
      noun="expense"
      description="What it costs to run the boutique."
      fields={[
        { name: 'category', label: 'Category', type: 'select', options: EXPENSE_CATEGORIES },
        { name: 'date', label: 'Date', type: 'date' },
        { name: 'note', label: 'Details', wide: true },
        { name: 'amount', label: 'Amount', type: 'number' },
        { name: 'method', label: 'Paid by', type: 'select', options: ['Cash', 'UPI', 'Card', 'Bank transfer'] },
      ]}
      blank={() => ({ category: '', date: todayIso(), note: '', amount: '', method: 'Cash' })}
      build={(v) => v as unknown as Omit<Expense, 'id'>}
      summary={(rows) => {
        const month = rows.filter((r) => r.date.startsWith(todayIso().slice(0, 7)))
        const top = EXPENSE_CATEGORIES.map((c) => [c, total(month.filter((r) => r.category === c), (r) => r.amount)] as const).sort((a, b) => b[1] - a[1])[0]
        return [
          ['This month', studioMoney(total(month, (r) => r.amount))],
          ['Today', studioMoney(total(rows.filter((r) => r.date === todayIso()), (r) => r.amount))],
          ['Largest this month', top[1] ? top[0] : 'None yet'],
        ]
      }}
      columns={[
        { title: 'Details', csv: (r) => r.note, cell: (r) => <Two a={r.note} b={r.category} /> },
        { title: 'Date', csv: (r) => r.date, cell: (r) => dateOnly(r.date) },
        { title: 'Paid by', csv: (r) => r.method, cell: (r) => r.method },
        { title: 'Amount', num: true, csv: (r) => r.amount, cell: (r) => studioMoney(r.amount) },
      ]}
    />
  )
}

function Two({ a, b }: { a: string; b: string }) {
  return (
    <span className="block min-w-32">
      <span className="block font-medium">{a}</span>
      <span className="block text-xs text-ink-soft">{b}</span>
    </span>
  )
}

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <dt className="text-xs text-ink-soft">{k}</dt>
      <dd className="tabular-nums">{v}</dd>
    </div>
  )
}
