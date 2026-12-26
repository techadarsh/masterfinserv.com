import type { ListViewServerProps } from 'payload'
import { has } from '@/access/roles'

/** Hidden for staff; the endpoint itself also refuses them. */
export function ExportLeads({ payload, user }: Pick<ListViewServerProps, 'payload' | 'user'>) {
  if (!has(user, 'admin')) return null
  return (
    <a className="popup-button-list__button" href={`${payload.config.routes.api}/leads/export-csv`} download>
      Download all leads (CSV)
    </a>
  )
}
