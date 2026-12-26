import type { CollectionConfig, Field } from 'payload'
import { nobody } from '@/access/roles'

/**
 * Tables behind the secure document feature (docs/SECURE-DOCUMENTS.md). Nobody reaches them through Payload's own API
 * or screens, not even an admin: every read goes through src/lib/documents, which checks the role, asks for the
 * authenticator code and writes the log. Columns that end in "Enc" are encrypted with DOCUMENTS_KEY.
 * `leadId` is a plain number, so the log can outlive the lead.
 */
const closed = (slug: string, fields: Field[]): CollectionConfig => ({
  slug,
  admin: { hidden: true },
  access: { read: nobody, create: nobody, update: nobody, delete: nobody, readVersions: nobody, unlock: nobody },
  lockDocuments: false,
  fields,
})

const text = (name: string, more: object = {}): Field => ({ name, type: 'text', ...more }) as Field
const number = (name: string, more: object = {}): Field => ({ name, type: 'number', ...more }) as Field
const date = (name: string, more: object = {}): Field => ({ name, type: 'date', ...more }) as Field
const must = { required: true }
const key = { required: true, unique: true, index: true }

/** One per lead: the customer's link, what was asked and the answers. */
export const DocumentRequests = closed('document-requests', [
  number('leadId', key),
  text('ref', key),
  text('secretHash', key),
  text('secretEnc', must),
  text('work', must),
  { name: 'papers', type: 'json', required: true },
  /** Keys of the screens in this round. */
  { name: 'asked', type: 'json', required: true },
  text('noteEnc'),
  text('state', { ...must, defaultValue: 'open' }), // open, sent, off
  number('round', { ...must, defaultValue: 1 }),
  number('tries', { ...must, defaultValue: 0 }),
  date('expiresAt', must),
  text('draftEnc'),
  text('detailsEnc'),
  date('submittedAt'),
  date('firstDataAt', { index: true }),
  date('activeAt', { ...must, index: true }),
  date('finishedAt', { index: true }),
])

export const DocumentFiles = closed('document-files', [
  number('requestId', { ...must, index: true }),
  text('uploadKey', key),
  /** Random name on the disk. */
  text('name', key),
  text('type', must),
  text('kind', must),
  number('size', must),
  number('round', must),
  { name: 'sent', type: 'checkbox', required: true, defaultValue: false },
  /** The file that goes away when this round is sent. */
  number('replaces'),
  text('keyEnc', must),
  text('nameEnc'),
  text('passwordEnc'),
])

/** One per bank, so that each can be traced and switched off alone. */
export const DocumentLinks = closed('document-links', [
  number('leadId', { ...must, index: true }),
  text('ref', key),
  text('secretHash', key),
  text('secretEnc', must),
  text('codeEnc', must),
  text('lender', must),
  text('state', { ...must, defaultValue: 'on' }), // on, off
  number('tries', { ...must, defaultValue: 0 }),
  date('expiresAt', must),
  number('maxDownloads'),
  number('downloads', { ...must, defaultValue: 0 }),
])

/** Open customer and lender pages, and staff who have entered their authenticator code. */
export const DocumentSessions = closed('document-sessions', [
  text('tokenHash', key),
  text('kind', must), // customer, lender, staff
  /** Request, link or user. */
  number('targetId', { ...must, index: true }),
  text('loginId'),
  text('personEnc'),
  text('bank'),
  date('startedAt', must),
  date('seenAt', { ...must, index: true }),
])

/** Append-only: the migration adds a trigger that refuses changes and early deletion. */
export const DocumentLog = closed('document-log', [
  number('leadId', { index: true }),
  date('at', { ...must, index: true }),
  text('event', must),
  text('actor', must), // customer, staff, lender, system
  number('userId'),
  text('uid', key),
  text('personEnc'),
  text('bank'),
  text('ref'),
  text('fileType'),
  text('detail'),
  text('ip'),
])

export const Authenticators = closed('authenticators', [
  number('userId', key),
  text('secretEnc'),
  text('pendingEnc'),
  number('lastStep', { ...must, defaultValue: 0 }),
  text('recoveryEnc'),
  text('setupEnc'),
  date('setupUntil'),
  number('tries', { ...must, defaultValue: 0 }),
  date('lockedUntil'),
  date('confirmedAt'),
])

export const documentCollections = [DocumentRequests, DocumentFiles, DocumentLinks, DocumentSessions, DocumentLog, Authenticators]
