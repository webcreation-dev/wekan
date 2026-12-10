'use client'

import { useState } from 'react'
import { CheckCircle2, Eye, EyeOff, Lock, Mail, X } from 'lucide-react'
import { useAuthStore } from '@/store/authStore'
import PhoneInput from '@/components/ui/PhoneInput'
import { api, errorMessage } from '@/lib/api-client'
import Image from 'next/image'

interface LoginScreenProps {
  onLogin: () => void
  onGoRegister: () => void
  /** Fermer la connexion et revenir à la navigation (connexion demandée au moment de faire une demande) */
  onClose?: () => void
}

export default function LoginScreen({ onLogin, onGoRegister, onClose }: LoginScreenProps) {
  const [phoneRaw, setPhoneRaw] = useState('')   // 8 digits after "01"
  const [password, setPassword] = useState('')
  const [showPwd, setShowPwd] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const signIn = useAuthStore(s => s.signIn)
  const setNewPassword = useAuthStore(s => s.setNewPassword)
  // Mot de passe oublié : saisie de l'e-mail puis confirmation d'envoi
  const [mode, setMode] = useState<'login' | 'forgot' | 'sent' | 'newpwd'>('login')
  const [newPwd, setNewPwd] = useState('')
  const [confirmPwd, setConfirmPwd] = useState('')
  const [email, setEmail] = useState('')

  const handleForgot = async () => {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email.trim())) { setError('Adresse e-mail invalide.'); return }
    setLoading(true); setError('')
    try {
      await api('/auth/forgot', { method: 'POST', json: { email: email.trim().toLowerCase() } })
      setMode('sent')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const backToLogin = () => { setMode('login'); setError('') }

  // Nouveau mot de passe (après réinitialisation par un agent), sans l'ancien
  const handleNewPassword = async () => {
    if (newPwd.length < 6) { setError('Le mot de passe doit faire au moins 6 caractères.'); return }
    if (newPwd !== confirmPwd) { setError('Les mots de passe ne correspondent pas.'); return }
    setLoading(true); setError('')
    try {
      await setNewPassword('01' + phoneRaw, newPwd)
      onLogin()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  const handlePhoneChange = (raw: string) => {
    setPhoneRaw(raw)
    setError('')
  }

  const handleSubmit = async () => {
    // Mot de passe vide accepté : un compte réinitialisé par un agent n'en a pas besoin
    if (!phoneRaw) { setError('Veuillez saisir votre numéro.'); return }
    setLoading(true); setError('')
    try {
      const res = await signIn('01' + phoneRaw, password)
      if (res.mustSetPassword) { setMode('newpwd'); setPassword(''); return }
      onLogin()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex flex-col h-full bg-[var(--bg-primary)] animate-fade-in">
      {/* Header */}
      {onClose && (
        <div className="flex justify-end px-4 pt-4">
          <button onClick={onClose} aria-label="Fermer" className="flex h-10 w-10 items-center justify-center rounded-full text-[var(--text-secondary)] active:bg-[var(--bg-surface)]">
            <X size={22} />
          </button>
        </div>
      )}
      <div className={`flex flex-col items-center pb-6 px-6 ${onClose ? 'pt-2' : 'pt-10'}`}>
        <div className="relative w-[280px] h-[96px] overflow-hidden mb-2">
          <Image src="/logo.png" alt="Wekan" fill style={{ objectFit: 'cover' }} />
        </div>
        <h1 className="text-[22px] font-bold text-[var(--text-primary)]">
          {mode === 'login' ? 'Bienvenue' : mode === 'newpwd' ? 'Nouveau mot de passe' : 'Mot de passe oublié'}
        </h1>
        <p className="text-[13px] text-[var(--text-secondary)] mt-1 text-center">
          {mode === 'login'
            ? 'Connectez-vous ou créez un compte pour continuer'
            : mode === 'newpwd'
              ? 'Votre mot de passe a été réinitialisé. Choisissez-en un nouveau pour continuer.'
              : "Recevez par e-mail un lien pour choisir un nouveau mot de passe"}
        </p>
      </div>

      <div className="flex-1 px-5 space-y-4 overflow-y-auto screen-scroll pb-6">
        {error && (
          <div className="px-4 py-3 rounded-xl bg-red-400/10 border border-red-400/20">
            <p className="text-[13px] text-red-400">{error}</p>
          </div>
        )}

        {mode === 'sent' && (
          <>
            <div className="flex flex-col items-center gap-3 rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] px-5 py-6 text-center">
              <CheckCircle2 size={36} className="text-emerald-500" />
              <p className="text-[14px] text-[var(--text-primary)]">
                Si un compte est associé à <span className="font-semibold">{email.trim().toLowerCase()}</span>, un lien de réinitialisation vient d&apos;y être envoyé.
              </p>
              <p className="text-[12px] text-[var(--text-secondary)]">
                Le lien est valable 30 minutes. Pensez à regarder dans les courriers indésirables.
              </p>
            </div>
            <button onClick={backToLogin}
              className="w-full h-[56px] rounded-2xl font-bold text-[17px] text-white bg-[#2d7ff9] hover:bg-[#1a6ce8] active:scale-[0.98] transition-all shadow-lg shadow-blue-500/25">
              Retour à la connexion
            </button>
          </>
        )}

        {mode === 'newpwd' && (
          <>
            {[
              { label: 'Nouveau mot de passe', value: newPwd, set: setNewPwd, placeholder: 'Minimum 6 caractères' },
              { label: 'Confirmer le mot de passe', value: confirmPwd, set: setConfirmPwd, placeholder: 'Répétez le mot de passe' },
            ].map((f, i) => (
              <div key={f.label}>
                <label className="block text-[13px] font-semibold text-[var(--text-primary)] mb-2">{f.label}</label>
                <div className="flex items-center gap-3 bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl px-4 h-[54px] focus-within:border-[#2d7ff9] transition-colors">
                  <Lock size={16} className="text-[var(--text-muted)]" />
                  <input
                    type={showPwd ? 'text' : 'password'} autoComplete="new-password" autoFocus={i === 0}
                    value={f.value}
                    onChange={e => { f.set(e.target.value); setError('') }}
                    onKeyDown={e => e.key === 'Enter' && handleNewPassword()}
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
            <button onClick={handleNewPassword} disabled={loading}
              className="w-full h-[56px] rounded-2xl font-bold text-[17px] text-white bg-[#2d7ff9] hover:bg-[#1a6ce8] active:scale-[0.98] disabled:opacity-60 transition-all shadow-lg shadow-blue-500/25">
              {loading ? 'Enregistrement...' : 'Enregistrer et continuer'}
            </button>
            <button onClick={backToLogin} className="w-full text-[14px] font-semibold text-[#2d7ff9] py-2">
              Retour à la connexion
            </button>
          </>
        )}

        {mode === 'forgot' && (
          <>
            <div>
              <label className="block text-[13px] font-semibold text-[var(--text-primary)] mb-2">
                E-mail du compte
              </label>
              <div className="flex items-center gap-3 bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl px-4 h-[54px] focus-within:border-[#2d7ff9] transition-colors">
                <Mail size={16} className="text-[var(--text-muted)]" />
                <input
                  type="email" inputMode="email" autoComplete="email" autoCapitalize="none" autoFocus
                  value={email}
                  onChange={e => { setEmail(e.target.value); setError('') }}
                  onKeyDown={e => e.key === 'Enter' && handleForgot()}
                  placeholder="vous@exemple.com"
                  className="flex-1 bg-transparent text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
                />
              </div>
            </div>
            <button onClick={handleForgot} disabled={loading}
              className="w-full h-[56px] rounded-2xl font-bold text-[17px] text-white bg-[#2d7ff9] hover:bg-[#1a6ce8] active:scale-[0.98] disabled:opacity-60 transition-all shadow-lg shadow-blue-500/25">
              {loading ? 'Envoi...' : 'Envoyer le lien'}
            </button>
            <button onClick={backToLogin} className="w-full text-[14px] font-semibold text-[#2d7ff9] py-2">
              Retour à la connexion
            </button>
          </>
        )}

        {mode === 'login' && (<>
        <div>
          <label className="block text-[13px] font-semibold text-[var(--text-primary)] mb-2">
            Numéro de téléphone
          </label>
          <PhoneInput
            value={phoneRaw}
            onChange={handlePhoneChange}
            placeholder=""
            showCountryPrefix
          />
        </div>

        <div>
          <label className="block text-[13px] font-semibold text-[var(--text-primary)] mb-2">
            Mot de passe
          </label>
          <div className="flex items-center gap-3 bg-[var(--bg-card)] border border-[var(--border)] rounded-2xl px-4 h-[54px] focus-within:border-[#2d7ff9] transition-colors">
            <Lock size={16} className="text-[var(--text-muted)]" />
            <input
              type={showPwd ? 'text' : 'password'}
              value={password}
              onChange={e => setPassword(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleSubmit()}
              placeholder="Votre mot de passe"
              className="flex-1 bg-transparent text-[15px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
            />
            <button onClick={() => setShowPwd(v => !v)}>
              {showPwd ? <EyeOff size={16} className="text-[var(--text-muted)]" /> : <Eye size={16} className="text-[var(--text-muted)]" />}
            </button>
          </div>
          <button onClick={() => { setMode('forgot'); setError('') }} className="block ml-auto text-[12px] text-[#2d7ff9] font-medium mt-2">Mot de passe oublié ?</button>
        </div>

        <button
          onClick={handleSubmit}
          disabled={loading}
          className="w-full h-[56px] rounded-2xl font-bold text-[17px] text-white bg-[#2d7ff9] hover:bg-[#1a6ce8] active:scale-[0.98] disabled:opacity-60 transition-all shadow-lg shadow-blue-500/25"
        >
          {loading ? 'Connexion...' : 'Se connecter'}
        </button>

        <div className="flex items-center gap-3">
          <div className="flex-1 h-px bg-[var(--border)]" />
          <span className="text-[12px] text-[var(--text-muted)]">ou</span>
          <div className="flex-1 h-px bg-[var(--border)]" />
        </div>

        <button
          onClick={onGoRegister}
          className="w-full h-[52px] rounded-2xl font-bold text-[15px] text-[#2d7ff9] border-2 border-[#2d7ff9] hover:bg-[#2d7ff9]/5 active:scale-[0.98] transition-all"
        >
          Créer un compte
        </button>
        </>)}
      </div>
    </div>
  )
}
