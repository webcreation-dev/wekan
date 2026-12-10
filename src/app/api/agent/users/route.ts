import { NextResponse } from 'next/server'
import { db } from '@/lib/server/db'
import { requireAgent } from '@/lib/server/auth'
import { handler } from '@/lib/server/http'
import { agentResetPending } from '@/lib/server/agent-reset'

export const dynamic = 'force-dynamic'

/** Liste des comptes clients (pour l'espace agent). */
export const GET = handler(async () => {
  await requireAgent()
  const users = await db.user.findMany({
    where: { role: 'client' },
    orderBy: { createdAt: 'desc' },
    select: {
      id: true, firstName: true, lastName: true, phone: true, email: true, createdAt: true,
      passwordResetByAgentAt: true,
      _count: { select: { requests: true } },
    },
  })
  return NextResponse.json({
    users: users.map(u => ({
      id: u.id,
      firstName: u.firstName,
      lastName: u.lastName,
      phone: u.phone,
      email: u.email,
      createdAt: u.createdAt.toISOString(),
      requests: u._count.requests,
      resetPending: agentResetPending(u.passwordResetByAgentAt),
    })),
  })
})
