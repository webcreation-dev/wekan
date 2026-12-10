import { NextResponse } from 'next/server'
import { db } from '@/lib/server/db'
import { requireAgent } from '@/lib/server/auth'
import { ApiError, handler } from '@/lib/server/http'

/**
 * Réinitialise le mot de passe d'un client : il est déconnecté partout et, à sa
 * prochaine connexion, il choisit directement un nouveau mot de passe (sans l'ancien).
 */
export const POST = handler(async (_req: Request, { params }: { params: { id: string } }) => {
  await requireAgent()
  const user = await db.user.findUnique({ where: { id: params.id } })
  if (!user || user.role !== 'client') throw new ApiError(404, 'Utilisateur introuvable.')
  await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { passwordResetByAgentAt: new Date() } }),
    db.session.deleteMany({ where: { userId: user.id } }),
    db.passwordReset.deleteMany({ where: { userId: user.id } }),
  ])
  return NextResponse.json({ ok: true })
})
