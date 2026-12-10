import 'server-only'
import { db } from './db'
import { ApiError } from './http'
import { settlePayment } from './payments'
import { deleteVoiceFiles } from './storage'

/** Refuse la suppression tant qu'un paiement attend encore la validation du client. */
async function assertNoPaymentInProgress(where: { requestId?: string; request?: { userId: string } }) {
  const pending = await db.payment.findMany({ where: { ...where, status: 'pending' } })
  for (const p of pending) {
    const settled = await settlePayment(p).catch(() => p)
    if (settled.status === 'pending') {
      throw new ApiError(409, 'Un paiement est en cours de validation. Réessayez dans quelques minutes.')
    }
  }
}

/** Supprime une demande avec sa conversation, ses vocaux et ses paiements. */
export async function deleteRequest(id: string) {
  const request = await db.request.findUnique({ where: { id }, include: { messages: { select: { voiceId: true } } } })
  if (!request) throw new ApiError(404, 'Demande introuvable.')
  await assertNoPaymentInProgress({ requestId: id })

  const voiceIds = request.messages.map(m => m.voiceId).filter((v): v is string => !!v)
  const voices = await db.voice.findMany({ where: { id: { in: voiceIds } }, select: { id: true, fileName: true } })
  await db.$transaction([
    db.request.delete({ where: { id } }), // messages et paiements supprimés en cascade
    db.voice.deleteMany({ where: { id: { in: voices.map(v => v.id) } } }),
  ])
  await deleteVoiceFiles(voices.map(v => v.fileName))
}

/** Supprime un compte client et tout ce qui lui est rattaché. */
export async function deleteClientAccount(id: string) {
  const user = await db.user.findUnique({ where: { id } })
  if (!user || user.role !== 'client') throw new ApiError(404, 'Utilisateur introuvable.')
  await assertNoPaymentInProgress({ request: { userId: id } })

  const voices = await db.voice.findMany({ where: { userId: id }, select: { fileName: true } })
  // Cascade : sessions, demandes (messages, paiements), vocaux, adresses, liens de réinitialisation
  await db.user.delete({ where: { id } })
  await deleteVoiceFiles(voices.map(v => v.fileName))
}
