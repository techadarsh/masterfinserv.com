import type { UIFieldServerProps } from 'payload'
import { has } from '@/access/roles'
import { loanOptions } from '@/lib/crm/desk'
import { teamMembers } from '@/lib/crm/team'
import { LeadPanel } from './LeadPanelClient'

/** Top of the lead page. A new lead has no panel yet. */
export async function LeadPanelField({ id, payload, user }: UIFieldServerProps) {
  if (!id || !user || !has(user, 'admin', 'staff')) return null
  const [team, loans, crm] = await Promise.all([
    teamMembers(payload, user),
    loanOptions({ payload, user }),
    payload.findGlobal({ slug: 'crm-settings', depth: 0, user, overrideAccess: false }),
  ])
  const templates = (crm.whatsappTemplates ?? []).map(({ name, message }) => ({ name, message }))
  return <LeadPanel team={team} loans={loans} templates={templates} userId={Number(user.id)} isAdmin={has(user, 'admin')} />
}
