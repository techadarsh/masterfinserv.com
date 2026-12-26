/** Indian mobile as 10 digits, or null. Accepts +91, 0091, 0 prefixes, spaces and dashes. */
export const normaliseMobile = (input: string): string | null => {
  const trimmed = input.trim()
  if (!/^\+?[\d\s().-]+$/.test(trimmed)) return null
  const digits = trimmed.replace(/\D/g, '').replace(/^0+/, '')
  const local = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
  return /^[6-9]\d{9}$/.test(local) ? local : null
}

/** Digits for wa.me and tel: links. Ten digits, with or without a leading 0, are taken as an Indian number. */
export const internationalDigits = (input: string): string => {
  const digits = input.replace(/\D/g, '').replace(/^00/, '')
  const local = digits.replace(/^0/, '')
  return local.length === 10 && !input.trim().startsWith('+') ? `91${local}` : local
}

export const telUrl = (phone: string): string => {
  const digits = internationalDigits(phone)
  return digits ? `tel:+${digits}` : ''
}

export const whatsappUrl = (phone: string, message = ''): string => {
  const digits = internationalDigits(phone)
  if (!digits) return ''
  return `https://wa.me/${digits}${message ? `?text=${encodeURIComponent(message)}` : ''}`
}
