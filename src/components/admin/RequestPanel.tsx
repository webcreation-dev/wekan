'use client'

/**
 * Fiche d'une demande (panneau à droite) : appeler le client, fixer la date,
 * l'heure, l'avance et l'artisan ; après l'évaluation sur place, fixer le montant
 * restant ; suivre les paiements, répondre, changer le statut.
 */

import { useState } from 'react'
import { RequestStatus, ServiceRequest } from '@/types'
import { api, errorMessage } from '@/lib/api-client'
import { C, StatusPill, fcfa, formatPhone } from './ui'

export interface AgentRequest extends ServiceRequest {
  client: { firstName: string; lastName: string; phone: string }
}

export const clientName = (r: AgentRequest) => `${r.client.firstName} ${r.client.lastName}`.trim() || 'Client'

/** « 2026-11-26 » → « Jeudi 26 nov. » (format affiché côté client). */
function dateLabel(iso: string) {
  const [y, m, d] = iso.split('-').map(Number)
  const label = new Date(y, m - 1, d).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'short' })
  return label.charAt(0).toUpperCase() + label.slice(1)
}

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="border-t border-[#EEF2F7] px-6 py-5">
    <h4 className="mb-3 text-[13px] font-semibold">{title}</h4>
    {children}
  </section>
)

const Row = ({ label, children }: { label: string; children: React.ReactNode }) => (
  <div className="flex justify-between gap-3 py-1.5 text-[13px]">
    <span className={C.muted}>{label}</span>
    <span className="text-right font-medium tabular-nums">{children}</span>
  </div>
)

function ScheduleForm({ request, onSaved }: { request: AgentRequest; onSaved: () => Promise<void> }) {
  const [date, setDate] = useState('') // vide = garder la date actuelle
  const [time, setTime] = useState(request.time ?? '')
  const [price, setPrice] = useState(request.advance != null ? String(request.advance) : '')
  const [provider, setProvider] = useState(request.providerName ?? '')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const canSave = Boolean(date || request.date) && /^\d{2}:\d{2}$/.test(time) && Number(price) >= 100
  const touch = () => setMsg(null)

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true); setMsg(null)
    try {
      await api(`/agent/requests/${request.id}`, {
        method: 'PATCH',
        json: {
          ...(date ? { date: dateLabel(date) } : {}),
          time,
          advance: Number(price),
          providerName: provider.trim(),
          ...(request.status === 'awaiting_call' ? { status: 'scheduled' } : {}),
        },
      })
      await onSaved()
      setDate('')
      setMsg({ ok: true, text: 'Enregistré. Le client a été prévenu dans la conversation.' })
    } catch (err) {
      setMsg({ ok: false, text: errorMessage(err) })
    } finally {
      setSaving(false)
    }
  }

  const label = `mb-1 block text-[12px] ${C.muted}`
  return (
    <form onSubmit={save} className="space-y-3">
      <div className="grid grid-cols-2 gap-2.5">
        <label>
          <span className={label}>Date{request.date && !date ? ` · actuelle : ${request.date}` : ''}</span>
          <input type="date" value={date} onChange={e => { setDate(e.target.value); touch() }} className={C.field} />
        </label>
        <label>
          <span className={label}>Heure</span>
          <input type="time" value={time} onChange={e => { setTime(e.target.value); touch() }} className={C.field} />
        </label>
      </div>
      <label className="block">
        <span className={label}>Avance à payer par le client (FCFA)</span>
        <input type="text" inputMode="numeric" value={price ? Number(price).toLocaleString('fr-FR') : ''}
          onChange={e => { setPrice(e.target.value.replace(/\D/g, '').slice(0, 9)); touch() }}
          placeholder="Ex : 10 000" className={C.field} />
      </label>
      <label className="block">
        <span className={label}>Artisan qui intervient (facultatif)</span>
        <input type="text" value={provider} onChange={e => { setProvider(e.target.value); touch() }}
          placeholder="Ex : Marc Ahossi" maxLength={80} className={C.field} />
      </label>
      <button type="submit" disabled={!canSave || saving} className={`${C.btnPrimary} w-full py-2.5`}>
        {saving ? 'Enregistrement…' : request.status === 'awaiting_call' ? 'Planifier l’intervention' : 'Enregistrer les modifications'}
      </button>
      {msg && <p className={`text-[13px] ${msg.ok ? 'text-[#2E7D32]' : 'text-[#C62828]'}`}>{msg.text}</p>}
    </form>
  )
}

/** Après l'évaluation sur place : montant restant à payer par le client (0 = rien de plus). */
function BalanceForm({ request, onSaved }: { request: AgentRequest; onSaved: () => Promise<void> }) {
  const [value, setValue] = useState(request.balance != null ? String(request.balance) : '')
  const [saving, setSaving] = useState(false)
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null)

  const save = async (e: React.FormEvent) => {
    e.preventDefault()
    if (value === '') return
    if (!window.confirm(Number(value) > 0
      ? `Demander ${fcfa(Number(value))} au client comme montant restant ?`
      : 'Confirmer qu’il n’y a rien de plus à payer ?')) return
    setSaving(true); setMsg(null)
    try {
      await api(`/agent/requests/${request.id}`, { method: 'PATCH', json: { balance: Number(value) } })
      await onSaved()
      setMsg({ ok: true, text: 'Enregistré. Le client a été prévenu dans la conversation.' })
    } catch (err) {
      setMsg({ ok: false, text: errorMessage(err) })
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={save} className="mt-4 space-y-2.5 border-t border-[#EEF2F7] pt-4">
      <label className="block">
        <span className={`mb-1 block text-[12px] ${C.muted}`}>Montant restant après l’évaluation sur place (FCFA)</span>
        <input type="text" inputMode="numeric" value={value ? Number(value).toLocaleString('fr-FR') : value}
          onChange={e => { setValue(e.target.value.replace(/\D/g, '').slice(0, 9)); setMsg(null) }}
          placeholder="Ex : 15 000 (0 si rien de plus)" className={C.field} />
      </label>
      <button type="submit" disabled={value === '' || saving || Number(value) === request.balance} className={`${C.btnPrimary} w-full py-2.5`}>
        {saving ? 'Envoi…' : request.balance != null ? 'Modifier le montant restant' : 'Envoyer le montant restant au client'}
      </button>
      {msg && <p className={`text-[13px] ${msg.ok ? 'text-[#2E7D32]' : 'text-[#C62828]'}`}>{msg.text}</p>}
    </form>
  )
}

function Conversation({ request, onSent }: { request: AgentRequest; onSent: () => Promise<void> }) {
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [error, setError] = useState('')

  const send = async () => {
    if (!text.trim()) return
    setSending(true); setError('')
    try {
      await api(`/agent/requests/${request.id}/messages`, { method: 'POST', json: { text: text.trim() } })
      setText('')
      await onSent()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setSending(false)
    }
  }

  return (
    <div>
      <div className="space-y-2">
        {request.messages.map(m => {
          const mine = m.sender === 'agent'
          return (
            <div key={m.id} className={`flex ${mine ? 'justify-end' : 'justify-start'}`}>
              <div className={`max-w-[85%] rounded-xl px-3 py-2 ${mine ? 'bg-[#2d7ff9] text-white' : 'bg-[#F0F3F7]'}`}>
                {m.voiceNote
                  ? <audio controls preload="none" src={m.voiceNote.url} className="h-9 w-[220px]" />
                  : <p className="whitespace-pre-wrap text-[13px] leading-snug">{m.text}</p>}
                <p className={`mt-0.5 text-right text-[11px] ${mine ? 'text-white/70' : 'text-[#93A1B0]'}`}>
                  {mine ? 'Wekan' : 'Client'} · {m.time}
                </p>
              </div>
            </div>
          )
        })}
      </div>
      <div className="mt-3 flex items-end gap-2">
        <textarea value={text} onChange={e => setText(e.target.value)} rows={2} maxLength={2000}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send() } }}
          placeholder="Répondre au client…" className={`${C.field} resize-none`} />
        <button onClick={send} disabled={!text.trim() || sending} className={C.btnPrimary}>
          {sending ? '…' : 'Envoyer'}
        </button>
      </div>
      {error && <p className="mt-1 text-[13px] text-[#C62828]">{error}</p>}
    </div>
  )
}

export default function RequestPanel({ request, onClose, onChanged }: {
  request: AgentRequest
  onClose: () => void
  onChanged: () => Promise<void>
}) {
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const paid = request.paidAmount ?? 0
  const open = request.status === 'awaiting_call' || request.status === 'scheduled'

  const setStatus = async (status: RequestStatus, confirmText?: string) => {
    if (confirmText && !window.confirm(confirmText)) return
    setBusy(true); setError('')
    try {
      await api(`/agent/requests/${request.id}`, { method: 'PATCH', json: { status } })
      await onChanged()
    } catch (err) {
      setError(errorMessage(err))
    } finally {
      setBusy(false)
    }
  }

  const remove = async () => {
    const ok = window.confirm(
      `Supprimer définitivement la demande ${request.ref} ?\n\n` +
      'La conversation, les vocaux' + (paid > 0 ? ` et l’historique des paiements (${fcfa(paid)} encaissés)` : ' et les paiements') +
      ' seront effacés. Cette action est irréversible.',
    )
    if (!ok) return
    setBusy(true); setError('')
    try {
      await api(`/agent/requests/${request.id}`, { method: 'DELETE' })
      onClose()
      await onChanged()
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  return (
    <>
      <div className="fixed inset-0 z-40 bg-[#0d1b2a]/20" onClick={onClose} />
      <aside className="fixed inset-y-0 right-0 z-50 flex w-full max-w-[460px] flex-col bg-white text-[#0d1b2a] shadow-[0_0_60px_rgba(13,27,42,0.15)]">
        <header className="flex items-start justify-between gap-3 px-6 py-5">
          <div>
            <div className="flex items-center gap-2.5">
              <h3 className="text-[18px] font-semibold">{request.serviceName}</h3>
              <StatusPill status={request.status} />
            </div>
            <p className={`mt-1 text-[12px] ${C.muted}`}>{request.ref} · créée {request.createdAt.toLowerCase()}</p>
          </div>
          <button onClick={onClose} className={`${C.btn} px-3 py-1 text-[12px]`}>Fermer</button>
        </header>

        <div className="flex-1 overflow-y-auto">
          <Section title="Client">
            <div className="flex items-center justify-between gap-3">
              <div className="min-w-0">
                <p className="truncate text-[14px] font-medium">{clientName(request)}</p>
                <p className={`text-[13px] tabular-nums ${C.muted}`}>+229 {formatPhone(request.client.phone)}</p>
              </div>
              <a href={`tel:+229${request.client.phone}`} className={C.btnPrimary}>Appeler</a>
            </div>
            <p className={`mt-3 text-[13px] ${C.muted}`}>
              Lieu :{' '}
              {request.location
                ? <a href={`https://www.google.com/maps?q=${request.location.lat},${request.location.lng}`} target="_blank" rel="noreferrer" className="text-[#2d7ff9] hover:underline">{request.location.label}</a>
                : request.locationDescribed
                  ? <span className="text-[#B26A00]">décrit par le client, voir la conversation</span>
                  : <span className="italic">non renseigné, à demander au client</span>}
            </p>
          </Section>

          {open && (
            <Section title="Date, heure et avance">
              <ScheduleForm key={request.id} request={request} onSaved={onChanged} />
            </Section>
          )}

          {request.advance != null && (
            <Section title="Paiement">
              <Row label="Avance">
                {fcfa(request.advance)} · {request.paymentStage === 'advance'
                  ? <span className="text-[#B26A00]">à payer</span>
                  : <span className="text-[#2E7D32]">payée</span>}
              </Row>
              <Row label="Montant restant">
                {request.balance == null
                  ? <span className={C.muted}>après l’évaluation sur place</span>
                  : <>{fcfa(request.balance)} · {request.paymentStage === 'balance'
                      ? <span className="text-[#B26A00]">à payer</span>
                      : <span className="text-[#2E7D32]">{request.balance > 0 ? 'payé' : 'rien à payer'}</span>}</>}
              </Row>
              <Row label="Total payé"><span className="text-[#2E7D32]">{fcfa(paid)}</span>{request.price != null && <span className={C.muted}> / {fcfa(request.price)}</span>}</Row>
              {request.status === 'scheduled' && <BalanceForm key={`${request.id}-${request.balance}`} request={request} onSaved={onChanged} />}
            </Section>
          )}

          <Section title="Conversation">
            <Conversation request={request} onSent={onChanged} />
          </Section>
          {error && <p className="px-6 pb-4 text-[13px] text-[#C62828]">{error}</p>}
        </div>

        <footer className="flex gap-2 border-t border-[#E3E8EF] px-6 py-4">
          {request.status === 'scheduled' && (
            <button onClick={() => setStatus('completed', 'Marquer cette intervention comme terminée ?')} disabled={busy} className={`${C.btnPrimary} flex-1`}>
              Marquer terminée
            </button>
          )}
          {open && (
            <button onClick={() => setStatus('cancelled', 'Annuler cette demande ?')} disabled={busy}
              className={`${C.btn} flex-1 hover:border-[#C62828] hover:text-[#C62828]`}>
              Annuler la demande
            </button>
          )}
          {!open && (
            <button onClick={() => setStatus(request.advance != null && request.date ? 'scheduled' : 'awaiting_call')} disabled={busy} className={`${C.btn} flex-1`}>
              Rouvrir la demande
            </button>
          )}
          <button onClick={remove} disabled={busy} title="Supprimer définitivement"
            className={`${C.btn} px-3 text-[#C62828] hover:border-[#C62828]`}>
            Supprimer
          </button>
        </footer>
      </aside>
    </>
  )
}
