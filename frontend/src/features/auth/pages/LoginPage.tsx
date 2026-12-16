import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { useNavigate, useSearchParams, useLocation } from 'react-router-dom'
import { admissionReturnPath } from '../model/admissionReturnPath'
import { useTranslation } from 'react-i18next'
import { useEffect, useState } from 'react'
import { Eye, EyeOff, LogIn, Mail, Lock, Shield, CheckCircle2, Trash2, KeyRound } from 'lucide-react'
import { toast } from 'sonner'
import { useAuthStore } from '@stores/authStore'
import { Button } from '@shared/components/ui/Button'
import { Input } from '@shared/components/ui/Input'
import { cn } from '@shared/lib/utils'
import { CndpPrivacyModal } from '@shared/components/ui/CndpPrivacyModal'
import { KhatamStar } from '@shared/components/layout/FassiZelligeMotifs'
import {
  buildSsoRedirectUrl,
  DEFAULT_SSO_PROVIDERS,
  fetchSsoProviders,
  type SsoProvider,
} from '@features/auth/api/sso'
import {
  clearRememberedLogin,
  loadRememberedLogin,
  saveRememberedLogin,
} from '../model/rememberMeStorage'
import { isNativeMobileApp } from '@shared/lib/mobileAuth'

const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .min(4, 'Identifiant invalide (Email, Code Apogée, CNE ou CIN)')
    .refine(
      (val) =>
        val.includes('@')
          ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)
          : /^[A-Za-z0-9_-]{4,32}$/.test(val),
      'Veuillez saisir un email valide ou votre CNE / Code Apogée / CIN'
    ),
  password: z.string().min(8, 'Minimum 8 caractères'),
  remember: z.boolean().optional(),
})

type LoginForm = z.infer<typeof loginSchema>

export default function LoginPage() {
  const { t, i18n } = useTranslation('auth')
  const navigate = useNavigate()
  const location = useLocation()
  const [searchParams] = useSearchParams()
  const { login, requestEmailOtp, verifyEmailOtp } = useAuthStore()
  const [showPassword, setShowPassword] = useState(false)
  const [showCndpModal, setShowCndpModal] = useState(false)
  const [ssoProviders, setSsoProviders] = useState<SsoProvider[]>(DEFAULT_SSO_PROVIDERS)
  const [initialRemembered] = useState(() => loadRememberedLogin())
  const [hasSavedDeviceLogin, setHasSavedDeviceLogin] = useState(() =>
    Boolean(initialRemembered.remember && initialRemembered.identifier)
  )
  const [authMode, setAuthMode] = useState<'password' | 'otp'>('password')
  const [otpSent, setOtpSent] = useState(false)
  const [otpCode, setOtpCode] = useState('')
  const [otpLoading, setOtpLoading] = useState(false)
  const isAr = i18n.language === 'ar'

  useEffect(() => {
    const error = searchParams.get('error')
    if (!error) {
      return
    }
    const messages: Record<string, string> = {
      domain: t('sso_error_domain'),
      unknown_account: t('sso_error_unknown_account'),
      sso: t('sso_error_generic'),
      google: t('sso_error_generic'),
      github: t('sso_error_generic'),
    }
    toast.error(messages[error] || t('sso_error_generic'))
    navigate('/login', { replace: true })
  }, [searchParams, navigate, t])

  useEffect(() => {
    fetchSsoProviders()
      .then((list) => {
        if (list.length > 0) {
          setSsoProviders(list)
        }
      })
      .catch(() => setSsoProviders(DEFAULT_SSO_PROVIDERS))
  }, [])

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<LoginForm>({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: initialRemembered.identifier || '',
      remember: initialRemembered.remember || false,
    },
  })

  const rememberChecked = Boolean(watch('remember'))

  const handleQuickDemoFill = (email: string) => {
    setValue('email', email, { shouldValidate: true })
    setValue('password', 'password', { shouldValidate: true })
    toast.info(isAr ? `تم اختيار حساب التجربة: ${email}` : `Compte démo sélectionné : ${email}`)
  }

  const handleForgetDevice = () => {
    clearRememberedLogin()
    setHasSavedDeviceLogin(false)
    setValue('remember', false)
    setValue('email', '')
    toast.success(
      isAr
        ? 'تم مسح بيانات التذكر من هذا الجهاز'
        : 'Identifiant mémorisé effacé de cet appareil.'
    )
  }

  const handleSsoConnect = (provider: SsoProvider) => {
    const currentEmail = watch('email')
    if (rememberChecked && currentEmail) {
      saveRememberedLogin(currentEmail, true)
    }
    if (provider.configured === false) {
      const envHint =
        provider.id === 'github'
          ? 'GITHUB_CLIENT_ID / GITHUB_CLIENT_SECRET'
          : provider.id === 'google'
            ? 'GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET'
            : 'AZURE_AD_CLIENT_ID / AZURE_AD_CLIENT_SECRET'
      toast.info(
        isAr
          ? `الدخول عبر ${provider.label} جاهز — يرجى تفعيل مفاتيح OAuth (${envHint}) في ملف البيئة.`
          : `Connexion ${provider.label} prête : configurez ${envHint} dans .env pour activer la redirection OAuth.`
      )
      return
    }
    const isNative = isNativeMobileApp()
    const redirectUrl = buildSsoRedirectUrl(provider.redirect, rememberChecked, isNative)
    if (isNative) {
      const nativeBridge = (
        window as unknown as { EncgNative?: { openExternalUrl?: (u: string) => void } }
      ).EncgNative
      if (typeof nativeBridge?.openExternalUrl === 'function') {
        nativeBridge.openExternalUrl(redirectUrl)
      } else {
        window.open(redirectUrl, '_blank', 'noopener')
      }
      return
    }
    window.location.href = redirectUrl
  }

  const handleRequestOtp = async () => {
    const identifier = (watch('email') || '').trim()
    if (identifier.length < 4) {
      setError('email', {
        message: isAr
          ? 'أدخل البريد أو رمز مسار / أبوجي أولاً'
          : 'Veuillez saisir votre Email, CNE ou Code Apogée.',
      })
      return
    }
    setOtpLoading(true)
    try {
      const res = await requestEmailOtp(identifier)
      setOtpSent(true)
      toast.success(res.message)
    } catch (err: any) {
      toast.error(err?.response?.data?.message || "Impossible d'envoyer le code OTP.")
    } finally {
      setOtpLoading(false)
    }
  }

  const handleVerifyOtp = async () => {
    const identifier = (watch('email') || '').trim()
    const cleanOtp = otpCode.replace(/\D/g, '').slice(0, 6)
    if (cleanOtp.length !== 6) {
      toast.error(
        isAr ? 'أدخل الرمز المكون من 6 أرقام' : 'Veuillez saisir le code OTP à 6 chiffres.'
      )
      return
    }
    setOtpLoading(true)
    try {
      const result = await verifyEmailOtp(identifier, cleanOtp, rememberChecked)
      saveRememberedLogin(identifier, rememberChecked)
      setHasSavedDeviceLogin(rememberChecked)
      if (result.requiresTwoFactor) {
        navigate('/two-factor', { state: location.state })
      } else {
        navigate(admissionReturnPath(location.state))
        toast.success(isAr ? 'تم الدخول بنجاح!' : 'Connexion par code OTP réussie !')
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Code OTP invalide ou expiré.')
    } finally {
      setOtpLoading(false)
    }
  }

  const onSubmit = async (data: LoginForm) => {
    try {
      const result = await login(data.email, data.password, data.remember)
      saveRememberedLogin(data.email, Boolean(data.remember))
      setHasSavedDeviceLogin(Boolean(data.remember))
      if (result.requiresTwoFactor) {
        navigate('/two-factor', { state: location.state })
      } else {
        navigate(admissionReturnPath(location.state))
        toast.success(isAr ? 'مرحباً بك!' : 'Bienvenue sur votre portail ENCG !')
      }
    } catch (err) {
      const errorResponse = err as any
      const message = errorResponse.response?.data?.message
      if (errorResponse.response?.status === 422) {
        setError('email', { message: message || 'Identifiants incorrects' })
      } else {
        toast.error(message || 'Erreur de connexion')
      }
    }
  }

  return (
    <div
      data-testid="login-page"
      dir={isAr ? 'rtl' : 'ltr'}
      className={cn('space-y-5 font-sans', isAr && 'text-right')}
    >
      {/* Institutional Card Header */}
      <div>
        <p className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-[#A31F24] dark:text-[#DFA642] mb-2">
          <KhatamStar className="h-3 w-3 shrink-0" />
          <span>{isAr ? 'المدرسة الوطنية للتجارة والتسيير بفاس' : 'Portail Officiel ENCG Fès'}</span>
        </p>
        <h1
          className="text-foreground erp-page-title"
          style={{ fontFamily: 'var(--font-academic)' }}
        >
          {t('login_title')}
        </h1>
        <p className="text-muted-foreground text-xs mt-1">{t('login_subtitle')}</p>
      </div>

      {/* Institutional & External SSO Options */}
      <div className="space-y-2.5">
        <p className="text-[11px] font-semibold text-muted-foreground">
          {isAr ? 'الدخول عبر الحسابات المرتبطة' : 'Accès via un compte institutionnel ou associé'}
        </p>
        <div className="grid grid-cols-3 gap-2">
          {ssoProviders.map((provider) => (
            <button
              key={provider.id}
              type="button"
              data-testid={`sso-provider-${provider.id}`}
              onClick={() => handleSsoConnect(provider)}
              className="relative flex flex-col items-center justify-center gap-1.5 py-2.5 px-2 rounded-lg border border-border bg-background/60 hover:bg-muted hover:border-primary/40 text-foreground transition-colors cursor-pointer"
              title={t('sso_continue_with', { provider: provider.label })}
            >
              <SsoProviderIcon providerId={provider.id} />
              <span className="text-[11px] font-semibold truncate max-w-full">
                {provider.id === 'google'
                  ? 'Google'
                  : provider.id === 'github'
                    ? 'GitHub'
                    : provider.id === 'microsoft'
                      ? 'Microsoft'
                      : provider.label}
              </span>
              {provider.configured && (
                <span
                  className="w-1.5 h-1.5 rounded-full bg-emerald-600 absolute top-2 end-2"
                  title="SSO Actif"
                />
              )}
            </button>
          ))}
        </div>

        <div className="relative py-1">
          <div className="absolute inset-0 flex items-center">
            <span className="w-full border-t border-border" />
          </div>
          <div className="relative flex justify-center text-[11px] font-medium text-muted-foreground">
            <span className="bg-card px-3">
              {isAr ? 'أو باستخدام البريد / رمز مسار / أبوجي' : 'Ou avec Email / CNE / Code Apogée'}
            </span>
          </div>
        </div>
      </div>

      {import.meta.env.DEV && import.meta.env.VITE_ENABLE_DEMO_LOGIN === 'true' && (
        <div className="p-3 bg-muted/50 border border-border rounded-xl space-y-2">
          <div className="flex items-center justify-between text-[10px] font-bold uppercase text-muted-foreground tracking-wider">
            <span>{isAr ? 'حسابات التجربة السريعة' : 'Comptes Démo'}</span>
            <span className="text-primary">{isAr ? 'تعبئة تلقائية' : 'AutoFill'}</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5 text-[11px]">
            <button
              type="button"
              onClick={() => handleQuickDemoFill('admin@encg-fes.ma')}
              className="px-2 py-1.5 rounded-lg bg-card hover:bg-primary/10 border border-border font-semibold text-foreground transition-colors cursor-pointer text-center truncate"
            >
              {isAr ? 'إدارة' : 'Admin'}
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemoFill('prof@encg-fes.ma')}
              className="px-2 py-1.5 rounded-lg bg-card hover:bg-primary/10 border border-border font-semibold text-foreground transition-colors cursor-pointer text-center truncate"
            >
              {isAr ? 'أستاذ' : 'Professeur'}
            </button>
            <button
              type="button"
              onClick={() => handleQuickDemoFill('student@encg-fes.ma')}
              className="px-2 py-1.5 rounded-lg bg-card hover:bg-primary/10 border border-border font-semibold text-foreground transition-colors cursor-pointer text-center truncate"
            >
              {isAr ? 'طالب' : 'Étudiant'}
            </button>
          </div>
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
        {/* Auth Mode Switcher: Password vs Email OTP */}
        <div className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-muted border border-border text-xs font-semibold">
          <button
            type="button"
            onClick={() => setAuthMode('password')}
            className={cn(
              'flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-md transition-colors cursor-pointer',
              authMode === 'password'
                ? 'bg-card text-foreground shadow-sm border border-border'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <Lock className="w-3.5 h-3.5 shrink-0" />
            <span>{isAr ? 'كلمة المرور' : 'Mot de passe'}</span>
          </button>
          <button
            type="button"
            data-testid="auth-mode-otp"
            onClick={() => setAuthMode('otp')}
            className={cn(
              'flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-md transition-colors cursor-pointer',
              authMode === 'otp'
                ? 'bg-card text-primary shadow-sm border border-border'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            <KeyRound className="w-3.5 h-3.5 shrink-0" />
            <span>{isAr ? 'رمز عبر البريد' : 'Code OTP Email'}</span>
          </button>
        </div>

        {/* Identifier Field */}
        <div className="space-y-1.5">
          <label
            className="text-xs font-semibold text-foreground flex items-center justify-between"
            htmlFor="email"
          >
            <span>{t('email')}</span>
            <span className="text-[11px] text-muted-foreground font-normal">
              {isAr ? 'البريد أو CNE / Apogée' : 'Email, CNE ou Code Apogée'}
            </span>
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 start-0 ps-3.5 flex items-center pointer-events-none text-muted-foreground">
              <Mail className="w-4 h-4" />
            </div>
            <Input
              id="email"
              type="text"
              autoComplete="username"
              {...register('email')}
              error={!!errors.email}
              placeholder="nom@encg-fes.ac.ma ou CNE / Apogée"
              className={cn(
                'w-full bg-background/60 rounded-[var(--control-radius)]',
                isAr ? 'pr-10 pl-3' : 'ps-10'
              )}
            />
          </div>
          {errors.email && (
            <p className="text-xs text-destructive mt-1 font-medium">{errors.email.message}</p>
          )}
        </div>

        {/* Password OR Email OTP */}
        {authMode === 'password' ? (
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label className="text-xs font-semibold text-foreground" htmlFor="password">
                {t('password')}
              </label>
              <button
                type="button"
                onClick={() => navigate('/forgot-password')}
                className="text-xs text-primary hover:underline font-semibold cursor-pointer"
              >
                {t('forgot_password')}
              </button>
            </div>
            <div className="relative">
              <div className="absolute inset-y-0 start-0 ps-3.5 flex items-center pointer-events-none text-muted-foreground">
                <Lock className="w-4 h-4" />
              </div>
              <Input
                id="password"
                type={showPassword ? 'text' : 'password'}
                autoComplete="current-password"
                {...register('password')}
                error={!!errors.password}
                placeholder="••••••••"
                className={cn(
                  'w-full bg-background/60 rounded-[var(--control-radius)]',
                  isAr ? 'pr-10 pl-10' : 'ps-10 pe-10'
                )}
              />
              <button
                type="button"
                aria-label={
                  showPassword
                    ? isAr
                      ? 'إخفاء كلمة المرور'
                      : 'Masquer le mot de passe'
                    : isAr
                      ? 'إظهار كلمة المرور'
                      : 'Afficher le mot de passe'
                }
                onClick={() => setShowPassword(!showPassword)}
                className={cn(
                  'absolute top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors p-1 cursor-pointer',
                  isAr ? 'left-3' : 'end-3'
                )}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {errors.password && (
              <p className="text-xs text-destructive mt-1 font-medium">{errors.password.message}</p>
            )}
          </div>
        ) : (
          <div className="p-3.5 rounded-xl bg-muted/50 border border-border space-y-3">
            <p className="text-xs text-foreground leading-relaxed">
              {isAr
                ? 'استلم رمز دخول مكون من 6 أرقام عبر بريدك الإلكتروني لتسجيل الدخول دون كلمة مرور.'
                : 'Recevez un code à usage unique (6 chiffres) par email pour vous connecter sans mot de passe.'}
            </p>
            {!otpSent ? (
              <Button
                type="button"
                isLoading={otpLoading}
                onClick={handleRequestOtp}
                className="w-full py-2.5 rounded-lg font-semibold text-xs bg-primary text-primary-foreground cursor-pointer"
              >
                {isAr ? 'إرسال رمز الدخول (OTP)' : 'Recevoir mon code par email'}
              </Button>
            ) : (
              <div className="space-y-2.5">
                <Input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={otpCode}
                  onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="000000"
                  className="text-center font-mono text-lg tracking-widest font-bold rounded-[var(--control-radius)]"
                />
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleRequestOtp}
                    disabled={otpLoading}
                    className="flex-1 text-xs font-semibold rounded-lg cursor-pointer"
                  >
                    {isAr ? 'إعادة الإرسال' : 'Renvoyer'}
                  </Button>
                  <Button
                    type="button"
                    isLoading={otpLoading}
                    onClick={handleVerifyOtp}
                    className="flex-1 text-xs font-semibold rounded-lg bg-primary text-primary-foreground cursor-pointer"
                  >
                    {isAr ? 'تأكيد ودخول' : 'Valider le code'}
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Remember Me Row */}
        <div
          className={cn(
            'p-3 rounded-lg border transition-colors flex items-center justify-between gap-2',
            rememberChecked ? 'bg-primary/5 border-primary/30' : 'bg-background/40 border-border'
          )}
        >
          <label className="flex items-center gap-2.5 cursor-pointer select-none flex-1">
            <input
              type="checkbox"
              data-testid="remember-me-checkbox"
              {...register('remember', {
                onChange: (e) => {
                  if (!e.target.checked) {
                    clearRememberedLogin()
                    setHasSavedDeviceLogin(false)
                  }
                },
              })}
              className="w-4 h-4 rounded border-border bg-transparent text-primary focus:ring-primary accent-primary cursor-pointer"
            />
            <div className="flex flex-col">
              <span className="text-xs font-semibold text-foreground flex items-center gap-1.5">
                <span>{t('remember_me')}</span>
                <span className="px-1.5 py-0.5 rounded text-[10px] font-semibold bg-muted text-muted-foreground border border-border">
                  {isAr ? '30 يوماً' : '30 jours'}
                </span>
              </span>
              <span className="text-[11px] text-muted-foreground mt-0.5">
                {rememberChecked
                  ? isAr
                    ? 'حفظ الجلسة لمدة 30 يوماً على هذا الجهاز'
                    : 'Session maintenue 30 jours sur cet appareil'
                  : isAr
                    ? 'جلسة قياسية (8 ساعات)'
                    : 'Session standard sécurisée (8 heures)'}
              </span>
            </div>
          </label>

          {hasSavedDeviceLogin && (
            <button
              type="button"
              onClick={handleForgetDevice}
              className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] font-semibold text-destructive hover:bg-destructive/10 transition-colors cursor-pointer shrink-0"
              title={isAr ? 'مسح الحساب المحفوظ' : 'Oublier cet appareil'}
            >
              <Trash2 className="w-3 h-3" />
              <span>{isAr ? 'مسح' : 'Oublier'}</span>
            </button>
          )}
          {!hasSavedDeviceLogin && rememberChecked && (
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          )}
        </div>

        {/* Institutional Bleu de Fès Submit Button */}
        <Button
          id="login-submit"
          data-testid="login-submit"
          type="submit"
          isLoading={isSubmitting}
          leadingIcon={!isSubmitting ? <LogIn className={cn('w-4 h-4 shrink-0', isAr && 'rotate-180')} /> : undefined}
          className="w-full py-3 rounded-lg font-semibold bg-[#133A72] text-white hover:bg-[#0B1F3F] dark:bg-[#214A8A] dark:hover:bg-[#2C5BA3] dark:text-white transition-colors cursor-pointer text-sm"
        >
          {isSubmitting ? t('logging_in') : t('login_button')}
        </Button>
      </form>

      {/* CNDP Legal Footer */}
      <div className="pt-3 border-t border-border text-center text-[11px] text-muted-foreground flex flex-col items-center justify-center gap-1">
        <span>{isAr ? 'منصة مؤمّنة وفق القانون 09-08' : 'Conformité CNDP — Loi n° 09-08'}</span>
        <button
          type="button"
          onClick={() => setShowCndpModal(true)}
          className="text-primary hover:underline font-semibold text-xs cursor-pointer"
          data-testid="cndp-privacy-link"
        >
          {isAr ? 'معلومات حماية البيانات الشخصية' : 'Protection des Données Personnelles'}
        </button>
      </div>

      <CndpPrivacyModal
        isOpen={showCndpModal}
        onClose={() => setShowCndpModal(false)}
        lang={i18n.language}
      />
    </div>
  )
}

function SsoProviderIcon({ providerId }: { providerId: string }) {
  if (providerId === 'google') {
    return (
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden>
        <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
        <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
        <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
        <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
      </svg>
    )
  }

  if (providerId === 'github') {
    return (
      <svg className="w-4 h-4 shrink-0 fill-current text-foreground" viewBox="0 0 24 24" aria-hidden>
        <path
          fillRule="evenodd"
          clipRule="evenodd"
          d="M12 2C6.477 2 2 6.484 2 12.017c0 4.425 2.865 8.18 6.839 9.504.5.092.682-.217.682-.483 0-.237-.008-.868-.013-1.703-2.782.605-3.369-1.343-3.369-1.343-.454-1.158-1.11-1.466-1.11-1.466-.908-.62.069-.608.069-.608 1.003.07 1.53 1.032 1.53 1.032.892 1.53 2.341 1.088 2.91.832.092-.647.35-1.088.636-1.338-2.22-.253-4.555-1.113-4.555-4.951 0-1.093.39-1.988 1.029-2.688-.103-.253-.446-1.272.098-2.65 0 0 .84-.27 2.75 1.026A9.564 9.564 0 0112 6.844c.85.004 1.705.115 2.504.337 1.909-1.296 2.747-1.027 2.747-1.027.546 1.379.202 2.398.1 2.651.64.7 1.028 1.595 1.028 2.688 0 3.848-2.339 4.695-4.566 4.943.359.309.678.92.678 1.855 0 1.338-.012 2.419-.012 2.747 0 .268.18.58.688.482A10.019 10.019 0 0022 12.017C22 6.484 17.522 2 12 2z"
        />
      </svg>
    )
  }

  if (providerId === 'microsoft') {
    return (
      <svg className="w-4 h-4 shrink-0" viewBox="0 0 23 23" aria-hidden>
        <path fill="#f25022" d="M1 1h10v10H1z" />
        <path fill="#7fba00" d="M12 1h10v10H12z" />
        <path fill="#00a4ef" d="M1 12h10v10H1z" />
        <path fill="#ffb900" d="M12 12h10v10H12z" />
      </svg>
    )
  }

  return <Shield className="w-4 h-4 shrink-0 text-primary" />
}
