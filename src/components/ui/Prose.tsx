import type { DefaultNodeTypes, SerializedBlockNode } from '@payloadcms/richtext-lexical'
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'
import { RichText, type JSXConvertersFunction } from '@payloadcms/richtext-lexical/react'
import type { ReactNode } from 'react'
import { isSafeLink } from '@/fields/validate'
import { cn } from '@/lib/cn'
import { slugify } from '@/lib/slug'
import type { CalloutBlock, CtaInlineBlock, FaqInlineBlock, Media } from '@/payload-types'
import { Accordion } from './Accordion'
import { LinkButton } from './Button'
import { MediaImage } from './MediaImage'
import { SiteLink } from './SiteLink'

/** Any rich text value from the panel. */
export type RichTextValue = { root: { children: unknown[]; [k: string]: unknown }; [k: string]: unknown }

type Node = { type?: string; tag?: string; text?: string; children?: unknown[] }
/** The words of a rich text, without their looks. */
export const textOf = (node: Node): string => node.text ?? ((node.children ?? []) as Node[]).map(textOf).join('')

/** The h2 headings with the ids Prose gives them, for a table of contents. */
export const headingsOf = (value?: RichTextValue | null): { id: string; text: string }[] =>
  ((value?.root.children ?? []) as Node[])
    .filter((n) => n.type === 'heading' && n.tag === 'h2')
    .map((n) => ({ id: slugify(textOf(n)), text: textOf(n) }))
    .filter((h) => h.id)

const PATHS: Record<string, string> = { 'loan-products': '/loans/', posts: '/blog/', pages: '/', cities: '/locations/' }

type LinkFields = {
  linkType?: string
  url?: string
  newTab?: boolean
  doc?: { relationTo: string; value: unknown } | null
}

/** Null when the linked page is a draft or gone, or the address could run a script; the words then stay as plain text. */
const hrefOf = ({ linkType, url, doc }: LinkFields): string | null => {
  if (linkType !== 'internal') return url && isSafeLink(url) ? url : null
  const target = doc?.value
  const slug = target && typeof target === 'object' && 'slug' in target ? target.slug : null
  return doc && slug ? `${PATHS[doc.relationTo] ?? '/'}${String(slug)}` : null
}

/** Gives the address to use, or null to leave the words as plain text. */
type Resolve = (href: string) => string | null

const renderLink = (fields: LinkFields, children: ReactNode, resolve: Resolve) => {
  const written = hrefOf(fields)
  const href = written && resolve(written)
  return href ? (
    <SiteLink href={href} {...(fields.newTab ? { target: '_blank', rel: 'noopener noreferrer' } : {})}>
      {children}
    </SiteLink>
  ) : (
    <>{children}</>
  )
}

const TONES = {
  info: { label: 'Note', look: 'border-ink bg-wash' },
  tip: { label: 'Tip', look: 'border-deep bg-paper ring-1 ring-inset ring-rule' },
  warning: { label: 'Take care', look: 'border-error bg-paper ring-1 ring-inset ring-rule' },
}

type Blocks = CalloutBlock | FaqInlineBlock | CtaInlineBlock

const convertersWith = (resolve: Resolve): JSXConvertersFunction<DefaultNodeTypes | SerializedBlockNode<Blocks>> => ({ defaultConverters }) => ({
    ...defaultConverters,
    link: ({ node, nodesToJSX }) => renderLink(node.fields as LinkFields, nodesToJSX({ nodes: node.children }), resolve),
    autolink: ({ node, nodesToJSX }) => renderLink(node.fields as LinkFields, nodesToJSX({ nodes: node.children }), resolve),
    heading: ({ node, nodesToJSX }) => {
      const Tag = node.tag === 'h1' ? 'h2' : node.tag
      return <Tag id={slugify(textOf(node as Node)) || undefined}>{nodesToJSX({ nodes: node.children })}</Tag>
    },
    table: ({ node, nodesToJSX }) => (
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label="Table">
        <table className="figures w-full border-collapse [overflow-wrap:normal] border-t-2 border-deep text-left">
          <tbody>{nodesToJSX({ nodes: node.children })}</tbody>
        </table>
      </div>
    ),
    tablecell: ({ node, nodesToJSX }) => {
      const head = (node.headerState ?? 0) > 0
      const Cell = head ? 'th' : 'td'
      return (
        <Cell
          colSpan={node.colSpan && node.colSpan > 1 ? node.colSpan : undefined}
          rowSpan={node.rowSpan && node.rowSpan > 1 ? node.rowSpan : undefined}
          className={cn('min-w-28 border-b border-rule py-3 pr-5 align-top', head && 'font-semibold text-deep')}
        >
          {nodesToJSX({ nodes: node.children })}
        </Cell>
      )
    },
    upload: ({ node }) => {
      const media = node.value as unknown as Media | number
      if (typeof media !== 'object') return null
      const caption = (node.fields as { caption?: string } | undefined)?.caption
      if (!media.mimeType?.startsWith('image/'))
        return media.url ? <a href={media.url}>{caption || media.alt || media.filename}</a> : null
      return (
        <figure>
          <MediaImage media={media} sizes="(min-width: 768px) 720px, 100vw" className="h-auto w-full rounded-field" />
          {caption && <figcaption className="mt-2 text-small text-muted">{caption}</figcaption>}
        </figure>
      )
    },
    blocks: {
      callout: ({ node }) => {
        const { tone, title, text } = node.fields
        const { label, look } = TONES[tone] ?? TONES.info
        return (
          <aside className={cn('border-l-4 px-5 py-4', look)}>
            <p className="font-bold text-deep">{title || label}</p>
            <p className="mt-1 whitespace-pre-line">{text}</p>
          </aside>
        )
      },
      faqBlock: ({ node }) => {
        const items = (node.fields.items ?? []).map((i) => ({ id: i.id ?? undefined, title: i.q, content: i.a }))
        return items.length ? (
          <section>
            {node.fields.heading && <h2 className="mb-4">{node.fields.heading}</h2>}
            <Accordion items={items} />
          </section>
        ) : null
      },
      ctaBlock: ({ node }) => {
        const href = resolve(node.fields.buttonUrl)
        return (
          <aside className="cut-corner bg-wash p-6 sm:p-8">
            <p className="display pr-6 text-title text-deep">{node.fields.heading}</p>
            {node.fields.text && <p className="mt-2 whitespace-pre-line">{node.fields.text}</p>}
            {href && (
              <LinkButton href={href} className="mt-5">
                {node.fields.buttonLabel}
              </LinkButton>
            )}
          </aside>
        )
      },
    },
  })

/** Long text from the panel, with every block its editor offers. Pages use PageText, which also checks the links. */
export function Prose({
  value,
  className,
  resolve = (href) => href,
}: {
  value?: RichTextValue | null
  className?: string
  resolve?: Resolve
}) {
  if (!value?.root?.children?.length) return null
  return (
    <div className={cn('prose max-w-[68ch]', className)}>
      <RichText data={value as unknown as SerializedEditorState} converters={convertersWith(resolve)} disableContainer />
    </div>
  )
}
