import { create } from 'zustand'
import api from '@shared/lib/api'
import { resetPrivateQueryClient } from '@shared/lib/queryClient'
import { clearMobileAuthToken, setMobileAuthToken } from '@shared/lib/mobileAuth'

let sessionGeneration = 0

function clearPrivateState() {
  resetPrivateQueryClient()
  sessionStorage.removeItem('encg_sudo_token')
}

let sessionInFlight: Promise<void> | null = null

export interface User {
  id: number
  name: string
  email: string
  avatar?: string
  avatar_path?: string | null
  name_ar?: string | null
  phone?: string | null
  cin?: string | null
  cne?: string | null
  roles: string[]
  permissions: string[]
  institution_id: number
  institution_name: string
  two_factor_enabled: boolean
  two_factor_required?: boolean
  locale: 'fr' | 'ar'
  must_change_password?: boolean
  admission_pending?: boolean
}

interface AuthState {
  user: User | null
  isAuthenticated: boolean
  isLoading: boolean
  requiresTwoFactor: boolean
  twoFactorChallengeToken: string | null
  activeRole: string | null
  sessionError: string | null

  completeSession: (user?: User) => Promise<void>
  login: (email: string, password: string, remember?: boolean) => Promise<{ requiresTwoFactor: boolean }>
  requestEmailOtp: (email: string) => Promise<{ message: string }>
  verifyEmailOtp: (email: string, code: string, remember?: boolean) => Promise<{ requiresTwoFactor: boolean }>
  beginTwoFactor: (challenge: string) => void
  verifyTwoFactor: (code: string) => Promise<void>
  logout: () => Promise<void>
  clearSession: () => void
  fetchUser: () => Promise<void>
  setUser: (user: User) => void
  updateUser: (user: Partial<User>) => void
  setActiveRole: (role: string | null) => void
  hasRole: (role: string) => boolean
  hasPermission: (permission: string) => boolean
  hasAnyRole: (roles: string[]) => boolean
}

export const useAuthStore = create<AuthState>()((set, get) => ({
  user: null,
  isAuthenticated: false,
  isLoading: true,
  sessionError: null,
  requiresTwoFactor: false,
  twoFactorChallengeToken: null,
  activeRole: typeof sessionStorage !== 'undefined' ? sessionStorage.getItem('encg_active_role') : null,

  completeSession: async (user) => {
    // Invalidate any stale unauthenticated boot fetchUser() so its 401 can never wipe our new mobile token
    sessionGeneration++
    sessionInFlight = null
    if (user) {
      set({ user, isAuthenticated: true, isLoading: false, sessionError: null })
      return
    }
    await get().fetchUser()
    if (!get().isAuthenticated) throw new Error(get().sessionError || "La session n'a pas pu être établie. Connectez-vous pour reprendre votre dossier.")
  },

  login: async (email, password, remember = false) => {
    const response = await api.post('/v1/auth/login', { email, password, remember })
    const { user, token, requires_two_factor, two_factor_challenge_token } = response.data?.data || {}

    if (requires_two_factor) {
      if (typeof two_factor_challenge_token !== 'string' || !two_factor_challenge_token) throw new Error('Réponse de connexion invalide.')
      get().beginTwoFactor(two_factor_challenge_token)
      return { requiresTwoFactor: true }
    }

    if (!user || !Array.isArray(user.roles) || !Array.isArray(user.permissions)) throw new Error('Réponse de connexion invalide.')
    sessionGeneration++
    sessionInFlight = null
    setMobileAuthToken(token)
    get().setActiveRole(null)
    set({ user, isAuthenticated: true, requiresTwoFactor: false, twoFactorChallengeToken: null, isLoading: false })
    return { requiresTwoFactor: false }
  },

  requestEmailOtp: async (email) => {
    const response = await api.post('/v1/auth/otp/request', { email })
    return {
      message: response.data?.message || 'Code OTP envoyé par e-mail.',
    }
  },

  verifyEmailOtp: async (email, code, remember = false) => {
    const response = await api.post('/v1/auth/otp/verify', { email, code, remember })
    const { user, token, requires_two_factor, two_factor_challenge_token } = response.data?.data || {}

    if (requires_two_factor) {
      if (typeof two_factor_challenge_token !== 'string' || !two_factor_challenge_token) throw new Error('Réponse de connexion invalide.')
      get().beginTwoFactor(two_factor_challenge_token)
      return { requiresTwoFactor: true }
    }

    if (!user || !Array.isArray(user.roles) || !Array.isArray(user.permissions)) throw new Error('Réponse de connexion invalide.')
    sessionGeneration++
    sessionInFlight = null
    setMobileAuthToken(token)
    get().setActiveRole(null)
    set({ user, isAuthenticated: true, requiresTwoFactor: false, twoFactorChallengeToken: null, isLoading: false })
    return { requiresTwoFactor: false }
  },

  beginTwoFactor: (challenge) => { get().setActiveRole(null); set({ user: null, isAuthenticated: false, isLoading: false, requiresTwoFactor: true, twoFactorChallengeToken: challenge, sessionError: null }) },

  verifyTwoFactor: async (code) => {
    const challengeToken = get().twoFactorChallengeToken
    const response = await api.post('/v1/auth/two-factor/verify', {
      code,
      challenge_token: challengeToken,
    })
    const { user, token } = response.data.data
    if (!user || !Array.isArray(user.roles) || !Array.isArray(user.permissions)) throw new Error('Réponse de connexion invalide.')
    setMobileAuthToken(token)
    get().setActiveRole(null)
    set({ user, isAuthenticated: true, requiresTwoFactor: false, twoFactorChallengeToken: null, isLoading: false })
  },

  logout: async () => {
    try {
      await api.post('/v1/auth/logout')
    } finally {
      get().clearSession()
    }
  },

  clearSession: () => {
    sessionGeneration++
    sessionInFlight = null
    clearPrivateState()
    clearMobileAuthToken()
    sessionStorage.removeItem('encg_active_role')
    set({ user: null, activeRole: null, isAuthenticated: false, isLoading: false, requiresTwoFactor: false, twoFactorChallengeToken: null, sessionError: null })
  },

  fetchUser: async () => {
    if (sessionInFlight) return sessionInFlight
    const generation = sessionGeneration
    sessionInFlight = (async () => {
    try {
      const response = await api.get('/v1/auth/me', { suppressToast: true, timeout: 30_000 } as any)
      if (generation !== sessionGeneration) return
      const user = response.data?.data
      if (!user || !Array.isArray(user.roles) || !Array.isArray(user.permissions)) {
        throw new Error('Invalid authenticated user response')
      }
      set({ user, isAuthenticated: true, isLoading: false, sessionError: null })
    } catch (error) {
      if (generation !== sessionGeneration) return
      const status = (error as { response?: { status?: number } }).response?.status
      if (status === 401 || status === 403) get().clearSession()
      else set({ isLoading: false, sessionError: 'Connexion au serveur interrompue. Réessayez pour retrouver votre session.' })
    }
    })()
    const flight = sessionInFlight
    try { await flight } finally { if (sessionInFlight === flight) sessionInFlight = null }
  },

  setUser: (user) => set({ user }),

  updateUser: (userData) => {
    set((state) => ({
      user: state.user ? { ...state.user, ...userData } : (userData as User),
    }))
  },

  setActiveRole: (role) => {
    if (role) {
      sessionStorage.setItem('encg_active_role', role)
    } else {
      sessionStorage.removeItem('encg_active_role')
    }
    set({ activeRole: role })
  },

  hasRole: (role) => {
    return get().user?.roles.includes(role) ?? false
  },

  hasPermission: (permission) => {
    return get().user?.permissions.includes(permission) ?? false
  },

  hasAnyRole: (roles) => {
    const userRoles = get().user?.roles ?? []
    if (userRoles.some(r => ['super-admin', 'super_admin', 'admin', 'institution-admin', 'institution_admin', 'director'].includes(r))) {
      const isAdminRoleRequested = roles.some(r => ['super-admin', 'super_admin', 'admin', 'institution-admin', 'institution_admin', 'director'].includes(r))
      if (isAdminRoleRequested) return true
    }
    return roles.some(r => userRoles.includes(r) || userRoles.includes(r.replace('-', '_')) || userRoles.includes(r.replace('_', '-')))
  },
}))

// Invalidate private state for every auth entry path, including SSO and OTP.
useAuthStore.subscribe((state, previous) => {
  if (state.user?.id !== previous.user?.id || state.user?.institution_id !== previous.user?.institution_id || state.activeRole !== previous.activeRole) {
    sessionGeneration++
    sessionInFlight = null
    clearPrivateState()
  }
})
