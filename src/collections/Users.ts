import { APIError, type CollectionConfig } from 'payload'
import { has, hiddenUnless, isAdmin, isAdminField } from '@/access/roles'

export const MIN_PASSWORD = 10

const LAST_ADMIN = 'This is the only admin account. Make someone else an admin first.'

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
    defaultColumns: ['name', 'email', 'role'],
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
  hooks: {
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
          if (totalDocs === 0) data.role = 'admin'
        } else if (originalDoc?.role === 'admin' && data.role && data.role !== 'admin') {
          const admins = await req.payload.count({
            collection: 'users',
            where: { role: { equals: 'admin' } },
            req,
          })
          if (admins.totalDocs <= 1) throw new APIError(LAST_ADMIN, 400, null, true)
        }
        return data
      },
    ],
    beforeDelete: [
      async ({ id, req }) => {
        const others = await req.payload.count({
          collection: 'users',
          where: { and: [{ role: { equals: 'admin' } }, { id: { not_equals: id } }] },
          req,
        })
        if (others.totalDocs === 0) throw new APIError(LAST_ADMIN, 400, null, true)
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
  ],
}
