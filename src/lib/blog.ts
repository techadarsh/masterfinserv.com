/** Page 1 has no number, so each list has one address. */
export const listPath = (base: string, page: number): string => (page > 1 ? `${base}?page=${page}` : base)

/** `?page=` as a whole number, 1 when absent, null when it is not a page number. */
export function pageNumber(value: string | string[] | undefined): number | null {
  if (value === undefined) return 1
  return typeof value === 'string' && /^[1-9]\d{0,3}$/.test(value) ? Number(value) : null
}

const XML: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }
export const escapeXml = (value: string): string =>
  value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/[&<>"']/g, (c) => XML[c]!)
