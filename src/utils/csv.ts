type Cell = string | number | null | undefined

function cell(v: Cell): string {
  let s = String(v ?? '')
  // A leading = + - @ would run as a formula when the file is opened in a spreadsheet.
  if (typeof v === 'string' && /^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s
}

/** Saves rows as a CSV that Excel opens with the right characters. */
export function downloadCsv(name: string, head: string[], rows: Cell[][]) {
  const text = '﻿' + [head, ...rows].map((r) => r.map(cell).join(',')).join('\r\n')
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = `${name}.csv`
  a.click()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
