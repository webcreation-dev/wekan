import 'server-only'
import type { Payment } from '@prisma/client'
import { db } from './db'
import { check } from './payment-provider'
import { paymentDue } from './requests'
import type { RequestPayment } from '@/types'

export function toPaymentDto(p: Payment): RequestPayment {
  return {
    id: p.id,
    amount: p.amount,
    operator: p.operator as RequestPayment['operator'],
    msisdn: p.msisdn,
    status: p.status as RequestPayment['status'],
    kind: p.kind as RequestPayment['kind'],
    failureReason: p.failureReason ?? undefined,
  }
}

/**
 * Met à jour un paiement en attente d'après le prestataire.
 * Sûr en cas d'appels simultanés (suivi du client + webhook) : un seul
 * appel fait passer le paiement de « pending » à son état final.
 */
export async function settlePayment(payment: Payment): Promise<Payment> {
  if (payment.status !== 'pending') return payment
  const { status, reason } = await check(payment)
  if (status === 'pending') return payment
  const { count } = await db.payment.updateMany({
    where: { id: payment.id, status: 'pending' },
    data: { status, failureReason: status === 'failed' ? reason ?? null : null },
  })
  if (count === 1 && status === 'succeeded') await confirmInConversation(payment.requestId, payment.amount)
  return (await db.payment.findUnique({ where: { id: payment.id } }))!
}

/** Message automatique dans la conversation de la demande. */
async function confirmInConversation(requestId: string, amount: number) {
  const request = await db.request.findUnique({
    where: { id: requestId },
    include: { payments: { where: { status: 'succeeded' }, select: { amount: true } } },
  })
  if (!request) return
  const paid = request.payments.reduce((sum, p) => sum + p.amount, 0)
  const { due } = paymentDue(request, paid)
  const fmt = (n: number) => `${n.toLocaleString('fr-FR')} FCFA`
  const text = due > 0
    ? `Paiement reçu : ${fmt(amount)}. Merci ! Reste à payer : ${fmt(due)}.`
    : request.balance == null
      ? `Avance reçue : ${fmt(amount)}. Merci ! Le montant restant vous sera communiqué après l’évaluation sur place.`
      : `Paiement reçu : ${fmt(amount)}. Votre intervention est entièrement réglée. Merci !`
  await db.$transaction([
    db.message.create({ data: { requestId, sender: 'agent', text } }),
    db.request.update({ where: { id: requestId }, data: { clientUnread: { increment: 1 }, agentUnread: { increment: 1 } } }),
  ])
}
