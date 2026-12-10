'use client'

// Espace agent Wekan : menu latéral + vues épurées (même esprit que le suivi Pause d'Elles).

import { useCallback, useEffect, useState } from 'react'
import { api } from '@/lib/api-client'
import AdminLogin, { AgentUser } from '@/components/admin/AdminLogin'
import RequestsView from '@/components/admin/RequestsView'
import UsersView from '@/components/admin/UsersView'
import PaymentsView from '@/components/admin/PaymentsView'
import { C } from '@/components/admin/ui'

type View = 'requests' | 'payments' | 'users'

const NAV: { id: View; label: string }[] = [
  { id: 'requests', label: 'Demandes' },
  { id: 'payments', label: 'Paiements' },
  { id: 'users', label: 'Utilisateurs' },
]

export default function AdminPage() {
  const [agent, setAgent] = useState<AgentUser | null>(null)
  const [checking, setChecking] = useState(true)
  const [view, setView] = useState<View>('requests')
  const [awaiting, setAwaiting] = useState(0)
  // Demande à ouvrir dans la vue Demandes (clic depuis Paiements)
  const [focusRequestId, setFocusRequestId] = useState<string | null>(null)

  // Session déjà ouverte ?
  useEffect(() => {
    api<{ user: AgentUser | null }>('/auth/me')
      .then(({ user }) => { if (user?.role === 'agent') setAgent(user) })
      .catch(() => {})
      .finally(() => setChecking(false))
  }, [])

  const onAwaitingChange = useCallback((n: number) => setAwaiting(n), [])

  const logout = async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => {})
    setAgent(null)
  }

  if (checking) return <div className={`min-h-screen ${C.page}`} />
  if (!agent) return <AdminLogin onLogin={setAgent} />

  const agentName = `${agent.firstName} ${agent.lastName}`.trim() || 'Agent'

  return (
    <div className={`flex h-screen text-[14px] ${C.page}`}>
      <aside className="flex w-[220px] flex-shrink-0 flex-col border-r border-[#E3E8EF] bg-white">
        <div className="px-5 pb-6 pt-5">
          <img src="/logo-wordmark.png" alt="Wekan" className="h-auto w-[84px]" />
          <p className={`mt-1.5 text-[12px] ${C.muted}`}>Espace agent</p>
        </div>

        <nav className="flex-1 space-y-0.5 px-3">
          {NAV.map(item => {
            const active = view === item.id
            return (
              <button key={item.id} onClick={() => setView(item.id)}
                className={`flex w-full items-center justify-between rounded-lg px-3 py-2 text-left text-[14px] transition-colors ${
                  active ? 'bg-[#2d7ff9]/10 font-medium text-[#2d7ff9]' : 'text-[#0d1b2a] hover:bg-[#F6F8FB]'
                }`}>
                {item.label}
                {item.id === 'requests' && awaiting > 0 && (
                  <span className="rounded-full bg-[#FFF4E0] px-2 text-[12px] font-medium text-[#B26A00]" title="Demandes à appeler">{awaiting}</span>
                )}
              </button>
            )
          })}
        </nav>

        <div className="border-t border-[#E3E8EF] px-5 py-4">
          <p className="truncate text-[13px] font-medium">{agentName}</p>
          <p className={`text-[12px] ${C.muted}`}>+229 {agent.phone.replace(/(\d{2})(?=\d)/g, '$1 ')}</p>
          <button onClick={logout} className={`${C.btn} mt-3 w-full py-1.5 text-[13px]`}>Déconnexion</button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 overflow-y-auto">
        {/* La vue Demandes reste montée pour garder le compteur « à appeler » à jour */}
        <div className={view === 'requests' ? '' : 'hidden'}><RequestsView onAwaitingChange={onAwaitingChange} focusRequestId={focusRequestId} onFocusHandled={() => setFocusRequestId(null)} /></div>
        {view === 'payments' && <PaymentsView onOpenRequest={id => { setFocusRequestId(id); setView('requests') }} />}
        {view === 'users' && <UsersView />}
      </main>
    </div>
  )
}
