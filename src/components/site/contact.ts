import type { SiteSettings } from '@/lib/data'
import { telUrl, whatsappUrl } from '@/lib/phone'

/** Links for the call and WhatsApp buttons. Empty when the number is not set, so the button can be left out. */
export const contactLinks = ({ contact }: SiteSettings) => ({
  phone: contact?.phone ?? '',
  tel: contact?.phone ? telUrl(contact.phone) : '',
  whatsapp: contact?.whatsapp || contact?.phone ? whatsappUrl(contact.whatsapp || contact.phone!, contact.defaultMessage ?? '') : '',
})

/** 94068 68025 */
export const showPhone = (phone: string): string => phone.replace(/^(\d{5})(\d{5})$/, '$1 $2')
