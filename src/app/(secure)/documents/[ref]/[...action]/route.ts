import { customerRequest } from '@/lib/documents/customer'

export const dynamic = 'force-dynamic'

type Context = { params: Promise<{ ref: string; action: string[] }> }
const handle = async (request: Request, { params }: Context) => {
  const { ref, action } = await params
  return customerRequest(request, ref, action)
}
export { handle as GET, handle as POST }
