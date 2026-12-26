import type { FieldErrors } from './schema'

export type EnquiryState =
  | { status: 'idle' }
  | {
      status: 'error'
      message: string
      fieldErrors: FieldErrors
      /** What the visitor typed, so the form can be filled again after React resets it. */
      values: Record<string, string>
      /** A way to reach us that works even when saving failed. */
      whatsappUrl: string | null
    }
  | { status: 'success'; title: string; message: string | null; whatsappUrl: string | null }

export const INITIAL_ENQUIRY_STATE: EnquiryState = { status: 'idle' }
