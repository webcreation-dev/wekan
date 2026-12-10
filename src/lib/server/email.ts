import { ApiError } from './http'

/** Normalise et valide une adresse e-mail (minuscules, sans espaces). */
export function normalizeEmail(value: unknown) {
  const email = typeof value === 'string' ? value.trim().toLowerCase() : ''
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    throw new ApiError(400, 'Adresse e-mail invalide.')
  }
  return email
}
