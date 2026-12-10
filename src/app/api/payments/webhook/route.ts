import { NextResponse } from 'next/server'
import { db } from '@/lib/server/db'
import { settlePayment } from '@/lib/server/payments'

export const dynamic = 'force-dynamic'

// Appelé par LocaPay quand un paiement aboutit ou échoue : { reference, status }.
// On ne fait jamais confiance au contenu reçu : il sert seulement à retrouver
// le paiement, dont l'état réel est ensuite redemandé à LocaPay (settlePayment).
export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as { reference?: unknown }
  const reference = typeof body.reference === 'string' ? body.reference : ''
  const payment = reference ? await db.payment.findFirst({ where: { providerRef: reference } }) : null
  if (payment) {
    try {
      await settlePayment(payment)
    } catch (err) {
      console.error('Webhook paiement :', err)
    }
  }
  return NextResponse.json({ received: true })
}
