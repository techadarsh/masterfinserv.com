/** One CSV cell. A value that a spreadsheet would run as a formula gets a leading apostrophe. */
export const csvCell = (value: unknown): string => {
  if (value === null || value === undefined) return ''
  let text = value instanceof Date ? value.toISOString() : String(value)
  if (typeof value !== 'number' && /^\s*[=+\-@\t\r＝＋－＠]/.test(text)) text = `'${text}`
  return /[",\n\r]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export const csvRow = (cells: unknown[]): string => `${cells.map(csvCell).join(',')}\r\n`
