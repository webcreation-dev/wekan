import 'server-only'

// Gabarit HTML commun à tous les e-mails Wekan.
// Mise en page en tableaux + styles en ligne : compatible Gmail, Outlook, Apple Mail.

const BLUE = '#2d7ff9'
const NAVY = '#0d1b2a'

export const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)

interface Layout {
  origin: string
  /** Texte d'aperçu affiché dans la boîte de réception */
  preheader: string
  title: string
  /** Paragraphes HTML (déjà échappés) */
  paragraphs: string[]
  cta?: { label: string; url: string }
  /** Petit texte sous le bouton */
  note?: string
}

export function emailLayout({ origin, preheader, title, paragraphs, cta, note }: Layout) {
  const year = new Date().getFullYear()
  const p = (html: string) =>
    `<p style="margin:0 0 16px;font-size:15px;line-height:24px;color:#3b4a5a">${html}</p>`

  return `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background:#f2f5f9;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${escapeHtml(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f2f5f9">
  <tr><td align="center" style="padding:32px 16px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">

      <tr><td align="center" style="padding:0 0 24px">
        <img src="${origin}/logo-wordmark.png" width="112" alt="Wekan" style="display:block;border:0;width:112px;height:auto">
      </td></tr>

      <tr><td style="background:#ffffff;border-radius:16px;border-top:4px solid ${BLUE};padding:40px 36px;box-shadow:0 2px 8px rgba(13,27,42,0.06)">
        <h1 style="margin:0 0 20px;font-size:22px;line-height:30px;font-weight:700;color:${NAVY}">${escapeHtml(title)}</h1>
        ${paragraphs.map(p).join('\n        ')}
        ${cta ? `
        <table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0">
          <tr><td style="border-radius:12px;background:${BLUE}">
            <a href="${cta.url}" target="_blank" style="display:inline-block;padding:15px 28px;font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:12px">${escapeHtml(cta.label)}</a>
          </td></tr>
        </table>
        <p style="margin:0 0 8px;font-size:13px;line-height:20px;color:#7a8794">Le bouton ne fonctionne pas ? Copiez ce lien dans votre navigateur :</p>
        <p style="margin:0 0 16px;font-size:13px;line-height:20px;word-break:break-all"><a href="${cta.url}" style="color:${BLUE}">${cta.url}</a></p>` : ''}
        ${note ? `<p style="margin:24px 0 0;padding-top:20px;border-top:1px solid #e6ebf1;font-size:13px;line-height:20px;color:#7a8794">${note}</p>` : ''}
      </td></tr>

      <tr><td align="center" style="padding:24px 16px 0;font-size:12px;line-height:18px;color:#8b97a3">
        Wekan · Services professionnels à domicile au Bénin<br>
        Cet e-mail vous a été envoyé automatiquement, merci de ne pas y répondre.<br>
        © ${year} Wekan
      </td></tr>

    </table>
  </td></tr>
</table>
</body>
</html>`
}
