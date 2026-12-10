'use client'

// Vue « Utilisateurs » : comptes clients, et réinitialisation du mot de passe
// (le client choisira un nouveau mot de passe à sa prochaine connexion, sans l'ancien).

import { useCallback, useEffect, useState } from 'react'
import { api, errorMessage } from '@/lib/api-client'
import { C, ViewHeader, formatPhone } from './ui'

interface AgentUserRow {
  id: string
  firstName: string
  lastName: string
  phone: string
  email: string | null
  createdAt: string
  requests: number
  resetPending: boolean
}

const PAGE_SIZE = 25
const fullName = (u: AgentUserRow) => `${u.firstName} ${u.lastName}`.trim() || 'Sans nom'

export default function UsersView() {
  const [users, setUsers] = useState<AgentUserRow[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [busyId, setBusyId] = useState<string | null>(null)
  const [toast, setToast] = useState('')

  const load = useCallback(async () => {
    try {
      const { users } = await api<{ users: AgentUserRow[] }>('/agent/users')
      setUsers(users)
      setError('')
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { load() }, [load])

  useEffect(() => {
    if (!toast) return
    const t = setTimeout(() => setToast(''), 5000)
    return () => clearTimeout(t)
  }, [toast])

  const resetPassword = async (u: AgentUserRow) => {
    const ok = window.confirm(
      `Réinitialiser le mot de passe de ${fullName(u)} (+229 ${formatPhone(u.phone)}) ?\n\n` +
      'Il sera déconnecté. À sa prochaine connexion (dans les 48 h), il saisira son numéro et choisira ' +
      'directement un nouveau mot de passe, sans l’ancien.\n\nFaites-le seulement après avoir vérifié par téléphone que c’est bien lui.',
    )
    if (!ok) return
    setBusyId(u.id)
    try {
      await api(`/agent/users/${u.id}/reset-password`, { method: 'POST' })
      setUsers(prev => prev.map(x => (x.id === u.id ? { ...x, resetPending: true } : x)))
      setToast(`Mot de passe de ${fullName(u)} réinitialisé. Il pourra en choisir un nouveau à sa prochaine connexion.`)
    } catch (err) {
      setToast(errorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  const removeUser = async (u: AgentUserRow) => {
    const ok = window.confirm(
      `Supprimer définitivement le compte de ${fullName(u)} (+229 ${formatPhone(u.phone)}) ?\n\n` +
      `Ses ${u.requests} demande${u.requests > 1 ? 's' : ''}, conversations, vocaux et paiements seront effacés. ` +
      'Cette action est irréversible.',
    )
    if (!ok) return
    setBusyId(u.id)
    try {
      await api(`/agent/users/${u.id}`, { method: 'DELETE' })
      setUsers(prev => prev.filter(x => x.id !== u.id))
      setToast(`Compte de ${fullName(u)} supprimé.`)
    } catch (err) {
      setToast(errorMessage(err))
    } finally {
      setBusyId(null)
    }
  }

  const q = search.trim().toLowerCase()
  const qDigits = q.replace(/\s/g, '')
  const filtered = users.filter(u =>
    !q || fullName(u).toLowerCase().includes(q) || (u.email ?? '').includes(q) || (qDigits && u.phone.includes(qDigits)),
  )
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, pages - 1)
  const shown = filtered.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)

  return (
    <div>
      <ViewHeader
        title="Utilisateurs"
        subtitle={loading ? 'Chargement…' : `${users.length} compte${users.length > 1 ? 's' : ''} client${users.length > 1 ? 's' : ''}`}
        actions={<button onClick={load} className={C.btn}>↻ Actualiser</button>}
      />

      <div className="mx-auto max-w-[1200px] px-6 pb-16 pt-6">
        <input className={`${C.field} mb-3 !bg-white`} value={search}
          onChange={e => { setSearch(e.target.value); setPage(0) }}
          placeholder="Rechercher : nom, téléphone, e-mail…" />

        <div className={`${C.card} overflow-x-auto`}>
          <table className="w-full min-w-[820px] border-collapse">
            <thead>
              <tr>
                {['Inscrit le', 'Nom', 'Téléphone', 'E-mail', 'Demandes', 'Mot de passe', ''].map((h, i) => (
                  <th key={i} className={`bg-[#F6F8FB] px-3 py-2.5 text-left text-[12px] font-medium ${C.muted} ${h === 'Demandes' ? 'text-right' : ''}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className={`px-3 py-10 text-center text-[13px] ${C.muted}`}>Chargement…</td></tr>
              ) : error ? (
                <tr><td colSpan={7} className="px-3 py-10 text-center text-[13px] text-[#C62828]">{error}</td></tr>
              ) : shown.length === 0 ? (
                <tr><td colSpan={7} className={`px-3 py-10 text-center text-[13px] ${C.muted}`}>Aucun utilisateur.</td></tr>
              ) : shown.map(u => (
                <tr key={u.id} className="border-t border-[#EEF2F7] text-[13px]">
                  <td className="whitespace-nowrap px-3 py-2.5">{new Date(u.createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 font-medium">{fullName(u)}</td>
                  <td className="whitespace-nowrap px-3 py-2.5 tabular-nums">+229 {formatPhone(u.phone)}</td>
                  <td className={`px-3 py-2.5 ${u.email ? '' : C.muted}`}>{u.email ?? '—'}</td>
                  <td className="px-3 py-2.5 text-right tabular-nums">{u.requests}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    {u.resetPending ? (
                      <span className="inline-flex rounded-full bg-[#FFF4E0] px-2.5 py-0.5 text-[12px] font-medium text-[#B26A00]" title="Le client choisira un nouveau mot de passe à sa prochaine connexion">
                        Nouveau mot de passe attendu
                      </span>
                    ) : (
                      <button onClick={() => resetPassword(u)} disabled={busyId === u.id} className={`${C.btn} px-3 py-1 text-[12px]`}>
                        {busyId === u.id ? 'Réinitialisation…' : 'Réinitialiser'}
                      </button>
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right">
                    <button onClick={() => removeUser(u)} disabled={busyId === u.id}
                      className={`${C.btn} px-3 py-1 text-[12px] text-[#C62828] hover:border-[#C62828]`}>
                      Supprimer
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filtered.length > PAGE_SIZE && (
          <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2.5">
            <span className={`text-[12px] ${C.muted}`}>
              {current * PAGE_SIZE + 1}–{Math.min((current + 1) * PAGE_SIZE, filtered.length)} sur {filtered.length}
            </span>
            <div className="flex gap-2">
              <button className={`${C.btn} px-3 py-1 text-[12px]`} disabled={current === 0} onClick={() => setPage(current - 1)}>← Précédent</button>
              <button className={`${C.btn} px-3 py-1 text-[12px]`} disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>Suivant →</button>
            </div>
          </div>
        )}
      </div>

      {toast && (
        <div className="fixed bottom-5 left-1/2 z-[60] max-w-[calc(100%-32px)] -translate-x-1/2 rounded-full bg-[#0d1b2a] px-[18px] py-2.5 text-[13px] text-white">
          {toast}
        </div>
      )}
    </div>
  )
}
