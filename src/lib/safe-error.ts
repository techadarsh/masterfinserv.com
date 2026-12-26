/**
 * What may be written to a log about an error. A failed query carries every value it was given and a mail error the
 * address, so only the kind, the code and a cleaned message stay, plus where it happened.
 */
export function safeError(error: unknown): { type: string; message: string; code?: string; status?: number; stack?: string } {
  if (!(error instanceof Error)) return { type: typeof error, message: 'Not an Error' }
  let root: Error & { code?: unknown; status?: unknown } = error
  for (let depth = 0; depth < 5 && root.cause instanceof Error; depth++) root = root.cause
  const message = root.message
    .replace(/\nparams:[\s\S]*$/, '')
    .replace(/[^\s<>"'(),:;]+@[^\s<>"'(),:;]+/g, '[email]')
    .replace(/\+?\d[\d\s-]{8,}\d/g, '[number]')
  const at = [error, root].map((e) => e.stack?.split('\n').filter((line) => /^\s+at /.test(line)).join('\n'))
  return {
    type: root.name,
    message,
    ...(root.code !== undefined && { code: String(root.code) }),
    ...(typeof root.status === 'number' && { status: root.status }),
    stack: at.find(Boolean),
  }
}
