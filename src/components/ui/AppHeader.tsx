'use client'

import { Bell, ChevronLeft, UserRound } from 'lucide-react'
import { Screen } from '@/types'
import { useAuthStore } from '@/store/authStore'

interface AppHeaderProps {
  /** Titre texte au centre. Omis → logo Wekan. */
  title?: string
  onNavigate: (screen: Screen) => void
  back?: boolean
  onBack?: () => void
}

/** En-tête des pages principales : notifications à gauche, titre ou logo au centre, profil à droite. */
export default function AppHeader({ title, onNavigate, back = false, onBack }: AppHeaderProps) {
  const user = useAuthStore(state => state.user)

  return (
    <div className="flex items-center justify-between gap-3">
      {/* Notifications : rond blanc, icône pleine grise */}
      <button
        onClick={back ? onBack : () => onNavigate('notifications')}
        aria-label={back ? 'Retour' : 'Voir les notifications'}
        className="flex h-[38px] w-[38px] flex-shrink-0 items-center justify-center rounded-full bg-[var(--bg-card)] shadow-[0_3px_12px_rgba(15,23,42,0.12)] transition-transform active:scale-95 dark:border dark:border-white/10"
      >
        {back
          ? <ChevronLeft size={22} strokeWidth={2.2} className="text-[var(--text-primary)]" />
          : <Bell size={18} strokeWidth={2} className="fill-[#9ca3af] text-[#9ca3af]" />}
      </button>

      {title
        ? <h1 className="truncate text-[22px] font-bold tracking-[-0.03em] text-[var(--text-primary)]">{title}</h1>
        : <img src="/logo-wordmark.png" alt="Wekan" className="h-9 w-auto mix-blend-multiply dark:mix-blend-screen dark:invert" />}

      {/* Profil : rond couleur marque, liseré blanc, icône contour blanche */}
      <button
        onClick={() => onNavigate('profil')}
        aria-label="Mon profil"
        className="flex h-[38px] w-[38px] flex-shrink-0 items-center justify-center overflow-hidden rounded-full bg-[#2d7ff9] text-white shadow-[0_3px_12px_rgba(15,23,42,0.18)] ring-[2.5px] ring-white transition-transform active:scale-95 dark:ring-white/20"
      >
        {user?.avatar
          ? <img src={user.avatar} alt="" className="h-full w-full object-cover" />
          : <UserRound size={19} strokeWidth={2} />}
      </button>
    </div>
  )
}
