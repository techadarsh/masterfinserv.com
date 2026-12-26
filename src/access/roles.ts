import type { Access, CollectionConfig, FieldAccess, PayloadRequest, Where } from 'payload'

export type Role = 'admin' | 'editor' | 'staff'

/** True when the user has one of the given roles and has not been switched off. */
export const has = (user: unknown, ...roles: Role[]): boolean => {
  const { role, active } = (user as { role?: Role | null; active?: boolean | null } | null | undefined) ?? {}
  return !!role && active !== false && roles.includes(role)
}

export const anyRole =
  (...roles: Role[]): Access =>
  ({ req }) =>
    has(req.user, ...roles)

export const isAdmin = anyRole('admin')
export const nobody: Access = () => false
export const isAdminField: FieldAccess = ({ req }) => has(req.user, 'admin')
export const nobodyField: FieldAccess = () => false

/** Hides an entry from the admin menu. This is only tidiness: the access functions are the security. */
export const hiddenUnless =
  (...roles: Role[]) =>
  ({ user }: { user: unknown }): boolean =>
    !has(user, ...roles)

/**
 * The public website reads through the Local API with this context and `overrideAccess: false`.
 * REST callers cannot set context, so content stays closed to anonymous API calls while drafts
 * and private fields can never reach a page, not even through a populated relation.
 */
export const SITE_CONTEXT = { publicSite: true } as const
export const isSiteRead = (req: PayloadRequest): boolean => req.context?.publicSite === true

const PUBLISHED: Where = { _status: { equals: 'published' } }

/** Published for the website, everything for admin and editor, nothing for others. */
export const readContent: Access = ({ req }) => {
  if (has(req.user, 'admin', 'editor')) return true
  return isSiteRead(req) ? PUBLISHED : false
}

/** As above, and staff can also pick published entries in lead dropdowns. */
export const readContentForLeads: Access = ({ req }) => {
  if (has(req.user, 'admin', 'editor')) return true
  return isSiteRead(req) || has(req.user, 'staff') ? PUBLISHED : false
}

export const contentAccess: CollectionConfig['access'] = {
  read: readContent,
  readVersions: anyRole('admin', 'editor'),
  create: anyRole('admin', 'editor'),
  update: anyRole('admin', 'editor'),
  delete: anyRole('admin', 'editor'),
}

/** Settings: admin edits, editor may look, the website reads. */
export const readSettings: Access = ({ req }) => has(req.user, 'admin', 'editor') || isSiteRead(req)
