'use client'

// Vue « Demandes » de l'espace agent : chiffres clés + toutes les demandes.
// Une demande s'ouvre dans un panneau à droite.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { RequestStatus } from '@/types'
import { api, errorMessage } from '@/lib/api-client'
import RequestPanel, { AgentRequest, clientName } from './RequestPanel'
import { C, STATUS, StatusPill, ViewHeader, fcfa, formatPhone } from './ui'

const PAGE_SIZE = 25

export default function RequestsView({ onAwaitingChange, focusRequestId, onFocusHandled }: {
  onAwaitingChange?: (n: number) => void
  /** Ouvrir directement cette demande (ex. depuis la vue Paiements) */
  focusRequestId?: string | null
  onFocusHandled?: () => void
}) {
  const [requests, setRequests] = useState<AgentRequest[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<RequestStatus | ''>('')
  const [page, setPage] = useState(0)
  const [selectedId, setSelectedId] = useState<string | null>(null)

  const load = useCallback(async () => {
    try {
      const { requests } = await api<{ requests: AgentRequest[] }>('/agent/requests')
      setRequests(requests)
      setError('')
      setUpdatedAt(new Date())
      onAwaitingChange?.(requests.filter(r => r.status === 'awaiting_call').length)
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [onAwaitingChange])

  // Chargement + actualisation régulière (nouvelles demandes, nouveaux messages)
  useEffect(() => {
    load()
    const iv = setInterval(load, 15000)
    return () => clearInterval(iv)
  }, [load])

  useEffect(() => {
    if (!focusRequestId) return
    setSelectedId(focusRequestId)
    onFocusHandled?.()
  }, [focusRequestId, onFocusHandled])

  const selected = requests.find(r => r.id === selectedId) ?? null

  // Ouvrir une demande = messages du client lus
  useEffect(() => {
    if (!selected || selected.unread === 0) return
    api(`/agent/requests/${selected.id}/read`, { method: 'POST' })
      .then(() => setRequests(prev => prev.map(r => (r.id === selected.id ? { ...r, unread: 0 } : r))))
      .catch(() => {})
  }, [selected])

  const stats = useMemo(() => {
    const count = (s: RequestStatus) => requests.filter(r => r.status === s).length
    const priced = requests.filter(r => r.status !== 'cancelled' && r.price != null)
    return {
      awaiting: count('awaiting_call'),
      scheduled: count('scheduled'),
      completed: count('completed'),
      unread: requests.reduce((n, r) => n + (r.unread > 0 ? 1 : 0), 0),
      paid: requests.reduce((n, r) => n + (r.paidAmount ?? 0), 0),
      billed: priced.reduce((n, r) => n + (r.price ?? 0), 0),
    }
  }, [requests])

  const q = search.trim().toLowerCase()
  const qDigits = q.replace(/\s/g, '')
  const filtered = requests.filter(r =>
    (!status || r.status === status) &&
    (!q || r.ref.toLowerCase().includes(q) || clientName(r).toLowerCase().includes(q) ||
      (qDigits && r.client.phone.includes(qDigits)) || r.serviceName.toLowerCase().includes(q) ||
      (r.location?.label ?? '').toLowerCase().includes(q)),
  )
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, pages - 1)
  const shown = filtered.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)

  const kpis = [
    { label: 'À appeler', value: stats.awaiting, sub: 'demandes en attente d’un appel' },
    { label: 'Planifiées', value: stats.scheduled, sub: 'interventions à venir' },
    { label: 'Terminées', value: stats.completed, sub: `${requests.length} demandes au total` },
    { label: 'Encaissé', value: fcfa(stats.paid), sub: `sur ${fcfa(stats.billed)} demandés aux clients` },
  ]

  return (
    <div>
      <ViewHeader
        title="Suivi des demandes"
        subtitle={updatedAt ? `Mis à jour à ${updatedAt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : 'Chargement…'}
        actions={<button onClick={load} className={C.btn}>↻ Actualiser</button>}
      />

      <div className="mx-auto max-w-[1200px] px-6 pb-16 pt-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {kpis.map(k => (
            <div key={k.label} className={`${C.card} p-[18px]`}>
              <p className={`text-[12px] ${C.muted}`}>{k.label}</p>
              <p className="mt-1.5 text-[28px] font-semibold leading-tight tabular-nums">{k.value}</p>
              <p className={`mt-1.5 text-[12px] ${C.muted}`}>{k.sub}</p>
            </div>
          ))}
        </div>

        <div className="mb-3 mt-8 flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-[22px] font-semibold">Toutes les demandes</h2>
          {stats.unread > 0 && (
            <span className="text-[13px] text-[#2d7ff9]">
              {stats.unread} demande{stats.unread > 1 ? 's' : ''} avec de nouveaux messages
            </span>
          )}
        </div>

        <div className="mb-3 flex flex-wrap gap-2.5">
          <input className={`${C.field} !w-auto min-w-[200px] flex-1 !bg-white`} value={search}
            onChange={e => { setSearch(e.target.value); setPage(0) }}
            placeholder="Rechercher : référence, client, téléphone, service, lieu…" />
          <select className={`${C.field} !w-auto !bg-white`} value={status}
            onChange={e => { setStatus(e.target.value as RequestStatus | ''); setPage(0) }}>
            <option value="">Tous les statuts</option>
            {(Object.keys(STATUS) as RequestStatus[]).map(s => <option key={s} value={s}>{STATUS[s].label}</option>)}
          </select>
        </div>

        <div className={`${C.card} overflow-x-auto`}>
          <table className="w-full min-w-[900px] border-collapse">
            <thead>
              <tr>
                {['Date', 'Client', 'Service', 'Lieu', 'Rendez-vous', 'Paiement', 'Statut', ''].map((h, i) => (
                  <th key={i} className={`bg-[#F6F8FB] px-3 py-2.5 text-left text-[12px] font-medium ${C.muted} ${h === 'Paiement' ? 'text-right' : ''}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className={`px-3 py-10 text-center text-[13px] ${C.muted}`}>Chargement…</td></tr>
              ) : error ? (
                <tr><td colSpan={8} className="px-3 py-10 text-center text-[13px] text-[#C62828]">{error}</td></tr>
              ) : shown.length === 0 ? (
                <tr><td colSpan={8} className={`px-3 py-10 text-center text-[13px] ${C.muted}`}>Aucune demande.</td></tr>
              ) : shown.map(r => (
                <tr key={r.id} onClick={() => setSelectedId(r.id)}
                  className="cursor-pointer border-t border-[#EEF2F7] align-top text-[13px] transition-colors hover:bg-[#F6F8FB]">
                  <td className="whitespace-nowrap px-3 py-2.5">
                    {r.createdAt}
                    <div className="font-mono text-[12px] text-[#93A1B0]">{r.ref}</div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    <div className="font-medium">{clientName(r)}</div>
                    <div className={`tabular-nums ${C.muted}`}>{formatPhone(r.client.phone)}</div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">{r.serviceName}</td>
                  <td className={`max-w-[220px] px-3 py-2.5 ${C.muted}`}>{r.location?.label ?? (r.locationDescribed ? 'Décrit (voir conversation)' : '—')}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    {r.date ? <>{r.date}<div className={C.muted}>{r.time}</div></> : <span className={C.muted}>À fixer</span>}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right tabular-nums">
                    {r.advance == null ? <span className={C.muted}>Avance à fixer</span>
                      : r.paymentStage === 'advance' ? <>Avance {fcfa(r.amountDue ?? 0)}<div className="text-[12px] text-[#B26A00]">à payer</div></>
                      : r.paymentStage === 'balance' ? <>Reste {fcfa(r.amountDue ?? 0)}<div className="text-[12px] text-[#B26A00]">à payer</div></>
                      : r.balance == null ? <>Avance {fcfa(r.advance)}<div className="text-[12px] text-[#2E7D32]">payée · reste à évaluer</div></>
                      : <>{fcfa(r.price ?? 0)}<div className="text-[12px] text-[#2E7D32]">entièrement payé</div></>}
                  </td>
                  <td className="px-3 py-2.5"><StatusPill status={r.status} /></td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right">
                    {r.unread > 0 && (
                      <span className="rounded-full bg-[#2d7ff9] px-2 py-0.5 text-[12px] font-medium text-white">
                        {r.unread} nouveau{r.unread > 1 ? 'x' : ''}
                      </span>
                    )}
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

      {selected && <RequestPanel request={selected} onClose={() => setSelectedId(null)} onChanged={load} />}
    </div>
  )
}
