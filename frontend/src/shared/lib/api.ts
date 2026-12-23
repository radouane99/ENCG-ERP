import i18n from '@app/i18n'
import axios from 'axios'
import { toast } from 'sonner'
import { useAuthStore } from '@stores/authStore'
import { getMobileAuthToken, isNativeMobileApp, rewriteNativeStorageUrls } from '@shared/lib/mobileAuth'

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
    'X-Requested-With': 'XMLHttpRequest',
  },
  withCredentials: true,
  timeout: 30_000,
})

// ── Request Interceptor ────────────────────────────────────────
api.interceptors.request.use((config) => {
  // Let the browser generate the multipart boundary for real uploads.
  if (config.data instanceof FormData) config.headers.delete('Content-Type')
  const lang = localStorage.getItem('encg_lang') || 'fr'
  config.headers['Accept-Language'] = lang
  const sudoToken = sessionStorage.getItem('encg_sudo_token')
  if (sudoToken) config.headers['X-Sudo-Token'] = sudoToken
  if (isNativeMobileApp()) {
    config.headers['X-Client'] = 'mobile'
    const mobileToken = getMobileAuthToken()
    if (mobileToken) {
      config.headers['Authorization'] = `Bearer ${mobileToken}`
    }
  }
  return config
})

// ── Response Interceptor ───────────────────────────────────────
api.interceptors.response.use(
  (response) => {
    if (isNativeMobileApp() && response.data && !(response.data instanceof Blob)) {
      response.data = rewriteNativeStorageUrls(response.data)
    }
    return response
  },
  (error) => {
    const suppressToast = Boolean((error.config as any)?.suppressToast)

    // Network offline / timeout (no HTTP response received)
    if (!error.response) {
      if (!suppressToast && !axios.isCancel(error)) {
        if (error.code === 'ECONNABORTED') {
          toast.error(
            i18n.t('shared_errors.timeout', {
              defaultValue: 'Le serveur met trop de temps à répondre. Veuillez réessayer.',
            }),
            { id: 'network-timeout-toast' }
          )
        } else {
          toast.error(
            i18n.t('shared_errors.offline', {
              defaultValue: 'Connexion au serveur impossible. Vérifiez votre connexion internet.',
            }),
            { id: 'network-offline-toast' }
          )
        }
      }
      return Promise.reject(error)
    }

    const status = error.response?.status
    const message = error.response?.data?.message
    const errorId = error.response?.data?.error_id

    if (status === 401) {
      const url = String(error.config?.url || '')
      if (!url.includes('/v1/auth/logout') && !url.includes('/v1/auth/login')) {
        useAuthStore.getState().clearSession()
      }
      return Promise.reject(error)
    }

    if (status === 403) {
      if (error.response?.data?.suspended || error.response?.data?.blocked) {
        toast.error(
          message ||
            "Votre accès a été restreint par l'administration. Veuillez contacter l'administration de l'ENCG Fès.",
          { id: 'access-suspended-toast', duration: 10000 }
        )
        if (error.response?.data?.suspended) {
          useAuthStore.getState().clearSession()
        }
        return Promise.reject(error)
      }
      if (error.response?.data?.requires_2fa_setup) {
        toast.error(
          i18n.t('shared_errors.two_factor', {
            defaultValue: "La double authentification (2FA) est obligatoire pour les administrateurs. Veuillez la configurer.",
          }),
          { id: 'requires-2fa-setup-toast' }
        )
        // Only redirect if the user is NOT already on /profile (prevents infinite 2s reload loop while typing!)
        if (typeof window !== 'undefined' && window.location.pathname !== '/profile') {
          window.location.assign('/profile?setup-2fa=1')
        }
        return Promise.reject(error)
      }
      if (!(error.config as any)?.suppressToast) {
        toast.error(
          message || i18n.t('shared_errors.forbidden', { defaultValue: "Accès refusé : vous n'avez pas les permissions nécessaires." }),
          { id: 'forbidden-toast' }
        )
      }
      return Promise.reject(error)
    }

    if (status === 409) {
      if (!suppressToast) {
        toast.error(
          message || i18n.t('shared_errors.conflict', { defaultValue: 'Conflit détecté : cet élément a été modifié ou existe déjà.' }),
          { id: 'conflict-toast' }
        )
      }
      return Promise.reject(error)
    }

    if (status === 413) {
      if (!suppressToast) {
        toast.error(
          message || i18n.t('shared_errors.payload_too_large', { defaultValue: 'Le fichier envoyé est trop volumineux. Veuillez réduire sa taille.' }),
          { id: 'payload-too-large-toast' }
        )
      }
      return Promise.reject(error)
    }

    if (status === 419) {
      if (!suppressToast) {
        toast.error(
          message || i18n.t('shared_errors.csrf_expired', { defaultValue: 'Votre session de sécurité a expiré. Veuillez actualiser la page.' }),
          { id: 'csrf-expired-toast' }
        )
      }
      return Promise.reject(error)
    }

    if (status === 422) {
      // Validation errors — let the form handle them, or show real first error via getErrorMessage()
      return Promise.reject(error)
    }

    if (status === 429) {
      const rateLimitText = error.response?.data?.locked && message
        ? message
        : i18n.t('shared_errors.rate_limit', { defaultValue: 'Trop de tentatives. Veuillez réessayer plus tard.' })
      toast.error(rateLimitText, { id: 'rate-limit-toast' })
      return Promise.reject(error)
    }

    if (status >= 500) {
      if (!suppressToast) {
        const isSafeMessage = typeof message === 'string' && message.trim() && !/SQLSTATE|Stack trace|vendor\//i.test(message)
        const baseFallback = i18n.t('shared_errors.server', {
          defaultValue: 'Une erreur technique inattendue est survenue. Veuillez réessayer.',
        })
        const cleanMsg = isSafeMessage
          ? message.trim()
          : errorId
            ? `${baseFallback} (Réf. ${errorId})`
            : baseFallback
        toast.error(cleanMsg, { id: 'server-error-toast' })
      }
      return Promise.reject(error)
    }

    return Promise.reject(error)
  }
)

export default api

export interface ApiErrorResponse {
  message: string
  error_id?: string
  errors?: Record<string, string[]>
}

const TECHNICAL_LEAK_RE = /SQLSTATE|Stack trace|vendor\/|Illuminate\\|PDOException/i

export function extractValidationErrors(error: unknown): Record<string, string> {
  if (!axios.isAxiosError(error)) return {}
  const data = error.response?.data as ApiErrorResponse | undefined
  if (!data?.errors) return {}

  return Object.fromEntries(
    Object.entries(data.errors).map(([field, messages]) => [
      field,
      messages[0] ?? i18n.t('shared_errors.validation', { defaultValue: "Erreur de validation" }),
    ]),
  )
}

export function getErrorMessage(error: unknown, fallback = i18n.t('shared_errors.generic', { defaultValue: "Une erreur est survenue." })): string {
  if (axios.isAxiosError(error)) {
    if (!error.response) {
      if (error.code === 'ECONNABORTED') {
        return i18n.t('shared_errors.timeout', { defaultValue: 'Le serveur met trop de temps à répondre. Veuillez réessayer.' })
      }
      return i18n.t('shared_errors.offline', { defaultValue: 'Connexion au serveur impossible. Vérifiez votre connexion internet.' })
    }
    const data = error.response?.data as ApiErrorResponse | undefined
    if (data?.errors) {
      const firstFieldMsg = Object.values(data.errors).flat().find((m) => typeof m === 'string' && m.trim().length > 0)
      if (firstFieldMsg) return firstFieldMsg
    }
    if (typeof data?.message === 'string' && data.message.trim().length > 0 && !TECHNICAL_LEAK_RE.test(data.message)) {
      return data.message.trim()
    }
    if (data?.error_id) {
      return `${fallback} (Réf. ${data.error_id})`
    }
  }
  return fallback
}

// ── Typed API helpers ──────────────────────────────────────────
export interface ApiResponse<T> {
  data: T
  message?: string
  meta?: {
    current_page: number
    last_page: number
    per_page: number
    total: number
  }
}

export interface PaginatedResponse<T> {
  data: T[]
  meta: {
    current_page: number
    last_page: number
    per_page: number
    total: number
    from: number
    to: number
  }
  links: {
    first: string
    last: string
    prev: string | null
    next: string | null
  }
}
