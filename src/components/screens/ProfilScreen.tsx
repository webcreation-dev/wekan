'use client'

import { Bell, ChevronRight, HelpCircle, Languages, LogOut, MapPin, Phone, UserRound } from 'lucide-react'
import { Screen } from '@/types'
import { useAuthStore } from '@/store/authStore'
import TabBar from '@/components/ui/TabBar'

interface ProfilScreenProps {
  onNavigate: (screen: any) => void
  onLogout: () => void
}

const menuItems = [
  { icon: Bell, label: 'Notifications', nav: 'notifications' as Screen, tone: 'text-[#94a3b8]', badge: '29' },
  { icon: HelpCircle, label: 'Foire aux questions', nav: 'aide' as Screen, tone: 'text-[#94a3b8]' },
  { icon: Languages, label: 'Langue', nav: null, tone: 'text-[#94a3b8]', value: 'Français' },
]

export default function ProfilScreen({ onNavigate, onLogout }: ProfilScreenProps) {
  const user = useAuthStore(s => s.user)
  const fullName = user ? `${user.firstName} ${user.lastName}`.trim() : 'Mon profil'
  const phone = user?.phone ? `+229 ${user.phone}` : 'Numéro non renseigné'
  const initial = user?.firstName?.[0] ?? 'U'

  return (
    <div className="flex h-full flex-col bg-[var(--bg-primary)]">
      <div className="screen-scroll flex-1 overflow-y-auto px-4 pb-28">
        <header className="flex items-center justify-between py-5">
          <span className="h-10 w-10" aria-hidden="true" />
          <h1 className="text-[20px] font-bold tracking-[-0.03em] text-[var(--text-primary)]">Mon profil</h1>
          <button onClick={() => onNavigate('home')} aria-label="Retour à l’accueil" className="flex h-10 w-10 items-center justify-end text-[#0f766e] active:opacity-60">
            <ChevronRight size={25} strokeWidth={2.7} />
          </button>
        </header>

        <section className="relative mb-7 rounded-2xl bg-[var(--bg-card)] px-5 pb-6 pt-[76px] text-center shadow-[0_2px_12px_rgba(15,23,42,0.04)]">
          <div className="absolute left-1/2 top-0 flex h-[116px] w-[116px] -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-2xl border-[5px] border-[var(--bg-card)] bg-[var(--bg-primary)] shadow-[0_4px_12px_rgba(15,23,42,0.10)]">
            <span className="text-[38px] font-bold text-[#2d7ff9]">{initial}</span>
          </div>
          <h2 className="text-[18px] font-bold text-[var(--text-primary)]">{fullName}</h2>
          <p className="mt-1 text-[14px] text-[var(--text-secondary)]">{phone}</p>
        </section>

        <section className="mb-6 overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--bg-card)] shadow-[0_2px_10px_rgba(15,23,42,0.035)]">
          {menuItems.map((item, index) => {
            const Icon = item.icon
            return (
              <button
                key={item.label}
                onClick={() => item.nav && onNavigate(item.nav)}
                disabled={!item.nav}
                className={`flex min-h-[78px] w-full items-center gap-4 px-4 text-left transition-colors ${index < menuItems.length - 1 ? 'border-b border-[var(--border)]' : ''} ${item.nav ? 'active:bg-[var(--bg-surface)]' : 'cursor-default'}`}
              >
                <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-[var(--bg-primary)]">
                  <Icon size={21} className={item.tone} strokeWidth={2} />
                </span>
                <span className="flex-1 text-[15px] font-semibold text-[var(--text-primary)]">{item.label}</span>
                {'value' in item && <span className="text-[14px] text-[var(--text-muted)]">{item.value}</span>}
                {'badge' in item && <span className="rounded-full bg-red-500 px-2 py-0.5 text-[12px] font-bold text-white">{item.badge}</span>}
                <ChevronRight size={19} className="flex-shrink-0 text-[var(--text-muted)]" />
              </button>
            )
          })}
          <button onClick={() => onNavigate('adresses')} className="flex min-h-[78px] w-full items-center gap-4 border-t border-[var(--border)] px-4 text-left active:bg-[var(--bg-surface)]">
            <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-[var(--bg-primary)]"><MapPin size={21} className="text-[#94a3b8]" /></span>
            <span className="flex-1 text-[15px] font-semibold text-[var(--text-primary)]">Mes adresses</span>
            <ChevronRight size={19} className="text-[var(--text-muted)]" />
          </button>
          <button onClick={() => onNavigate('phone')} className="flex min-h-[78px] w-full items-center gap-4 border-t border-[var(--border)] px-4 text-left active:bg-[var(--bg-surface)]">
            <span className="flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full bg-[var(--bg-primary)]"><Phone size={21} className="text-[#94a3b8]" /></span>
            <span className="flex-1 text-[15px] font-semibold text-[var(--text-primary)]">Téléphone</span>
            <ChevronRight size={19} className="text-[var(--text-muted)]" />
          </button>
        </section>

        <button className="mb-4 flex min-h-[60px] w-full items-center justify-center gap-3 rounded-xl bg-[#06b6c9] px-4 text-[15px] font-bold text-white shadow-[0_5px_14px_rgba(6,182,201,0.18)] active:opacity-90">
          <UserRound size={19} /> Devenir prestataire
        </button>

        <button onClick={onLogout} className="flex min-h-[60px] w-full items-center justify-center gap-2.5 rounded-xl bg-[var(--bg-card)] text-[15px] font-semibold text-red-500 active:bg-red-50">
          <LogOut size={19} /> Se déconnecter
        </button>
        <p className="pb-4 pt-4 text-center text-[11px] text-[var(--text-muted)]">Wekan v1.0.0 · Bénin</p>
      </div>

      <TabBar active="profil" onNavigate={nav => onNavigate(nav as Screen)} />
    </div>
  )
}
