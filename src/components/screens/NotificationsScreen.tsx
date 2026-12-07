'use client'

import { useState } from 'react'
import { Bell, CheckCircle, Info, Tag, AlertTriangle, ChevronRight } from 'lucide-react'
import { Screen, Notification } from '@/types'
import { MOCK_NOTIFICATIONS } from '@/data/mock'
import TabBar from '@/components/ui/TabBar'
import AppHeader from '@/components/ui/AppHeader'

interface NotificationsScreenProps {
  onNavigate: (screen: Screen, serviceId?: string) => void
  onViewServicePage: (serviceId: string) => void
  onBack: () => void
}

const TYPE_CONFIG = {
  success: { icon: CheckCircle, color: 'text-green-500',  bg: 'bg-green-500/10',  border: 'border-green-500/20' },
  info:    { icon: Info,         color: 'text-[#2d7ff9]', bg: 'bg-[#2d7ff9]/10', border: 'border-[#2d7ff9]/20' },
  promo:   { icon: Tag,          color: 'text-purple-500', bg: 'bg-purple-500/10', border: 'border-purple-500/20' },
  warning: { icon: AlertTriangle,color: 'text-yellow-500', bg: 'bg-yellow-500/10', border: 'border-yellow-500/20' },
}

export default function NotificationsScreen({ onNavigate, onViewServicePage, onBack }: NotificationsScreenProps) {
  const [notifs, setNotifs] = useState<Notification[]>(MOCK_NOTIFICATIONS)
  const markAllRead = () => setNotifs(prev => prev.map(n => ({ ...n, read: true })))
  const markRead = (id: string) => setNotifs(prev => prev.map(n => n.id === id ? { ...n, read: true } : n))
  const unreadCount = notifs.filter(n => !n.read).length

  return (
    <div className="flex flex-col h-full bg-[var(--bg-primary)]">
      <header className="px-4 pb-4 pt-5">
        <AppHeader title="Notifications" onNavigate={onNavigate} back onBack={onBack} />
        <div className="mt-2 flex items-center justify-between px-1">
          <p className="text-[12px] text-[var(--text-secondary)]">{unreadCount} non lue(s)</p>
          {unreadCount > 0 && <button onClick={markAllRead} className="text-[12px] font-semibold text-[#2d7ff9]">Tout marquer lu</button>}
        </div>
      </header>

      <div className="screen-scroll flex-1 overflow-y-auto px-4 pb-28">
        {notifs.length === 0 ? (
          <div className="flex flex-col items-center justify-center h-full gap-3">
            <Bell size={40} className="text-[var(--text-muted)]" />
            <p className="text-[14px] text-[var(--text-muted)]">Aucune notification</p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifs.map(notif => {
              const cfg = TYPE_CONFIG[notif.type]
              const Icon = cfg.icon
              return (
                <article key={notif.id} className={`relative flex items-start gap-3 rounded-2xl border p-4 shadow-[0_2px_10px_rgba(15,23,42,0.035)] transition-colors ${!notif.read ? 'border-[#2d7ff9]/20 bg-[var(--bg-card)]' : 'border-[var(--border)] bg-[var(--bg-card)]'}`}>
                  <div className={`mt-0.5 flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-xl ${cfg.bg} border ${cfg.border}`}>
                    <Icon size={16} className={cfg.color} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <p className={`text-[14px] leading-snug text-[var(--text-primary)] ${!notif.read ? 'font-bold' : 'font-semibold'}`}>{notif.title}</p>
                      <span className="mt-0.5 flex-shrink-0 whitespace-nowrap text-[10px] text-[var(--text-muted)]">{notif.time}</span>
                    </div>
                    <p className="mt-1 text-[13px] leading-relaxed text-[var(--text-secondary)]">{notif.body}</p>

                    {/* Promo/info → service page (description), NOT booking flow */}
                    {notif.serviceId && (notif.type === 'promo' || notif.type === 'info') && (
                      <button
                        onClick={() => { markRead(notif.id); onViewServicePage(notif.serviceId!) }}
                        className="mt-2 flex items-center gap-1 text-[12px] font-semibold text-[#2d7ff9]"
                      >
                        Voir le service <ChevronRight size={11} />
                      </button>
                    )}

                    {/* Success (assigned provider) → tracking */}
                    {notif.type === 'success' && notif.serviceId && (
                      <button
                        onClick={() => { markRead(notif.id); onNavigate('provider-tracking') }}
                        className="mt-2 flex items-center gap-1 text-[12px] font-semibold text-green-500"
                      >
                        Suivre le prestataire <ChevronRight size={11} />
                      </button>
                    )}
                  </div>
                  {!notif.read && <div aria-label="Non lue" className="mt-1.5 h-2.5 w-2.5 flex-shrink-0 rounded-full bg-[#2d7ff9]" />}
                </article>
              )
            })}
          </div>
        )}
      </div>

      <TabBar active="notifications" onNavigate={screen => onNavigate(screen)} />
    </div>
  )
}
