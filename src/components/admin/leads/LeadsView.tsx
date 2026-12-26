import { SetStepNav } from '@payloadcms/ui'
import { DefaultListView } from '@payloadcms/ui'
import type { ListViewClientProps, ListViewServerProps } from 'payload'
import { has } from '@/access/roles'
import { boardData, deskPage, LIST_SIZE, loanOptions, readFilters } from '@/lib/crm/desk'
import { Desk, type DeskView } from './Desk'

const VIEW_KEY = 'leads-view'

/** The remembered choice of this person. */
async function savedView({ payload, user }: ListViewServerProps): Promise<DeskView> {
  const { docs } = await payload.find({
    collection: 'payload-preferences',
    where: { and: [{ key: { equals: VIEW_KEY } }, { 'user.value': { equals: user!.id } }, { 'user.relationTo': { equals: 'users' } }] },
    limit: 1,
    depth: 0,
    user,
    overrideAccess: false,
  })
  return (docs[0]?.value as { view?: string } | undefined)?.view === 'list' ? 'list' : 'board'
}

export async function LeadsView(props: ListViewServerProps & ListViewClientProps) {
  const { payload, user, searchParams } = props
  if (!user || !has(user, 'admin', 'staff')) return null

  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(searchParams ?? {})) if (typeof value === 'string') params.set(key, value)

  // Payload's own table keeps bulk changes and column filters for the admin.
  if (params.get('view') === 'table' && has(user, 'admin')) {
    const { payload: _p, user: _u, collectionConfig: _c, i18n: _i, permissions: _pe, params: _pa, searchParams: _s, locale: _l, data: _d, ...client } =
      props as unknown as Record<string, unknown>
    return <DefaultListView {...(client as unknown as ListViewClientProps)} />
  }

  const asked = params.get('view')
  const view: DeskView = asked === 'list' || asked === 'board' ? asked : await savedView(props)
  const page = Math.max(1, Math.trunc(Number(params.get('p'))) || 1)
  const filters = readFilters(params)
  const asker = { payload, user }
  const now = new Date()
  const [board, list, loans] = await Promise.all([
    view === 'board' ? boardData(asker, filters, now) : null,
    view === 'list' ? deskPage(asker, filters, { page, limit: LIST_SIZE }, now) : null,
    loanOptions(asker),
  ])
  return (
    <>
      <SetStepNav nav={[{ label: 'Leads' }]} />
      <Desk
        initial={{ view, filters, page, board, list, at: now.toISOString() }}
        loans={loans}
        isAdmin={has(user, 'admin')}
      />
    </>
  )
}
