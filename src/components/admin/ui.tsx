// Styles communs de l'espace agent : interface claire et épurée
// (même esprit que le tableau de bord Pause d'Elles), aux couleurs Wekan.

import { RequestStatus } from '@/types'

export const C = {
  page: 'bg-[#F6F8FB] text-[#0d1b2a]',
  card: 'rounded-[10px] border border-[#E3E8EF] bg-white',
  muted: 'text-[#5B6B7C]',
  field:
    'w-full rounded-lg border border-[#E3E8EF] bg-[#F6F8FB] px-3.5 py-2.5 text-[14px] text-[#0d1b2a] placeholder:text-[#93A1B0] focus:border-[#2d7ff9] focus:outline focus:outline-2 focus:outline-[#2d7ff9]/20',
  btn:
    'inline-flex items-center justify-center gap-1.5 rounded-full border border-[#E3E8EF] bg-white px-4 py-2 text-[14px] font-medium text-[#0d1b2a] transition-colors hover:border-[#2d7ff9] hover:text-[#2d7ff9] disabled:cursor-default disabled:opacity-50',
  btnPrimary:
    'inline-flex items-center justify-center gap-1.5 rounded-full border border-[#2d7ff9] bg-[#2d7ff9] px-4 py-2 text-[14px] font-medium text-white transition-colors hover:bg-[#1a6ce8] disabled:cursor-default disabled:opacity-50',
}

export const STATUS: Record<RequestStatus, { label: string; cls: string }> = {
  awaiting_call: { label: 'À appeler', cls: 'bg-[#FFF4E0] text-[#B26A00]' },
  scheduled: { label: 'Planifiée', cls: 'bg-[#E3F2FD] text-[#1565C0]' },
  completed: { label: 'Terminée', cls: 'bg-[#E8F5E9] text-[#2E7D32]' },
  cancelled: { label: 'Annulée', cls: 'bg-[#EEF2F7] text-[#5B6B7C]' },
}

export function StatusPill({ status }: { status: RequestStatus }) {
  const s = STATUS[status]
  return <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-0.5 text-[12px] font-medium ${s.cls}`}>{s.label}</span>
}

export const fcfa = (n: number) => `${n.toLocaleString('fr-FR')} FCFA`
export const formatPhone = (p: string) => p.replace(/(\d{2})(?=\d)/g, '$1 ')

/** En-tête blanc collé en haut de chaque vue (titre, sous-titre, actions). */
export function ViewHeader({ title, subtitle, actions }: { title: string; subtitle?: string; actions?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E3E8EF] bg-white">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-3 px-6 py-4">
        <div>
          <h1 className="text-[18px] font-semibold leading-tight">{title}</h1>
          {subtitle && <p className={`mt-0.5 text-[12px] ${C.muted}`}>{subtitle}</p>}
        </div>
        {actions && <div className="flex flex-wrap items-center gap-2.5">{actions}</div>}
      </div>
    </header>
  )
}
