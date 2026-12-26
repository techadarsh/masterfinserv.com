import { CustomerApp } from '@/components/documents/CustomerApp'
import { getSettings } from '@/lib/data'
import { whatsappUrl } from '@/lib/phone'

/**
 * The same page for every reference, whether the link works or not. The secret is after the "#", which only the
 * browser knows, so there is nothing to look up here yet.
 */
export default async function DocumentsPage() {
  const { contact } = await getSettings()
  const phone = contact?.whatsapp || contact?.phone
  return <CustomerApp whatsapp={phone ? whatsappUrl(phone, 'Hello, I need help with sending my documents.') : null} />
}
