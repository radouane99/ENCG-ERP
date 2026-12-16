import { useEffect,useState } from 'react'
import { useNavigate,useSearchParams } from 'react-router-dom'
import api from '@shared/lib/api'
import { isNativeMobileApp, setMobileAuthToken } from '@shared/lib/mobileAuth'
import { useAuthStore } from '@stores/authStore'
import LoadingScreen from '@shared/components/ui/LoadingScreen'

const exchanges = new Map<string, Promise<any>>()

export default function SsoCallbackPage() {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const completeSession = useAuthStore((s) => s.completeSession)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const callbackError = searchParams.get('error')
    if (callbackError) {
      navigate(`/login?error=${encodeURIComponent(callbackError)}`, { replace: true })
      return
    }
    const code = searchParams.get('code')
    const remember = searchParams.get('remember') === '1'
    if (!code) {
      navigate('/login?error=sso', { replace: true })
      return
    }

    let cancelled = false
    ;(async () => {
      try {
        const headers = isNativeMobileApp() ? { 'X-Client': 'mobile' } : undefined
        if (!exchanges.has(code)) {
          exchanges.set(
            code,
            api
              .post('/v1/auth/sso/exchange', { code, remember }, { headers })
              .finally(() => setTimeout(() => exchanges.delete(code), 0))
          )
        }
        const response = await exchanges.get(code)!
        if (cancelled) return
        if (response.data?.data?.requires_two_factor) {
          useAuthStore.getState().beginTwoFactor(response.data.data.two_factor_challenge_token)
          navigate('/two-factor', { replace: true }); return
        }
        if (response.data?.data?.token) {
          setMobileAuthToken(response.data.data.token)
        }
        await completeSession()
        if (!cancelled) {
          navigate('/dashboard', { replace: true })
        }
      } catch {
        if (!cancelled) {
          setError('Connexion SSO impossible.')
          navigate('/login?error=sso', { replace: true })
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [searchParams, completeSession, navigate])

  if (error) {
    return null
  }

  return <LoadingScreen />
}
