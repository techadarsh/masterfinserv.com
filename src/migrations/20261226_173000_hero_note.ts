import { MigrateUpArgs, sql } from '@payloadcms/db-postgres'

const OLD = 'The EMI is an estimate at an assumed rate.'
const NEW = 'The EMI is an estimate at the starting rate.'

/**
 * The seed leaves a home page alone once somebody has edited it, so this first sentence of ours stayed behind there.
 * Only the exact old sentence is changed: a text of the owner's own never is.
 */
export async function up({ db }: MigrateUpArgs): Promise<void> {
  await db.execute(sql`UPDATE "home_page_blocks_hero" SET "note" = ${NEW} WHERE "note" = ${OLD}`)
}

/** Nothing to undo: nobody can tell our sentence from the same words written by the owner. */
export async function down(): Promise<void> {}
