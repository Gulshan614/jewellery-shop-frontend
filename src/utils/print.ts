import toast from 'react-hot-toast'
import { billingApi } from '../api/sales'
import { errorMessage } from '../api/errors'

/**
 * The invoice print view needs the auth header, so a plain link would get a 401.
 * Fetch it as HTML and open it from a Blob URL; the browser's print dialog makes the PDF.
 */
export async function openInvoicePrint(invoiceId: number) {
  // Open the tab first, inside the click, so pop-up blockers allow it.
  const win = window.open('', '_blank')
  try {
    const html = await billingApi.printHtml(invoiceId)
    const url = URL.createObjectURL(new Blob([html], { type: 'text/html' }))
    if (win) win.location.href = url
    else window.location.href = url
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } catch (err) {
    win?.close()
    toast.error(errorMessage(err))
  }
}
