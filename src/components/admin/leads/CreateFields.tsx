import type { RelationshipFieldServerProps } from 'payload'
import { teamMembers } from '@/lib/crm/team'
import { AssigneeSelect } from './CreateFieldsClient'

/** Names only: staff cannot read other people's logins, so the normal picker would show them nobody. */
export async function AssigneeOnCreate({ id, payload, user, path }: RelationshipFieldServerProps & { path?: string }) {
  if (id) return null
  return <AssigneeSelect path={path ?? 'assignedTo'} team={await teamMembers(payload, user)} />
}
