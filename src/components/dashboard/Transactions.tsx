import { useQueries, useQuery } from '@tanstack/react-query'
import {
  createColumnHelper,
  flexRender,
  getCoreRowModel,
  getFilteredRowModel,
  getPaginationRowModel,
  getSortedRowModel,
  useReactTable,
  type SortingState,
} from '@tanstack/react-table'
import { ArrowDown, ArrowUp, Download, Ellipsis } from 'lucide-react'
import { useMemo, useState } from 'react'
import toast from 'react-hot-toast'
import { useNavigate } from 'react-router-dom'
import { billingApi, ordersApi, paymentsApi } from '../../api/sales'
import type { Order } from '../../types/api'
import { label, ORDER_PAYMENT_STATUSES } from '../../types/enums'
import { downloadCsv } from '../../utils/csv'
import { friendlyDateTime, money } from '../../utils/format'
import { useActiveProducts, useCustomers } from '../../utils/hooks'
import { photoFor } from '../../utils/photos'
import { openInvoicePrint } from '../../utils/print'
import { JewelBadge } from '../Jewel'
import { EmptyState, EnumOptions, ErrorState, Pagination, Spinner, StatusBadge } from '../ui'
import { Card } from './bits'

interface Row {
  order: Order
  customer: string
  amount: number
  date: string
  payment: string
}
const col = createColumnHelper<Row>()

export function Transactions({ className }: { className?: string }) {
  const navigate = useNavigate()
  const orders = useQuery({ queryKey: ['orders', 'search', 'latest-100'], queryFn: () => ordersApi.search({ page: 0, size: 100 }), staleTime: 60_000 })
  const customers = useCustomers()
  const products = useActiveProducts()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [sorting, setSorting] = useState<SortingState>([{ id: 'date', desc: true }])
  const [pagination, setPagination] = useState({ pageIndex: 0, pageSize: 6 })

  const rows = useMemo<Row[]>(
    () =>
      (orders.data?.items ?? [])
        .map((o) => ({
          order: o,
          customer: customers.byId.get(o.customerId)?.name ?? `Customer #${o.customerId}`,
          amount: o.totalAmount,
          date: o.createdAt,
          payment: o.paymentStatus,
        }))
        .filter((r) => !status || r.payment === status),
    [orders.data, customers.byId, status],
  )

  const columns = useMemo(
    () => [
      col.accessor((r) => r.order.orderNumber, { id: 'number', header: 'Invoice' }),
      col.accessor('customer', { header: 'Customer' }),
      col.accessor((r) => r.order.items.map((i) => i.productName).join(', '), { id: 'piece', header: 'Piece', enableSorting: false }),
      col.display({ id: 'method', header: 'Paid by' }),
      col.accessor('amount', { header: 'Amount', enableGlobalFilter: false }),
      col.accessor('payment', { header: 'Status', enableGlobalFilter: false }),
      col.accessor('date', { header: 'Date', enableGlobalFilter: false }),
    ],
    [],
  )
  // eslint-disable-next-line react-hooks/incompatible-library -- TanStack Table returns unstable functions by design
  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting, pagination, globalFilter: search },
    onSortingChange: setSorting,
    onPaginationChange: setPagination,
    getCoreRowModel: getCoreRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getPaginationRowModel: getPaginationRowModel(),
  })
  const page = table.getRowModel().rows

  // Orders do not carry their invoice, so it is looked up for the rows on screen only.
  const invoices = useQueries({
    queries: page.map((r) => ({
      queryKey: ['invoices', 'order', r.original.order.id],
      queryFn: () => billingApi.forOrder(r.original.order.id),
      staleTime: 60_000,
    })),
  })
  const payments = useQuery({ queryKey: ['payments'], queryFn: paymentsApi.list, staleTime: 60_000 })

  const reset = () => setPagination((p) => ({ ...p, pageIndex: 0 }))
  const exportRows = () =>
    downloadCsv(
      'transactions',
      ['Order', 'Customer', 'Pieces', 'Amount', 'Payment', 'Date'],
      table.getPrePaginationRowModel().rows.map(({ original: r }) => [r.order.orderNumber, r.customer, r.order.items.map((i) => `${i.productName} x${i.quantity}`).join('; '), r.amount, label(r.payment), r.date]),
    )

  return (
    <Card
      className={className}
      title="Recent orders"
      note="The latest 100 orders"
      action={
        <div className="flex flex-wrap items-center gap-2">
          <input
            className="input w-44 py-2"
            placeholder="Search"
            aria-label="Search transactions"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              reset()
            }}
          />
          <select
            className="input w-auto py-2"
            aria-label="Payment status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value)
              reset()
            }}
          >
            <EnumOptions values={ORDER_PAYMENT_STATUSES} any="All payments" />
          </select>
          <button type="button" className="btn btn-secondary py-2" onClick={exportRows} disabled={!rows.length}>
            <Download className="h-4 w-4" aria-hidden="true" /> Export
          </button>
        </div>
      }
    >
      {orders.isLoading ? (
        <Spinner />
      ) : orders.error ? (
        <ErrorState error={orders.error} onRetry={orders.refetch} />
      ) : page.length === 0 ? (
        <EmptyState title="No transactions found">Try another search or payment status.</EmptyState>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[56rem] text-sm">
              <thead>
                {table.getHeaderGroups().map((g) => (
                  <tr key={g.id} className="border-y border-line text-left text-xs text-ink-soft">
                    {g.headers.map((h) => {
                      const dir = h.column.getIsSorted()
                      return (
                        <th
                          key={h.id}
                          aria-sort={dir ? (dir === 'asc' ? 'ascending' : 'descending') : undefined}
                          className={`px-3 py-2.5 font-medium whitespace-nowrap first:pl-6 ${h.id === 'amount' ? 'text-right' : ''}`}
                        >
                          {h.column.getCanSort() ? (
                            <button type="button" onClick={h.column.getToggleSortingHandler()} className="inline-flex items-center gap-1 hover:text-ink">
                              {flexRender(h.column.columnDef.header, h.getContext())}
                              {dir === 'asc' && <ArrowUp className="h-3 w-3" />}
                              {dir === 'desc' && <ArrowDown className="h-3 w-3" />}
                            </button>
                          ) : (
                            flexRender(h.column.columnDef.header, h.getContext())
                          )}
                        </th>
                      )
                    })}
                    <th className="pr-6">
                      <span className="sr-only">Actions</span>
                    </th>
                  </tr>
                ))}
              </thead>
              <tbody className="divide-y divide-line/70">
                {page.map((r, i) => {
                  const { order, customer } = r.original
                  const first = order.items[0]
                  const category = first && products.byId.get(first.productId)?.category
                  const photo = photoFor({ name: first?.productName, category })
                  const invoice = invoices[i]?.data?.find((v) => v.status !== 'CANCELLED')
                  const methods = invoice ? [...new Set((payments.data ?? []).filter((p) => p.invoiceId === invoice.id && !['FAILED', 'CANCELLED'].includes(p.status)).map((p) => label(p.paymentMethod)))] : []
                  return (
                    <tr key={r.id} className="transition-colors hover:bg-gold-wash/35">
                      <td className="py-3 pl-6 whitespace-nowrap">
                        <span className="block font-medium">{invoice?.invoiceNumber ?? 'Not billed'}</span>
                        <span className="text-xs text-ink-soft">{order.orderNumber}</span>
                      </td>
                      <td className="px-3">
                        <span className="flex items-center gap-2.5">
                          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-brand-wash font-display font-semibold text-brand" aria-hidden="true">
                            {customer.charAt(0)}
                          </span>
                          {customer}
                        </span>
                      </td>
                      <td className="px-3">
                        <span className="flex items-center gap-2.5">
                          {photo ? <img src={photo} alt="" loading="lazy" className="h-9 w-9 shrink-0 rounded-lg object-cover" /> : <JewelBadge category={category} size="sm" />}
                          <span className="max-w-36 truncate 2xl:max-w-56" title={order.items.map((x) => x.productName).join(', ')}>
                            {first?.productName}
                            {order.items.length > 1 && ` +${order.items.length - 1}`}
                          </span>
                        </span>
                      </td>
                      <td className="px-3 text-ink-soft">{methods.join(', ') || '—'}</td>
                      <td className="px-3 text-right font-semibold whitespace-nowrap tabular-nums">{money(order.totalAmount)}</td>
                      <td className="px-3">
                        <StatusBadge value={order.paymentStatus} />
                      </td>
                      <td className="px-3 whitespace-nowrap text-ink-soft">{friendlyDateTime(order.createdAt)}</td>
                      <td className="pr-6 text-right">
                        {/* A native select gives a keyboard- and touch-friendly menu that no table edge can clip. */}
                        <span className="relative inline-flex h-8 w-8 items-center justify-center rounded-full text-ink-soft focus-within:ring-2 focus-within:ring-gold-bright hover:bg-gold-wash">
                          <Ellipsis className="h-4 w-4" aria-hidden="true" />
                          <select
                            className="absolute inset-0 cursor-pointer opacity-0"
                            aria-label={`Actions for ${order.orderNumber}`}
                            value=""
                            onChange={(e) => {
                              const v = e.target.value
                              if (v === 'order') navigate(`/orders/${order.id}`)
                              else if (v === 'customer') navigate(`/customers/${order.customerId}`)
                              else if (v === 'print' && invoice) openInvoicePrint(invoice.id).catch(() => toast.error('Could not open the invoice'))
                            }}
                          >
                            <option value="" disabled>
                              Actions
                            </option>
                            <option value="order">Open order</option>
                            <option value="customer">Open customer</option>
                            {invoice && <option value="print">Print invoice</option>}
                          </select>
                        </span>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
          <Pagination
            page={pagination.pageIndex}
            totalPages={table.getPageCount()}
            totalElements={table.getPrePaginationRowModel().rows.length}
            onChange={(p) => setPagination((s) => ({ ...s, pageIndex: p }))}
          />
        </>
      )}
    </Card>
  )
}
