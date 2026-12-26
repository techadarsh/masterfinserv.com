/** What the server tells the customer's page. Shared with the browser. */
export type CustomerFile = { id: number; kind: string; size: number; earlier: boolean; replaces: number | null; password: boolean; pdf: boolean }
export type CustomerStep = {
  key: string
  kind: 'details' | 'files'
  title: string
  help?: string
  helpUrl?: string | null
  required: boolean
  min?: number
  max?: number
  done: boolean
  files?: CustomerFile[]
}
/** After "send missing papers" one new file is enough: how many were wrong is not known here. */
export const enoughFiles = (files: CustomerFile[], min: number, again: boolean): boolean =>
  files.filter((f) => !f.earlier).length >= (again ? 1 : min)

export type CustomerView =
  | { state: 'sent' }
  | { state: 'open'; again: boolean; note: string | null; steps: CustomerStep[]; consentText: string; maxBytes: number }
