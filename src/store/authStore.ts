// ─── Session utilisateur ─────────────────────────────────────────────────────
// Source de vérité : le serveur (cookie de session). Ce store en garde une copie.

import { create } from 'zustand'
import { User } from '@/types'
import { api } from '@/lib/api-client'

interface RegisterInput {
  firstName: string
  lastName: string
  phone: string
  email: string
  password: string
}

interface AuthStore {
  user: User | null
  isAuthenticated: boolean
  /** true une fois la session vérifiée auprès du serveur */
  hydrated: boolean
  hydrate: () => Promise<void>
  /** Renvoie mustSetPassword si un agent a réinitialisé le mot de passe */
  signIn: (phone: string, password: string) => Promise<{ mustSetPassword?: boolean }>
  setNewPassword: (phone: string, password: string) => Promise<void>
  signUp: (input: RegisterInput) => Promise<void>
  signOut: () => Promise<void>
  updateUser: (patch: Partial<User>) => void
}

export const useAuthStore = create<AuthStore>((set) => ({
  user: null,
  isAuthenticated: false,
  hydrated: false,

  hydrate: async () => {
    try {
      const { user } = await api<{ user: User | null }>('/auth/me')
      set({ user, isAuthenticated: !!user, hydrated: true })
    } catch {
      set({ user: null, isAuthenticated: false, hydrated: true })
    }
  },

  signIn: async (phone, password) => {
    const res = await api<{ user?: User; mustSetPassword?: boolean }>('/auth/login', { method: 'POST', json: { phone, password } })
    if (res.mustSetPassword || !res.user) return { mustSetPassword: true }
    set({ user: res.user, isAuthenticated: true })
    return {}
  },

  setNewPassword: async (phone, password) => {
    const { user } = await api<{ user: User }>('/auth/set-password', { method: 'POST', json: { phone, password } })
    set({ user, isAuthenticated: true })
  },

  signUp: async input => {
    const { user } = await api<{ user: User }>('/auth/register', { method: 'POST', json: input })
    set({ user, isAuthenticated: true })
  },

  signOut: async () => {
    await api('/auth/logout', { method: 'POST' }).catch(() => {})
    set({ user: null, isAuthenticated: false })
  },

  updateUser: (patch) =>
    set((state) => ({ user: state.user ? { ...state.user, ...patch } : null })),
}))
