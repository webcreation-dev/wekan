'use client'

import { useState } from 'react'
import { api, errorMessage } from '@/lib/api-client'
import { C } from './ui'

export interface AgentUser {
  id: string
  firstName: string
  lastName: string
  phone: string
  role: string
}

/** Connexion de l'agent Wekan (compte défini par AGENT_PHONE / AGENT_PASSWORD). */
export default function AdminLogin({ onLogin }: { onLogin: (agent: AgentUser) => void }) {
  const [phone, setPhone] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true); setError('')
    try {
      const { user } = await api<{ user?: AgentUser }>('/auth/login', { method: 'POST', json: { phone, password } })
      if (!user || user.role !== 'agent') {
        // Un compte client ne doit pas rester connecté sur l'espace agent
        await api('/auth/logout', { method: 'POST' }).catch(() => {})
        setError('Ce compte n’a pas accès à l’espace agent.')
        setLoading(false)
        return
      }
      onLogin(user)
    } catch (err) {
      setError(errorMessage(err))
      setLoading(false)
    }
  }

  return (
    <div className={`flex min-h-screen items-center justify-center px-4 ${C.page}`}>
      <form onSubmit={submit} className="w-full max-w-[380px] rounded-xl bg-white px-6 py-8 text-center shadow-[0_30px_60px_rgba(13,27,42,0.12)]">
        <img src="/logo-wordmark.png" alt="Wekan" className="mx-auto h-auto w-[120px]" />
        <p className={`mb-6 mt-2 text-[12px] ${C.muted}`}>Espace agent · suivi des demandes</p>
        <input className={C.field} type="tel" inputMode="numeric" value={phone} onChange={e => setPhone(e.target.value)}
          placeholder="Numéro de téléphone" autoComplete="username" required />
        <input className={`${C.field} mt-2.5`} type="password" value={password} onChange={e => setPassword(e.target.value)}
          placeholder="Mot de passe" autoComplete="current-password" required />
        <button type="submit" disabled={loading} className={`${C.btnPrimary} mt-3.5 w-full py-3`}>
          {loading ? 'Connexion…' : 'Accéder au suivi'}
        </button>
        <p className="mt-2.5 min-h-[18px] text-[13px] text-[#C62828]">{error}</p>
      </form>
    </div>
  )
}
