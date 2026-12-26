import { lenderRequest } from '@/lib/documents/lender'

export const dynamic = 'force-dynamic'

/** A finished HTML page, see src/lib/documents/lender-page.ts. */
export async function GET(request: Request, { params }: { params: Promise<{ ref: string }> }) {
  return lenderRequest(request, (await params).ref)
}
