import 'server-only'
import nodemailer from 'nodemailer'

// Envoi d'e-mails transactionnels par SMTP (Gmail ou autre).
// Variables : MAIL_HOST, MAIL_PORT, MAIL_USERNAME, MAIL_PASSWORD, MAIL_ENCRYPTION (ssl|tls),
// MAIL_FROM_NAME (facultatif, « Wekan » par défaut).
// Sans MAIL_HOST : l'e-mail est seulement affiché dans la console du serveur (développement).

export interface Mail {
  to: string
  subject: string
  text: string
  html: string
}

let transporter: nodemailer.Transporter | null = null

function getTransporter() {
  if (transporter) return transporter
  const port = Number(process.env.MAIL_PORT || 465)
  transporter = nodemailer.createTransport({
    host: process.env.MAIL_HOST,
    port,
    secure: (process.env.MAIL_ENCRYPTION || (port === 465 ? 'ssl' : 'tls')).toLowerCase() === 'ssl',
    auth: { user: process.env.MAIL_USERNAME, pass: process.env.MAIL_PASSWORD },
  })
  return transporter
}

export async function sendMail(mail: Mail) {
  if (!process.env.MAIL_HOST) {
    console.log(`[mail] (non envoyé, MAIL_HOST absent) À : ${mail.to}\nObjet : ${mail.subject}\n${mail.text}`)
    return
  }
  const fromName = process.env.MAIL_FROM_NAME || 'Wekan'
  await getTransporter().sendMail({
    from: { name: fromName, address: process.env.MAIL_FROM_ADDRESS || process.env.MAIL_USERNAME! },
    to: mail.to,
    subject: mail.subject,
    text: mail.text,
    html: mail.html,
  })
}
