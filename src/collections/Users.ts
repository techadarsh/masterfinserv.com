import { APIError, type CollectionConfig, type PayloadRequest } from 'payload'
import { has, hiddenUnless, isAdmin, isAdminField } from '@/access/roles'
import { forgetUser } from '@/lib/documents/hooks'
import { authenticatorEndpoints } from '@/lib/documents/stepup'

export const MIN_PASSWORD = 10

const LAST_ADMIN = 'This is the only admin account. Make someone else an admin first.'

const noOtherAdmin = async (req: PayloadRequest, id: number | string): Promise<boolean> => {
  const { totalDocs } = await req.payload.count({
    collection: 'users',
    where: { and: [{ role: { equals: 'admin' } }, { active: { not_equals: false } }, { id: { not_equals: id } }] },
    req,
  })
  return totalDocs === 0
}

export const Users: CollectionConfig = {
  slug: 'users',
  labels: { singular: 'Team login', plural: 'Team logins' },
  auth: {
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
    tokenExpiration: 60 * 60 * 8,
    cookies: {
      sameSite: 'Lax',
      secure: (process.env.SITE_URL ?? '').startsWith('https://'),
    },
  },
  admin: {
    group: 'Settings',
    useAsTitle: 'name',
    defaultColumns: ['name', 'email', 'role', 'active'],
    hidden: hiddenUnless('admin'),
    description:
      'People who can sign in here. Admin: everything. Editor: website content and offers, no leads. Staff: leads only.',
  },
  access: {
    admin: ({ req }) => has(req.user, 'admin', 'editor', 'staff'),
    create: isAdmin,
    delete: isAdmin,
    unlock: isAdmin,
    read: ({ req }) =>
      has(req.user, 'admin') ? true : req.user ? { id: { equals: req.user.id } } : false,
    update: ({ req }) =>
      has(req.user, 'admin') ? true : req.user ? { id: { equals: req.user.id } } : false,
  },
  endpoints: authenticatorEndpoints,
  hooks: {
    afterDelete: [forgetUser],
    beforeValidate: [
      ({ data }) => {
        const password = (data as { password?: unknown } | undefined)?.password
        if (typeof password === 'string' && password.length < MIN_PASSWORD)
          throw new APIError(`Use a password of at least ${MIN_PASSWORD} characters.`, 400, null, true)
        return data
      },
    ],
    beforeChange: [
      async ({ data, operation, originalDoc, req }) => {
        if (operation === 'create') {
          const { totalDocs } = await req.payload.count({ collection: 'users', req })
          if (totalDocs === 0) {
            // On a live server anyone could reach the sign-up page before the owner does.
            if (process.env.NODE_ENV === 'production' && req.payloadAPI !== 'local')
              throw new APIError('The first login is made on the server: set ADMIN_EMAIL and ADMIN_PASSWORD, then run the seed.', 403, null, true)
            data.role = 'admin'
          }
        } else if (has(originalDoc, 'admin') && !has({ ...originalDoc, ...data }, 'admin')) {
          if (await noOtherAdmin(req, originalDoc.id)) throw new APIError(LAST_ADMIN, 400, null, true)
        }
        return data
      },
    ],
    beforeLogin: [
      ({ user }) => {
        if (user.active === false) throw new APIError('This login has been switched off. Ask an admin.', 403, null, true)
      },
    ],
    beforeDelete: [
      async ({ id, req }) => {
        if (await noOtherAdmin(req, id)) throw new APIError(LAST_ADMIN, 400, null, true)
      },
    ],
  },
  fields: [
    { name: 'name', type: 'text', required: true, saveToJWT: true, maxLength: 100 },
    {
      name: 'role',
      type: 'select',
      required: true,
      defaultValue: 'staff',
      saveToJWT: true,
      options: [
        { label: 'Admin (everything)', value: 'admin' },
        { label: 'Editor (website content)', value: 'editor' },
        { label: 'Staff (leads)', value: 'staff' },
      ],
      access: { create: isAdminField, update: isAdminField },
    },
    { name: 'phone', type: 'text', maxLength: 20 },
    {
      name: 'active',
      label: 'Can sign in',
      type: 'checkbox',
      defaultValue: true,
      admin: { description: 'Untick when someone leaves. Their name stays on old leads, and new leads cannot be given to them.' },
      access: { create: isAdminField, update: isAdminField },
    },
    { name: 'authenticator', type: 'ui', admin: { disableListColumn: true, components: { Field: '/components/admin/documents/TeamAuthenticator#TeamAuthenticator' } } },
  ],
}
