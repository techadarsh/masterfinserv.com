import { convertLexicalToPlaintext } from '@payloadcms/richtext-lexical/plaintext'
import type { SerializedEditorState } from '@payloadcms/richtext-lexical/lexical'

/** Below this, a city page would be a thin doorway page, so it is not created. */
export const CITY_PAGE_MIN_CHARS = 1200

export const plainTextLength = (content: unknown): number =>
  content && typeof content === 'object'
    ? convertLexicalToPlaintext({ data: content as SerializedEditorState }).trim().length
    : 0

export const cityHasPage = (city: { hasPage?: boolean | null; localContent?: unknown }): boolean =>
  city.hasPage === true && plainTextLength(city.localContent) >= CITY_PAGE_MIN_CHARS
