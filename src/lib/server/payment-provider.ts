import 'server-only'
import { randomBytes } from 'crypto'
import { ApiError } from './http'

// ─── Prestataire Mobile Money ────────────────────────────────────────────────
// PAYMENT_PROVIDER=simulation (défaut) : aucun argent ne bouge, le paiement est
//   validé automatiquement après quelques secondes.
// PAYMENT_PROVIDER=locapay : vrai paiement Mobile Money via l'API LocaPay
//   (api.locapay.app, route /partner-payments), qui passe par KKiaPay. Le client
//   reçoit une demande de validation sur son téléphone (MTN, Moov, Celtiis).
//   Variables : LOCAPAY_API_URL, LOCAPAY_PARTNER_KEY.

export type Operator = 'MTN' | 'MOOV' | 'CELTIIS'
export const OPERATORS: Operator[] = ['MTN', 'MOOV', 'CELTIIS']
export type ProviderStatus = 'pending' | 'succeeded' | 'failed'
export interface ProviderCheck {
  status: ProviderStatus
  /** Motif d'échec lisible par le client (ex. « Votre solde Mobile Money est insuffisant. ») */
  reason?: string
}

const SIMULATION_DELAY_MS = 6000
const provider = process.env.PAYMENT_PROVIDER ?? 'simulation'

export const isSimulation = provider === 'simulation'

interface InitiateInput {
  amount: number
  operator: Operator
  msisdn: string
  /** Notre référence interne (id du paiement Wekan), unique chez LocaPay */
  reference: string
  firstName: string
  lastName: string
  reason: string
  /** URL appelée par LocaPay quand le paiement aboutit ou échoue */
  callbackUrl: string
}

/** Lance la demande de paiement (le client valide sur son téléphone). Renvoie la référence prestataire. */
export async function initiate(input: InitiateInput): Promise<string> {
  if (isSimulation) return `SIM-${randomBytes(6).toString('hex')}`
  if (provider === 'locapay') return locapayCreate(input)
  throw new ApiError(501, 'Le paiement Mobile Money n’est pas configuré.')
}

/** Interroge le prestataire sur l'état d'un paiement (et vérifie le montant). */
export async function check(payment: { providerRef: string | null; amount: number; createdAt: Date }): Promise<ProviderCheck> {
  if (isSimulation) return { status: Date.now() - payment.createdAt.getTime() >= SIMULATION_DELAY_MS ? 'succeeded' : 'pending' }
  if (provider === 'locapay') return locapayStatus(payment)
  throw new ApiError(501, 'Le paiement Mobile Money n’est pas configuré.')
}

// ─── LocaPay (paiements partenaires) ─────────────────────────────────────────

async function locapay<T>(path: string, init: { method: 'GET' | 'POST'; body?: unknown }): Promise<T> {
  const apiUrl = (process.env.LOCAPAY_API_URL || 'https://api.locapay.app').replace(/\/$/, '')
  const key = process.env.LOCAPAY_PARTNER_KEY
  if (!key) throw new ApiError(500, 'LOCAPAY_PARTNER_KEY manquant.')
  const res = await fetch(`${apiUrl}${path}`, {
    method: init.method,
    headers: { 'X-Partner-Key': key, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
    cache: 'no-store',
  })
  const body = await res.json().catch(() => ({}))
  if (!res.ok) {
    console.error(`LocaPay ${path} (${res.status}) :`, body)
    throw new ApiError(502, 'Le service de paiement est indisponible. Réessayez dans un instant.')
  }
  // LocaPay enveloppe parfois ses réponses : { success: true, data: ... }
  return (body?.success === true && 'data' in body ? body.data : body) as T
}

/** Numéro au format attendu : 229 + 10 chiffres (nouveau plan béninois en 01…). */
function beninPhone(msisdn: string) {
  let n = msisdn.replace(/\D/g, '')
  if (n.startsWith('229') && n.length > 10) n = n.slice(3)
  if (n.length === 8) n = '01' + n
  return '229' + n
}

async function locapayCreate(input: InitiateInput) {
  const data = await locapay<{ reference?: string; status?: string }>('/partner-payments', {
    method: 'POST',
    body: {
      reference: input.reference,
      amount: input.amount,
      phone: beninPhone(input.msisdn),
      reason: input.reason.slice(0, 200),
      firstname: input.firstName.slice(0, 60) || undefined,
      lastname: input.lastName.slice(0, 60) || undefined,
      callbackUrl: input.callbackUrl,
    },
  })
  if (data.status === 'FAILED') throw new ApiError(502, 'La demande de paiement a été refusée. Réessayez.')
  return input.reference
}

async function locapayStatus(payment: { providerRef: string | null; amount: number }): Promise<ProviderCheck> {
  if (!payment.providerRef) return { status: 'failed' }
  let data: { status?: string; amount?: number; failureReason?: string | null }
  try {
    data = await locapay(`/partner-payments/${encodeURIComponent(payment.providerRef)}`, { method: 'GET' })
  } catch {
    return { status: 'pending' } // LocaPay injoignable : on réessaiera au prochain contrôle
  }
  if (data.status === 'SUCCESSFUL') {
    if (Number(data.amount) !== payment.amount) {
      console.error(`LocaPay : montant incohérent pour ${payment.providerRef}`, data)
      return { status: 'failed' }
    }
    return { status: 'succeeded' }
  }
  if (data.status === 'FAILED') return { status: 'failed', reason: data.failureReason || undefined }
  return { status: 'pending' }
}
