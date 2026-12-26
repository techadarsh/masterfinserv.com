import type { Payload } from 'payload'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { Users } from '@/collections/Users'
import { guardLeadSort } from '@/hooks/leads'
import { ensureAdmin } from '@/seed/admin'
import { getCity, getPage, getPost, getProduct } from './data/content'
import { keepSince } from './leads/retention'
import { withoutControls } from './leads/schema'
import { safeError } from './safe-error'

const db = vi.hoisted(() => ({ find: vi.fn() }))
vi.mock('./data/core', async (original) => ({
  ...(await original<object>()),
  payloadClient: async () => db,
  cached: (_key: string, _tags: string[], read: unknown) => read,
}))
vi.mock('./data/preview', () => ({ previewUser: async () => null }))

afterEach(() => vi.unstubAllEnvs())

describe('staff cannot learn about team mates by sorting', () => {
  const sortAs = (role: string, sort: unknown) => () => guardLeadSort({ args: { sort }, req: { user: { role } } } as never)
  it.each(['assignedTo.email', '-assignedTo.role', 'assignedTo__email', '-assignedTo__role', 'name, -assignedTo__email', ['assignedTo__email']])('%s', (sort) => {
    expect(sortAs('staff', sort)).toThrow('You cannot sort by this.')
    expect(sortAs('admin', sort)).not.toThrow()
  })
  it('leaves other sorting alone', () => expect(sortAs('staff', ['assignedTo', '-createdAt'])).not.toThrow())
})

describe('the first login', () => {
  const create = (payloadAPI: string, users = 0) =>
    Users.hooks!.beforeChange![0]!({ data: { role: 'staff' }, operation: 'create', req: { payloadAPI, payload: { count: async () => ({ totalDocs: users }) } } } as never)
  it('cannot be taken over the web on a live server', async () => {
    vi.stubEnv('NODE_ENV', 'production')
    await expect(create('REST')).rejects.toThrow('run the seed')
    expect(await create('local')).toMatchObject({ role: 'admin' })
    expect(await create('REST', 1)).toMatchObject({ role: 'staff' })
  })
  it('is open while developing', async () => expect(await create('REST')).toMatchObject({ role: 'admin' }))

  it('is not made again by a later seed', async () => {
    const env = { ADMIN_EMAIL: 'old@example.com', ADMIN_PASSWORD: 'long enough 1' }
    const seed = async (admins: number, sameEmail: number, force = false) => {
      const make = vi.fn()
      const count = async ({ where }: { where: object }) => ({ totalDocs: 'email' in where ? sameEmail : admins })
      return [await ensureAdmin({ count, create: make } as unknown as Payload, env, force), make.mock.calls.length]
    }
    expect(await seed(0, 0)).toEqual(['created', 1])
    expect(await seed(1, 0)).toEqual(['present', 0])
    expect(await seed(1, 0, true)).toEqual(['created', 1])
    expect(await seed(1, 1, true)).toEqual(['present', 0])
  })
})

it('made-up addresses are not looked up, so they cannot fill the cache', async () => {
  db.find.mockResolvedValue({ docs: [] })
  for (const get of [getProduct, getPost, getPage, getCity]) expect(await get('made-up')).toBeNull()
  expect(db.find).toHaveBeenCalledTimes(4)
  for (const [query] of db.find.mock.calls) expect(query).not.toHaveProperty('where')
})

describe('logs', () => {
  it('never hold the values of a failed query', () => {
    const cause = Object.assign(new Error('invalid byte sequence for encoding "UTF8": 0x00'), { code: '22021', detail: 'Key (phone)=(9811111112)' })
    const out = JSON.stringify(safeError(new Error('Failed query: insert into "leads"\nparams: Asha,9811111112,asha@example.com', { cause })))
    expect(out).toContain('22021')
    expect(out).not.toMatch(/Asha|9811111112|asha@/)
    expect(JSON.stringify(safeError(new Error('Failed query: x\nparams: Asha')))).not.toContain('Asha')
  })
  it('never hold addresses or numbers', () => {
    expect(safeError(Object.assign(new Error('550 <asha@example.com> +91 98111 11112 rejected'), { rejected: ['asha@example.com'] })))
      .toMatchObject({ message: '550 <[email]> [number] rejected' })
  })
})

it('keeps leads for 24 months', () => expect(keepSince(new Date('2027-03-15T00:00:00Z'))).toBe('2025-03-15T00:00:00.000Z'))
it('removes characters the database refuses', () => expect(withoutControls('a\0b')).toBe('a b'))
