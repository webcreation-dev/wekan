import { NextResponse } from 'next/server'
import { createHash, randomBytes } from 'crypto'
import { db } from '@/lib/server/db'
import { handler, readJson } from '@/lib/server/http'
import { normalizeEmail } from '@/lib/server/email'
import { sendMail } from '@/lib/server/mailer'
import { emailLayout, escapeHtml } from '@/lib/server/email-template'

const RESET_MINUTES = 30

// Demande d'un lien de réinitialisation. La réponse est toujours la même,
// que l'adresse existe ou non, pour ne pas révéler quels e-mails ont un compte.
export const POST = handler(async (req: Request) => {
  const body = await readJson(req)
  const email = normalizeEmail(body.email)
  const ok = NextResponse.json({ ok: true })

  const user = await db.user.findUnique({ where: { email } })
  if (!user) return ok

  // Anti-abus : un seul lien par minute et par compte
  const recent = await db.passwordReset.findFirst({
    where: { userId: user.id, createdAt: { gt: new Date(Date.now() - 60_000) } },
  })
  if (recent) return ok

  const token = randomBytes(32).toString('base64url')
  await db.passwordReset.create({
    data: {
      userId: user.id,
      tokenHash: createHash('sha256').update(token).digest('hex'),
      expiresAt: new Date(Date.now() + RESET_MINUTES * 60_000),
    },
  })

  const origin = process.env.APP_URL || new URL(req.url).origin
  const link = `${origin}/reinitialiser?token=${token}`
  const name = escapeHtml(user.firstName)
  await sendMail({
    to: email,
    subject: 'Réinitialisation de votre mot de passe Wekan',
    text: `Bonjour ${user.firstName},\n\nNous avons reçu une demande de réinitialisation du mot de passe de votre compte Wekan.\nPour choisir un nouveau mot de passe, ouvrez ce lien (valable ${RESET_MINUTES} minutes) :\n${link}\n\nSi vous n'êtes pas à l'origine de cette demande, ignorez cet e-mail : votre mot de passe actuel reste inchangé.\n\nL'équipe Wekan`,
    html: emailLayout({
      origin,
      preheader: `Votre lien pour choisir un nouveau mot de passe (valable ${RESET_MINUTES} minutes).`,
      title: 'Réinitialisez votre mot de passe',
      paragraphs: [
        `Bonjour ${name},`,
        'Nous avons reçu une demande de réinitialisation du mot de passe de votre compte Wekan. Cliquez sur le bouton ci-dessous pour en choisir un nouveau.',
      ],
      cta: { label: 'Choisir un nouveau mot de passe', url: link },
      note: `Ce lien est valable ${RESET_MINUTES} minutes et ne peut être utilisé qu'une seule fois. Si vous n'êtes pas à l'origine de cette demande, ignorez simplement cet e-mail : votre mot de passe actuel reste inchangé.`,
    }),
  })
  return ok
})

