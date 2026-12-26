import { seal, unseal } from './crypto'

/** Every encrypted column and the value that ties it to its row. Also the list for sealing again after a key change. */
export const SEALED = {
  document_requests: { row: 'lead_id', columns: ['secret_enc', 'note_enc', 'draft_enc', 'details_enc'] },
  document_files: { row: 'name', columns: ['key_enc', 'name_enc', 'password_enc'] },
  document_links: { row: 'ref', columns: ['secret_enc', 'code_enc'] },
  document_sessions: { row: 'token_hash', columns: ['person_enc'] },
  document_log: { row: 'uid', columns: ['person_enc'] },
  authenticators: { row: 'user_id', columns: ['secret_enc', 'pending_enc', 'recovery_enc', 'setup_enc'] },
} as const

export type SealedTable = keyof typeof SEALED
type Column<T extends SealedTable> = (typeof SEALED)[T]['columns'][number]

export const context = (table: string, column: string, row: string | number): string => `${table}.${column}:${row}`

export const sealIn = <T extends SealedTable>(table: T, column: Column<T>, row: string | number, value: string | Buffer): string =>
  seal(value, context(table, column, row))

export const openFrom = <T extends SealedTable>(table: T, column: Column<T>, row: string | number, sealed: string): string =>
  unseal(sealed, context(table, column, row))
