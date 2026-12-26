import type { CollectionAfterChangeHook, CollectionBeforeChangeHook, CollectionConfig, PayloadRequest } from 'payload'

/** The address the public knows: the published document, or the last published version of an unpublished one. */
async function publicSlug(req: PayloadRequest, collection: 'posts' | 'loan-products', id: number | string) {
  const live = await req.payload.findByID({ collection, id, depth: 0, draft: false, disableErrors: true, req })
  if (live?._status === 'published') return live.slug
  const { docs } = await req.payload.findVersions({
    collection,
    where: { and: [{ parent: { equals: id } }, { 'version._status': { equals: 'published' } }] },
    sort: '-updatedAt',
    limit: 1,
    depth: 0,
    req,
  })
  return docs[0]?.version.slug
}

/** When a published page gets a new address, send the old one there. */
export function withSlugRedirects(hooks: CollectionConfig['hooks'], prefix: '/blog' | '/loans'): CollectionConfig['hooks'] {
  const key = (id: unknown) => `renamedFrom:${prefix}:${String(id)}`

  const remember: CollectionBeforeChangeHook = async ({ collection, data, originalDoc, operation, req }) => {
    if (operation === 'update' && data._status === 'published' && originalDoc?.id) {
      const slug = await publicSlug(req, collection.slug as 'posts' | 'loan-products', originalDoc.id)
      if (slug) req.context[key(originalDoc.id)] = slug
    }
    return data
  }

  const forward: CollectionAfterChangeHook = async ({ doc, req }) => {
    const old = req.context[key(doc.id)]
    delete req.context[key(doc.id)]
    if (doc._status !== 'published' || !doc.slug) return doc
    const from = `${prefix}/${String(old)}`
    const to = `${prefix}/${String(doc.slug)}`
    // Whatever is published here now must not be sent elsewhere.
    await req.payload.delete({ collection: 'redirects', where: { from: { equals: to } }, req })
    if (!old || old === doc.slug) return doc
    // Older rules that pointed at the old address go straight to the new one.
    await req.payload.update({ collection: 'redirects', where: { to: { equals: from } }, data: { to }, req })
    const { docs } = await req.payload.find({ collection: 'redirects', where: { from: { equals: from } }, limit: 1, depth: 0, req })
    if (docs[0]) await req.payload.update({ collection: 'redirects', id: docs[0].id, data: { to, permanent: true }, req })
    else await req.payload.create({ collection: 'redirects', data: { from, to, permanent: true }, req })
    return doc
  }

  return {
    ...hooks,
    beforeChange: [...(hooks?.beforeChange ?? []), remember],
    afterChange: [...(hooks?.afterChange ?? []), forward],
  }
}
