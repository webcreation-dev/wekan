import { NextResponse } from 'next/server'
import { createHash } from 'crypto'
import { db } from '@/lib/server/db'
import { hashPassword } from '@/lib/server/auth'
import { ApiError, handler, readJson } from '@/lib/server/http'

// Choix du nouveau mot de passe à partir du jeton reçu par e-mail.
export const POST = handler(async (req: Request) => {
  const body = await readJson(req)
  const token = typeof body.token === 'string' ? body.token : ''
  const password = typeof body.password === 'string' ? body.password : ''
  if (password.length < 6) throw new ApiError(400, 'Le mot de passe doit contenir au moins 6 caractères.')

  const reset = token
    ? await db.passwordReset.findUnique({ where: { tokenHash: createHash('sha256').update(token).digest('hex') } })
    : null
  if (!reset || reset.usedAt || reset.expiresAt < new Date()) {
    throw new ApiError(400, 'Ce lien est invalide ou a expiré. Demandez-en un nouveau.')
  }

  await db.$transaction([
    db.user.update({ where: { id: reset.userId }, data: { passwordHash: await hashPassword(password), passwordResetByAgentAt: null } }),
    db.passwordReset.update({ where: { id: reset.id }, data: { usedAt: new Date() } }),
    // Invalide les autres liens et déconnecte toutes les sessions ouvertes
    db.passwordReset.deleteMany({ where: { userId: reset.userId, id: { not: reset.id } } }),
    db.session.deleteMany({ where: { userId: reset.userId } }),
  ])
  return NextResponse.json({ ok: true })
})
