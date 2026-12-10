import { NextResponse } from 'next/server'
import { db } from '@/lib/server/db'
import { requireAgent } from '@/lib/server/auth'
import { ApiError, handler, readJson, str } from '@/lib/server/http'
import { toRequestDto, withMessages } from '@/lib/server/requests'
import { deleteRequest } from '@/lib/server/deletion'

const STATUSES = ['awaiting_call', 'scheduled', 'completed', 'cancelled']

/**
 * Après l'appel : l'agent fixe la date, l'heure, l'avance et le prestataire ;
 * après l'évaluation sur place, il fixe le montant restant.
 * Corps (tous facultatifs) : { status, date, time, advance, balance, providerName, providerAvatar }
 * (« price » est accepté comme ancien nom de « advance »).
 * Si date et avance sont fournies sans statut, la demande passe à « scheduled ».
 */
export const PATCH = handler(async (req: Request, { params }: { params: { id: string } }) => {
  await requireAgent()
  const body = await readJson(req)
  const data: Record<string, unknown> = {}

  if (body.status !== undefined) {
    if (!STATUSES.includes(String(body.status))) throw new ApiError(400, 'Statut invalide.')
    data.status = body.status
  }
  if (body.date !== undefined) data.date = str(body.date, 40) || null
  if (body.time !== undefined) {
    const time = str(body.time, 5)
    if (time && !/^\d{2}:\d{2}$/.test(time)) throw new ApiError(400, 'Heure invalide (HH:MM).')
    data.time = time || null
  }
  const amount = (v: unknown, label: string, min: number) => {
    if (v === null || v === '') return null
    const n = Math.round(Number(v))
    if (!Number.isFinite(n) || n < min) throw new ApiError(400, `${label} invalide${min > 0 ? ` (minimum ${min} FCFA)` : ''}.`)
    return n
  }
  const advanceIn = body.advance !== undefined ? body.advance : body.price
  if (advanceIn !== undefined) data.advance = amount(advanceIn, 'Montant de l’avance', 100)
  if (body.balance !== undefined) data.balance = amount(body.balance, 'Montant restant', 0)
  if (body.providerName !== undefined) data.providerName = str(body.providerName, 80) || null
  if (body.providerAvatar !== undefined) data.providerAvatar = str(body.providerAvatar, 300) || null
  const before = await db.request.findUnique({ where: { id: params.id } })
  if (!before) throw new ApiError(404, 'Demande introuvable.')
  if (!data.status && before.status === 'awaiting_call' && (data.date ?? before.date) && (data.advance ?? before.advance) != null) data.status = 'scheduled'

  // Total demandé = avance + montant restant ; il ne peut pas descendre sous ce qui est déjà payé
  if ('advance' in data || 'balance' in data) {
    const advance = ('advance' in data ? data.advance : before.advance) as number | null
    const balance = ('balance' in data ? data.balance : before.balance) as number | null
    if (balance != null && advance == null) throw new ApiError(400, 'Fixez d’abord l’avance.')
    const total = advance == null ? null : advance + (balance ?? 0)
    const paid = (await db.payment.aggregate({ where: { requestId: before.id, status: 'succeeded' }, _sum: { amount: true } }))._sum.amount ?? 0
    if (paid > 0 && (total ?? 0) < paid) {
      throw new ApiError(400, `Le client a déjà payé ${paid.toLocaleString('fr-FR')} FCFA : le total ne peut pas être inférieur.`)
    }
    data.price = total
  }
  await db.request.update({ where: { id: params.id }, data })

  // Le client est prévenu dans la conversation de sa demande
  const after = { ...before, ...data } as typeof before
  const notice = clientNotice(before, after)
  if (notice) {
    await db.$transaction([
      db.message.create({ data: { requestId: before.id, sender: 'agent', text: notice } }),
      db.request.update({ where: { id: before.id }, data: { clientUnread: { increment: 1 } } }),
    ])
  }

  const request = await db.request.findUniqueOrThrow({ where: { id: params.id }, include: withMessages })
  return NextResponse.json({ request: toRequestDto(request, 'agent') })
})

/** Supprime définitivement la demande (conversation, vocaux, paiements). */
export const DELETE = handler(async (_req: Request, { params }: { params: { id: string } }) => {
  await requireAgent()
  await deleteRequest(params.id)
  return NextResponse.json({ ok: true })
})

type RequestRow = {
  status: string; date: string | null; time: string | null
  advance: number | null; balance: number | null; providerName: string | null
}

const fcfa = (n: number) => `${n.toLocaleString('fr-FR')} FCFA`

/** Message automatique envoyé au client quand la planification, les montants ou le statut changent. */
function clientNotice(before: RequestRow, after: RequestRow): string | null {
  if (after.status !== before.status && after.status === 'completed') return 'Votre intervention est terminée. Merci d’avoir fait confiance à Wekan !'
  if (after.status !== before.status && after.status === 'cancelled') return 'Votre demande a été annulée. Contactez-nous ici si besoin.'
  if (after.status !== 'scheduled') return null

  const lines: string[] = []
  const planChanged = after.date !== before.date || after.time !== before.time || after.advance !== before.advance || after.providerName !== before.providerName
  if (planChanged || before.status !== 'scheduled') {
    lines.push(`${before.status === 'scheduled' ? 'Mise à jour de votre intervention' : 'Votre intervention est planifiée'} : ${after.date ?? 'date à confirmer'}${after.time ? ` à ${after.time}` : ''}.`)
    if (after.advance != null && (after.advance !== before.advance || before.status !== 'scheduled')) {
      lines.push(`Avance à payer : ${fcfa(after.advance)}. Vous pouvez la régler depuis « Mes demandes ». Le montant restant sera fixé après l’évaluation sur place.`)
    }
    if (after.providerName) lines.push(`Artisan : ${after.providerName}.`)
  }
  if (after.balance !== before.balance && after.balance != null) {
    lines.push(after.balance > 0
      ? `Après l’évaluation sur place, le montant restant à payer est de ${fcfa(after.balance)}. Vous pouvez le régler depuis « Mes demandes ».`
      : 'Après l’évaluation sur place, aucun montant supplémentaire n’est à payer.')
  }
  return lines.length ? lines.join('\n') : null
}
