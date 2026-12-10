import { NextResponse } from 'next/server'
import { db } from '@/lib/server/db'
import { requireUser } from '@/lib/server/auth'
import { ApiError, handler } from '@/lib/server/http'
import { settlePayment, toPaymentDto } from '@/lib/server/payments'

export const dynamic = 'force-dynamic'

/** État d'un paiement (interrogé régulièrement pendant la validation). */
export const GET = handler(async (_req: Request, { params }: { params: { id: string } }) => {
  const user = await requireUser()
  const found = await db.payment.findUnique({ where: { id: params.id } })
  if (!found || (found.userId !== user.id && user.role !== 'agent')) throw new ApiError(404, 'Paiement introuvable.')
  const payment = await settlePayment(found)
  return NextResponse.json({ payment: toPaymentDto(payment) })
})
