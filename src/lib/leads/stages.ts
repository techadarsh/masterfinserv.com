export const STAGES = [
  { label: 'New', value: 'new' },
  { label: 'Contacted', value: 'contacted' },
  { label: 'Documents', value: 'documents' },
  { label: 'Submitted to lender', value: 'submitted' },
  { label: 'Approved', value: 'approved' },
  { label: 'Disbursed', value: 'disbursed' },
  { label: 'Closed', value: 'closed' },
] as const

export type Stage = (typeof STAGES)[number]['value']
/** A repeat enquiry joins the lead only while it is still being worked on. */
export const OPEN_STAGES: Stage[] = ['new', 'contacted', 'documents', 'submitted', 'approved']

export const PRIORITIES = [
  { label: 'High', value: 'high' },
  { label: 'Normal', value: 'normal' },
  { label: 'Low', value: 'low' },
] as const
