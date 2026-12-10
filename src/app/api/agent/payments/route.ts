import { NextResponse } from 'next/server'
import { db } from '@/lib/server/db'
import { requireAgent } from '@/lib/server/auth'
import { handler } from '@/lib/server/http'
import { settlePayment } from '@/lib/server/payments'

export const dynamic = 'force-dynamic'

/** Toutes les tentatives de paiement (réussies, échouées, en attente), avec client et demande. */
export const GET = handler(async () => {
  await requireAgent()

  // Paiements restés « en attente » (client parti avant la fin) : on redemande leur état
  const pending = await db.payment.findMany({
    where: { status: 'pending', createdAt: { gt: new Date(Date.now() - 2 * 24 * 3600 * 1000) } },
    orderBy: { createdAt: 'desc' },
    take: 20,
  })
  await Promise.all(pending.map(p => settlePayment(p).catch(err => console.error('Mise à jour paiement :', err))))

  const payments = await db.payment.findMany({
    orderBy: { createdAt: 'desc' },
    include: { request: { select: { id: true, number: true, serviceName: true, price: true } } },
  })
  const users = await db.user.findMany({
    where: { id: { in: Array.from(new Set(payments.map(p => p.userId))) } },
    select: { id: true, firstName: true, lastName: true, phone: true },
  })
  const byId = new Map(users.map(u => [u.id, u]))
  return NextResponse.json({
    payments: payments.map(p => {
      const u = byId.get(p.userId)
      return {
        id: p.id,
        createdAt: p.createdAt.toISOString(),
        amount: p.amount,
        kind: p.kind,
        operator: p.operator,
        msisdn: p.msisdn,
        status: p.status,
        failureReason: p.failureReason,
        providerRef: p.providerRef,
        request: { id: p.request.id, ref: `DEM-${p.request.number}`, serviceName: p.request.serviceName, price: p.request.price },
        client: u ? { name: `${u.firstName} ${u.lastName}`.trim(), phone: u.phone } : { name: 'Compte supprimé', phone: '' },
      }
    }),
  })
})
