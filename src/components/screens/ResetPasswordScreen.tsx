'use client'

import { useState } from 'react'
import { useSearchParams } from 'next/navigation'
import { CheckCircle2, Eye, EyeOff, Lock } from 'lucide-react'
import { api, errorMessage } from '@/lib/api-client'

export default function ResetPasswordScreen() {
  const token = useSearchParams().get('token') ?? ''
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(token ? '' : 'Lien incomplet. Ouvrez le lien reçu par e-mail ou demandez-en un nouveau.')
  const [done, setDone] = useState(false)

  const handleSubmit = async () => {
    if (password.length < 6) { setError('Le mot de passe doit faire au moins 6 caractères.'); return }
    if (password !== confirm) { setError('Les mots de passe ne correspondent pas.'); return }
    setLoading(true); setError('')
    try {
      await api('/auth/reset', { method: 'POST', json: { token, password } })
      setDone(true)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col h-full bg-[var(--bg-primary)] animate-fade-in">
      <div className="flex flex-col items-center pt-12 pb-6 px-6">
        <h1 className="text-[22px] font-bold text-[var(--text-primary)]">Nouveau mot de passe</h1>
        <p className="text-[13px] text-[var(--text-secondary)] mt-1 text-center">
          Choisissez un nouveau mot de passe pour votre compte Wekan
        </p>
      </div>

      <div className="flex-1 px-5 space-y-4 overflow-y-auto screen-scroll pb-6">
        {error && (
          <div className="px-4 py-3 rounded-xl bg-red-400/10 border border-red-400/20">
            <p className="text-[13px] text-red-400">{error}</p>
          </div>
        )}

        {done ? (
          <>
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] px-5 py-6 text-center">
              <CheckCircle2 size={36} className="text-emerald-500" />
              <p className="text-[14px] text-[var(--text-primary)]">
                Votre mot de passe a été changé. Connectez-vous avec votre numéro et ce nouveau mot de passe.
              </p>
            </div>
            <a href="/"
              className="flex w-full h-[56px] items-center justify-center rounded-2xl font-bold text-[17px] text-white bg-[#2d7ff9] hover:bg-[#1a6ce8] active:scale-[0.98] transition-all shadow-lg shadow-blue-500/25">
              Aller à la connexion
            </a>
          </>
        ) : token && (
          <>
            {[
              { label: 'Nouveau mot de passe', value: password, set: setPassword, placeholder: 'Minimum 6 caractères' },
              { label: 'Confirmer le mot de passe', value: confirm, set: setConfirm, placeholder: 'Répétez le mot de passe' },
            ].map((f, i) => (
              <div key={f.label}>
                <label className="block text-[13px] font-semibold text-[var(--text-primary)] mb-2">{f.label}</label>
                <div className="flex items-center gap-3 bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl px-4 h-[54px] focus-within:border-[#2d7ff9] transition-colors">
                  <Lock size={16} className="text-[var(--text-muted)]" />
                  <input
                    type={showPwd ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={f.value}
                    onChange={e => { f.set(e.target.value); setError('') }}
                    onKeyDown={e => e.key === 'Enter' && handleSubmit()}
                    placeholder={f.placeholder}
                    className="flex-1 bg-transparent text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                  />
                  {i === 0 && (
                    <button onClick={() => setShowPwd(v => !v)} aria-label="Afficher le mot de passe">
                      {showPwd ? <EyeOff size={16} className="text-[var(--text-muted)]" /> : <Eye size={16} className="text-[var(--text-muted)]" />}
                    </button>
                  )}
                </div>
              </div>
            ))}
            <button onClick={handleSubmit} disabled={loading}
              className="w-full h-[56px] rounded-2xl font-bold text-[17px] text-white bg-[#2d7ff9] hover:bg-[#1a6ce8] active:scale-[0.98] disabled:opacity-60 transition-all shadow-lg shadow-blue-500/25">
              {loading ? 'Enregistrement...' : 'Enregistrer'}
            </button>
          </>
        )}

        {!done && (
          <a href="/" className="block text-center text-[14px] font-semibold text-[#2d7ff9] py-2">Retour à l&apos;accueil</a>
        )}
      </div>
    </div>
  )
}
