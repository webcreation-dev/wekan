import { NextResponse } from 'next/server'
import { requireAgent } from '@/lib/server/auth'
import { handler } from '@/lib/server/http'
import { deleteClientAccount } from '@/lib/server/deletion'

/** Supprime définitivement un compte client et tout ce qui lui est rattaché. */
export const DELETE = handler(async (_req: Request, { params }: { params: { id: string } }) => {
  await requireAgent()
  await deleteClientAccount(params.id)
  return NextResponse.json({ ok: true })
})
