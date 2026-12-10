'use client'

// Vue « Paiements » : toutes les tentatives de paiement Mobile Money
// (réussies, échouées avec leur motif, en attente), chiffres clés et export CSV.

import { useCallback, useEffect, useMemo, useState } from 'react'
import { api, errorMessage } from '@/lib/api-client'
import { C, ViewHeader, fcfa, formatPhone } from './ui'

type PayStatus = 'pending' | 'succeeded' | 'failed'

interface AgentPayment {
  id: string
  createdAt: string
  amount: number
  kind: 'advance' | 'balance'
  operator: string
  msisdn: string
  status: PayStatus
  failureReason: string | null
  providerRef: string | null
  request: { id: string; ref: string; serviceName: string; price: number | null }
  client: { name: string; phone: string }
}

const PAY_STATUS: Record<PayStatus, { label: string; cls: string }> = {
  succeeded: { label: 'Réussi', cls: 'bg-[#E8F5E9] text-[#2E7D32]' },
  failed: { label: 'Échoué', cls: 'bg-[#FDECEA] text-[#C62828]' },
  pending: { label: 'En attente', cls: 'bg-[#FFF4E0] text-[#B26A00]' },
}
const OPERATORS: Record<string, string> = { MTN: 'MTN MoMo', MOOV: 'Moov Money', CELTIIS: 'Celtiis Cash' }
const KIND: Record<string, string> = { advance: 'Avance', balance: 'Reste' }
const PAGE_SIZE = 25

const dateTime = (iso: string) =>
  new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

function exportCsv(rows: AgentPayment[]) {
  const head = ['Date', 'Client', 'Téléphone client', 'Demande', 'Service', 'Type', 'Montant (FCFA)', 'Opérateur', 'Numéro débité', 'Statut', 'Motif d’échec', 'Référence']
  const cell = (v: string | number) => `"${String(v).replace(/"/g, '""')}"`
  const lines = rows.map(p => [
    new Date(p.createdAt).toLocaleString('fr-FR'), p.client.name, p.client.phone, p.request.ref, p.request.serviceName,
    KIND[p.kind] ?? p.kind, p.amount, OPERATORS[p.operator] ?? p.operator, p.msisdn, PAY_STATUS[p.status].label, p.failureReason ?? '', p.id,
  ].map(cell).join(';'))
  // BOM + « ; » : s'ouvre correctement dans Excel en français
  const blob = new Blob(['﻿' + [head.map(cell).join(';'), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = `wekan-paiements-${new Date().toISOString().slice(0, 10)}.csv`
  a.click()
  URL.revokeObjectURL(a.href)
}

export default function PaymentsView({ onOpenRequest }: { onOpenRequest: (requestId: string) => void }) {
  const [payments, setPayments] = useState<AgentPayment[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState<PayStatus | ''>('')
  const [operator, setOperator] = useState('')
  const [page, setPage] = useState(0)

  const load = useCallback(async () => {
    try {
      const { payments } = await api<{ payments: AgentPayment[] }>('/agent/payments')
      setPayments(payments)
      setError('')
      setUpdatedAt(new Date())
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    load()
    const iv = setInterval(load, 30000)
    return () => clearInterval(iv)
  }, [load])

  const stats = useMemo(() => {
    const ok = payments.filter(p => p.status === 'succeeded')
    const ko = payments.filter(p => p.status === 'failed')
    const finished = ok.length + ko.length
    return {
      collected: ok.reduce((n, p) => n + p.amount, 0),
      ok: ok.length,
      ko: ko.length,
      pending: payments.length - finished,
      rate: finished ? Math.round((ok.length / finished) * 100) : null,
      topReason: (() => {
        const counts = new Map<string, number>()
        ko.forEach(p => { const r = p.failureReason || 'Motif inconnu'; counts.set(r, (counts.get(r) ?? 0) + 1) })
        return Array.from(counts.entries()).sort((a, b) => b[1] - a[1])[0]
      })(),
    }
  }, [payments])

  const q = search.trim().toLowerCase()
  const qDigits = q.replace(/\s/g, '')
  const filtered = payments.filter(p =>
    (!status || p.status === status) &&
    (!operator || p.operator === operator) &&
    (!q || p.client.name.toLowerCase().includes(q) || p.request.ref.toLowerCase().includes(q) ||
      p.request.serviceName.toLowerCase().includes(q) || (qDigits && (p.msisdn.includes(qDigits) || p.client.phone.includes(qDigits)))),
  )
  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const current = Math.min(page, pages - 1)
  const shown = filtered.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)

  const kpis = [
    { label: 'Encaissé', value: fcfa(stats.collected), sub: `${stats.ok} paiement${stats.ok > 1 ? 's' : ''} réussi${stats.ok > 1 ? 's' : ''}` },
    { label: 'Taux de réussite', value: stats.rate == null ? '—' : `${stats.rate} %`, sub: 'sur les paiements terminés' },
    { label: 'Échoués', value: stats.ko, sub: stats.topReason ? `Le plus fréquent : ${stats.topReason[0]}` : 'aucun échec' },
    { label: 'En attente', value: stats.pending, sub: 'client pas encore validé' },
  ]

  return (
    <div>
      <ViewHeader
        title="Paiements"
        subtitle={updatedAt ? `Mis à jour à ${updatedAt.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}` : 'Chargement…'}
        actions={<>
          <button onClick={() => exportCsv(filtered)} disabled={!filtered.length} className={C.btn}>⬇ Export CSV</button>
          <button onClick={load} className={C.btn}>↻ Actualiser</button>
        </>}
      />

      <div className="mx-auto max-w-[1200px] px-6 pb-16 pt-6">
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {kpis.map(k => (
            <div key={k.label} className={`${C.card} min-w-0 p-[18px]`}>
              <p className={`text-[12px] ${C.muted}`}>{k.label}</p>
              <p className="mt-1.5 text-[28px] font-semibold leading-tight tabular-nums">{k.value}</p>
              <p className={`mt-1.5 text-[12px] ${C.muted}`}>{k.sub}</p>
            </div>
          ))}
        </div>

        <h2 className="mb-3 mt-8 text-[22px] font-semibold">Toutes les tentatives de paiement</h2>

        <div className="mb-3 flex flex-wrap gap-2.5">
          <input className={`${C.field} !w-auto min-w-[200px] flex-1 !bg-white`} value={search}
            onChange={e => { setSearch(e.target.value); setPage(0) }}
            placeholder="Rechercher : client, numéro, demande, service…" />
          <select className={`${C.field} !w-auto !bg-white`} value={status}
            onChange={e => { setStatus(e.target.value as PayStatus | ''); setPage(0) }}>
            <option value="">Tous les statuts</option>
            {(Object.keys(PAY_STATUS) as PayStatus[]).map(s => <option key={s} value={s}>{PAY_STATUS[s].label}</option>)}
          </select>
          <select className={`${C.field} !w-auto !bg-white`} value={operator}
            onChange={e => { setOperator(e.target.value); setPage(0) }}>
            <option value="">Tous les opérateurs</option>
            {Object.entries(OPERATORS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>

        <div className={`${C.card} overflow-x-auto`}>
          <table className="w-full min-w-[960px] border-collapse">
            <thead>
              <tr>
                {['Date', 'Client', 'Demande', 'Montant', 'Opérateur', 'Statut', 'Motif'].map(h => (
                  <th key={h} className={`bg-[#F6F8FB] px-3 py-2.5 text-left text-[12px] font-medium ${C.muted} ${h === 'Montant' ? 'text-right' : ''}`}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className={`px-3 py-10 text-center text-[13px] ${C.muted}`}>Chargement…</td></tr>
              ) : error ? (
                <tr><td colSpan={7} className="px-3 py-10 text-center text-[13px] text-[#C62828]">{error}</td></tr>
              ) : shown.length === 0 ? (
                <tr><td colSpan={7} className={`px-3 py-10 text-center text-[13px] ${C.muted}`}>Aucun paiement.</td></tr>
              ) : shown.map(p => (
                <tr key={p.id} className="border-t border-[#EEF2F7] align-top text-[13px]">
                  <td className="whitespace-nowrap px-3 py-2.5">{dateTime(p.createdAt)}</td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    <div className="font-medium">{p.client.name || 'Client'}</div>
                    {p.client.phone && <div className={`tabular-nums ${C.muted}`}>{formatPhone(p.client.phone)}</div>}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    <button onClick={() => onOpenRequest(p.request.id)} className="font-mono text-[12px] text-[#2d7ff9] hover:underline">{p.request.ref}</button>
                    <div className={C.muted}>{p.request.serviceName}</div>
                  </td>
                  <td className="whitespace-nowrap px-3 py-2.5 text-right font-medium tabular-nums">{fcfa(p.amount)}<div className={`text-[12px] font-normal ${C.muted}`}>{KIND[p.kind] ?? p.kind}</div></td>
                  <td className="whitespace-nowrap px-3 py-2.5">
                    {OPERATORS[p.operator] ?? p.operator}
                    <div className={`tabular-nums ${C.muted}`}>{formatPhone(p.msisdn)}</div>
                  </td>
                  <td className="px-3 py-2.5">
                    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-medium ${PAY_STATUS[p.status].cls}`}>{PAY_STATUS[p.status].label}</span>
                  </td>
                  <td className={`max-w-[260px] px-3 py-2.5 ${C.muted}`}>{p.status === 'failed' ? (p.failureReason ?? 'Motif inconnu') : '—'}</td>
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
    </div>
  )
}
