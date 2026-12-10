import { NextResponse } from 'next/server'
import { db } from '@/lib/server/db'
import { createSession, hashPassword, publicUser } from '@/lib/server/auth'
import { ApiError, handler, readJson } from '@/lib/server/http'
import { normalizePhone } from '@/lib/server/phone'
import { agentResetPending } from '@/lib/server/agent-reset'

/** Nouveau mot de passe après réinitialisation par un agent (sans l'ancien), puis connexion. */
export const POST = handler(async (req: Request) => {
  const body = await readJson(req)
  const phone = normalizePhone(body.phone)
  const password = typeof body.password === 'string' ? body.password : ''
  if (password.length < 6) throw new ApiError(400, 'Le mot de passe doit contenir au moins 6 caractères.')

  const user = await db.user.findUnique({ where: { phone } })
  if (!user || !agentResetPending(user.passwordResetByAgentAt)) {
    throw new ApiError(400, 'Aucune réinitialisation en cours pour ce numéro. Contactez Wekan.')
  }
  // Mise à jour conditionnelle : une seule personne peut utiliser la réinitialisation
  const { count } = await db.user.updateMany({
    where: { id: user.id, passwordResetByAgentAt: user.passwordResetByAgentAt },
    data: { passwordHash: await hashPassword(password), passwordResetByAgentAt: null },
  })
  if (count !== 1) throw new ApiError(409, 'Ce mot de passe vient déjà d’être changé.')
  await createSession(user.id)
  return NextResponse.json({ user: publicUser({ ...user, passwordResetByAgentAt: null }) })
})
