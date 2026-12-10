import { NextResponse } from 'next/server'
import { randomUUID } from 'crypto'
import { db } from '@/lib/server/db'
import { requireUser } from '@/lib/server/auth'
import { ApiError, handler, readJson } from '@/lib/server/http'
import { normalizePhone } from '@/lib/server/phone'
import { findAccessibleRequest, paymentDue } from '@/lib/server/requests'
import { initiate, Operator, OPERATORS } from '@/lib/server/payment-provider'
import { settlePayment, toPaymentDto } from '@/lib/server/payments'

/**
 * Le client paie ce qui est dû, en une fois : l'avance, puis le montant restant
 * fixé après l'évaluation sur place. Le montant est imposé par le serveur.
 * Corps : { operator: 'MTN' | 'MOOV' | 'CELTIIS', msisdn }
 */
export const POST = handler(async (req: Request, { params }: { params: { id: string } }) => {
  const user = await requireUser()
  const request = await findAccessibleRequest(params.id, { id: user.id, role: 'client' })
  if (request.status !== 'scheduled') throw new ApiError(400, 'Cette demande ne peut pas être payée pour le moment.')

  const body = await readJson(req)
  const operator = String(body.operator ?? '').toUpperCase() as Operator
  if (!OPERATORS.includes(operator)) throw new ApiError(400, 'Opérateur invalide.')
  const msisdn = normalizePhone(body.msisdn)

  // Un seul paiement à la fois : on vérifie d'abord ceux encore en attente
  const pending = await db.payment.findMany({ where: { requestId: request.id, status: 'pending' } })
  for (const p of pending) {
    const settled = await settlePayment(p)
    if (settled.status === 'pending') throw new ApiError(409, 'Un paiement est déjà en cours de validation sur votre téléphone.')
  }

  const paid = (await db.payment.aggregate({ where: { requestId: request.id, status: 'succeeded' }, _sum: { amount: true } }))._sum.amount ?? 0
  const { stage, due } = paymentDue(request, paid)
  if (!stage || due <= 0) {
    throw new ApiError(400, request.balance == null && request.advance != null
      ? 'Votre avance est réglée. Le montant restant vous sera communiqué après l’évaluation sur place.'
      : 'Rien à payer pour le moment.')
  }

  const id = randomUUID()
  const origin = process.env.APP_URL || new URL(req.url).origin
  const providerRef = await initiate({
    amount: due, operator, msisdn,
    reference: id,
    firstName: user.firstName,
    lastName: user.lastName,
    reason: `Wekan DEM-${request.number} · ${stage === 'advance' ? 'Avance' : 'Reste'} · ${request.serviceName}`,
    callbackUrl: `${origin}/api/payments/webhook`,
  })
  const payment = await db.payment.create({
    data: { id, requestId: request.id, userId: user.id, amount: due, kind: stage, operator, msisdn, providerRef },
  })
  return NextResponse.json({ payment: toPaymentDto(payment) }, { status: 201 })
})
