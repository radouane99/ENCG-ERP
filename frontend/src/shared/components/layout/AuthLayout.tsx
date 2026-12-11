import { Outlet, Link } from 'react-router-dom'
import {
  Sun,
  Moon,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  ChevronDown,
  Check,
  GraduationCap,
  FileCheck2,
  MapPin,
} from 'lucide-react'
import { useTheme } from '@shared/components/layout/useTheme'
import { useTranslation } from 'react-i18next'
import { cn } from '@shared/lib/utils'
import { useState, useEffect, useRef } from 'react'
import { changeAppLanguage } from '@shared/lib/locale'
import {
  KhatamStar,
  ZelligeCornerWatermark,
  ZelligeFrieze,
  ZelligeHeroArt,
} from '@shared/components/layout/FassiZelligeMotifs'
import { usePublicPortal } from '@features/public/api/usePublicPortal'

export default function AuthLayout() {
  const { theme, setTheme } = useTheme()
  const { i18n } = useTranslation('auth')
  const currentTheme =
    theme === 'system'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
      : theme
  const lang = i18n.language.slice(0, 2)
  const isAr = lang === 'ar'
  const isEn = lang === 'en'
  const [langOpen, setLangOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)
  const publicPortal = usePublicPortal()
  const admissionsVisible = Boolean(publicPortal.data?.admissions_public_visible)

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setLangOpen(false)
      }
    }
    if (langOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside)
    }
  }, [langOpen])

  const changeLanguage = (code: string) => {
    void changeAppLanguage(code)
    setLangOpen(false)
  }

  const LANGUAGES = [
    { code: 'fr', label: 'Français', tag: 'FR' },
    { code: 'ar', label: 'العربية', tag: 'AR' },
    { code: 'en', label: 'English', tag: 'EN' },
  ]

  const currentLang = LANGUAGES.find((l) => l.code === lang) || LANGUAGES[0]

  const pillars = isAr
    ? [
        { icon: GraduationCap, title: 'سلك المدرسة الوطنية (S1–S10)', desc: 'تتبع المسار الجامعي، النقط والمداولات وفق نظام LMD.' },
        { icon: FileCheck2, title: 'وثائق رسمية قابلة للتحقق', desc: 'شهادات مدرسية وبيانات نقط مزودة برمز تحقق إلكتروني QR.' },
        { icon: ShieldCheck, title: 'حماية المعطيات الشخصية', desc: 'ولوج مؤمّن ومتوافق مع مقتضيات القانون 09-08 (CNDP).' },
      ]
    : isEn
      ? [
          { icon: GraduationCap, title: 'Grande École Program (S1–S10)', desc: 'Unified LMD academic tracking, grades, and deliberation records.' },
          { icon: FileCheck2, title: 'Verifiable Official Records', desc: 'Certificates and transcripts carrying a unique QR verification ID.' },
          { icon: ShieldCheck, title: 'Institutional Data Protection', desc: 'Authenticated access compliant with Moroccan Law 09-08 (CNDP).' },
        ]
      : [
          { icon: GraduationCap, title: 'Cycle Grande École (S1–S10)', desc: 'Suivi LMD, relevés de notes, emplois du temps et délibérations.' },
          { icon: FileCheck2, title: 'Actes officiels vérifiables', desc: 'Attestations et documents administratifs contrôlables par QR.' },
          { icon: ShieldCheck, title: 'Conformité CNDP — Loi 09-08', desc: 'Accès nominatif sécurisé pour étudiants, enseignants et personnels.' },
        ]

  return (
    <div
      dir={isAr ? 'rtl' : 'ltr'}
      className="min-h-screen flex flex-col lg:flex-row relative overflow-hidden zellige-canvas text-foreground font-sans"
    >
      {/* ── Left Institutional Panel — Campus ENCG Fès & Fassi 12-Point Strapwork ── */}
      <aside className="hidden lg:flex lg:w-[48%] xl:w-[50%] relative flex-col justify-between overflow-hidden border-e border-border bg-[#0B1F3F]">
        {/* Crown Fassi Zellij Frieze */}
        <ZelligeFrieze height={6} className="relative z-20" />

        {/* Campus photo veiled in deep Bleu de Fès */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: `linear-gradient(160deg, rgba(11, 31, 63, 0.84) 0%, rgba(15, 42, 86, 0.88) 48%, rgba(7, 18, 36, 0.96) 100%), url('/login-bg.png')`,
          }}
        />

        {/* Interlocking 12-Point Fassi Zellij Geometric Strapwork Overlay */}
        <div
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none"
          style={{
            backgroundImage: 'var(--zellige-strapwork-navy)',
            backgroundSize: '120px 120px',
          }}
        />

        <ZelligeCornerWatermark side="end" inverted />

        <div className="relative z-10 flex flex-1 flex-col justify-between p-10 xl:p-14">
          {/* Official Crest & University Identity */}
          <div className="flex items-center gap-4">
            <Link
              to="/"
              className="rounded-lg px-2.5 py-1.5 shadow-sm border border-white/15 shrink-0"
              style={{ backgroundColor: '#ffffff' }}
              aria-label="ENCG Fès — Accueil"
            >
              <img src="/logo-encg.png" alt="ENCG Fès" className="h-11 w-auto object-contain" />
            </Link>
            <div className="min-w-0">
              <p className="text-white font-bold text-base leading-snug">
                {isAr ? 'المدرسة الوطنية للتجارة والتسيير بفاس' : 'ENCG Fès'}
              </p>
              <p className="text-white/75 text-xs mt-0.5 leading-snug">
                {isAr
                  ? 'جامعة سيدي محمد بن عبد الله — فاس'
                  : isEn
                    ? 'Sidi Mohamed Ben Abdellah University — Fes'
                    : 'Université Sidi Mohamed Ben Abdellah — Fès'}
              </p>
            </div>
          </div>

          {/* Institutional Presentation */}
          <div className="my-auto py-8 max-w-lg space-y-6">
            <div className="inline-flex items-center gap-2 text-[#DFA642] text-xs font-bold uppercase tracking-widest">
              <KhatamStar className="h-3.5 w-3.5 shrink-0" />
              <span>
                {isAr
                  ? 'البوابة الرقمية الرسمية · فاس'
                  : isEn
                    ? 'Official Academic Portal · Fes'
                    : 'Portail Numérique Officiel · Fès'}
              </span>
            </div>

            <div className="space-y-3">
              <h1
                className="text-white erp-page-title"
                style={{ fontFamily: 'var(--font-academic)', fontSize: 'clamp(1.85rem, 2.5vw, 2.35rem)', lineHeight: 1.18 }}
              >
                {isAr
                  ? 'فضاء موحّد للشؤون الدراسية، التدريس والتدبير الجامعي.'
                  : isEn
                    ? 'A unified environment for academic records, teaching, and governance.'
                    : 'Espace unifié de scolarité, d’enseignement et de gestion académique.'}
              </h1>

              <p className="text-white/80 text-sm leading-relaxed">
                {isAr
                  ? 'بوابة المدرسة الوطنية للتجارة والتسيير بفاس المخصصة للطلبة والأساتذة والأطر الإدارية لتدبير المسار الجامعي والوثائق الرسمية.'
                  : isEn
                    ? 'Dedicated to students, faculty, and administrative staff of the National School of Business and Management of Fes.'
                    : 'Plateforme institutionnelle de l’École Nationale de Commerce et de Gestion de Fès dédiée aux étudiants, au corps enseignant et à l’administration.'}
              </p>
            </div>

            {/* Structured Institutional Pillars */}
            <div className="divide-y divide-white/12 border-y border-white/12">
              {pillars.map(({ icon: Icon, title, desc }) => (
                <div key={title} className="flex items-start gap-3.5 py-3.5">
                  <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/8 text-[#DFA642]">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <p className="text-xs font-bold text-white">{title}</p>
                    <p className="text-xs text-white/70 mt-0.5 leading-relaxed">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Institutional Address Footer */}
          <div className="flex items-center justify-between gap-4 border-t border-white/12 pt-5 text-xs text-white/70">
            <span className="inline-flex items-center gap-2">
              <MapPin className="h-3.5 w-3.5 text-[#DFA642] shrink-0" />
              <span>
                {isAr
                  ? 'طريق إيموزار، ص.ب A81 — فاس · المملكة المغربية'
                  : 'Route d’Immouzer, B.P. A81 — Fès · Royaume du Maroc'}
              </span>
            </span>
          </div>
        </div>
      </aside>

      {/* ── Right Panel — Warm Fès Ivory Canvas with Zellij Rosettes & Auth Card ── */}
      <div className="flex-1 flex flex-col justify-between p-5 sm:p-8 lg:p-10 relative z-10 min-h-screen lg:min-h-0 overflow-hidden">
        {/* Subtle Fassi Zellij ceramic rosettes in corner */}
        <ZelligeHeroArt isRTL={isAr} subtle />

        {/* Top Utility Bar */}
        <div className="relative z-20 flex items-center justify-between gap-2 w-full max-w-lg mx-auto">
          <div className="flex items-center gap-2">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground hover:text-foreground transition-colors px-2.5 py-2 rounded-lg hover:bg-card/80"
            >
              <ArrowLeft className={cn('w-3.5 h-3.5', isAr && 'rotate-180')} />
              <span>{isAr ? 'الرئيسية' : isEn ? 'Home' : 'Accueil'}</span>
            </Link>

            {admissionsVisible && (
              <Link
                to="/inscription"
                className="hidden sm:inline-flex items-center gap-1.5 text-xs font-semibold text-primary bg-card/90 hover:bg-muted border border-border px-3 py-2 rounded-lg shadow-sm transition-colors"
              >
                <span>{isAr ? 'التسجيل TAFEM' : isEn ? 'Admissions' : 'Admissions TAFEM'}</span>
                <ArrowRight className={cn('w-3.5 h-3.5', isAr && 'rotate-180')} />
              </Link>
            )}
          </div>

          <div className="flex items-center gap-2">
            {/* Language Selector */}
            <div ref={dropdownRef} className="relative z-50">
              <button
                type="button"
                onClick={() => setLangOpen((prev) => !prev)}
                className="flex items-center gap-2 bg-card hover:bg-muted border border-border rounded-lg px-3 py-2 text-xs font-semibold text-foreground shadow-sm transition-colors cursor-pointer"
              >
                <span className="font-mono text-[11px] font-bold text-primary">{currentLang.tag}</span>
                <span>{currentLang.label}</span>
                <ChevronDown
                  className={cn(
                    'w-3.5 h-3.5 text-muted-foreground transition-transform duration-200',
                    langOpen && 'rotate-180'
                  )}
                />
              </button>

              {langOpen && (
                <div className="absolute end-0 mt-1.5 w-40 bg-card border border-border shadow-sm rounded-xl p-1 z-50 space-y-0.5">
                  {LANGUAGES.map((item) => (
                    <button
                      key={item.code}
                      type="button"
                      onMouseDown={(e) => {
                        e.preventDefault()
                        changeLanguage(item.code)
                      }}
                      onClick={() => {
                        changeLanguage(item.code)
                      }}
                      className={cn(
                        'w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer',
                        lang === item.code
                          ? 'bg-primary/10 text-primary'
                          : 'hover:bg-muted text-foreground'
                      )}
                    >
                      <span className="flex items-center gap-2">
                        <span className="font-mono text-[10px] opacity-75">{item.tag}</span>
                        <span>{item.label}</span>
                      </span>
                      {lang === item.code && <Check className="w-3.5 h-3.5 text-primary" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Theme Toggle */}
            <button
              type="button"
              onClick={() => setTheme(currentTheme === 'dark' ? 'light' : 'dark')}
              className="p-2 rounded-lg border border-border bg-card hover:bg-muted text-muted-foreground hover:text-foreground transition-colors shadow-sm cursor-pointer"
              aria-label={currentTheme === 'dark' ? 'Activer le mode clair' : 'Activer le mode sombre'}
              title={currentTheme === 'dark' ? 'Mode clair' : 'Mode sombre'}
            >
              {currentTheme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {/* Center Auth Card */}
        <div className="relative z-10 w-full max-w-md mx-auto my-auto py-6">
          {/* Mobile Institutional Header */}
          <div className="flex items-center justify-center gap-3 mb-5 lg:hidden">
            <Link
              to="/"
              className="p-2 rounded-lg border border-border shadow-sm flex items-center justify-center"
              style={{ backgroundColor: '#ffffff' }}
            >
              <img src="/logo-encg.png" alt="ENCG Fès" className="h-9 w-auto object-contain" />
            </Link>
            <div>
              <p className="text-foreground font-bold text-base leading-tight">ENCG Fès</p>
              <p className="text-muted-foreground text-xs">
                {isAr ? 'جامعة سيدي محمد بن عبد الله — فاس' : 'Université Sidi Mohamed Ben Abdellah'}
              </p>
            </div>
          </div>

          {/* Institutional Form Card crowned with Fassi Zellij Frieze */}
          <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
            <ZelligeFrieze height={6} />
            <div className="p-7 sm:p-8">
              <Outlet />
            </div>
          </div>
        </div>

        {/* Institutional Legal Footer */}
        <div className="relative z-10 text-center text-[11px] font-medium text-muted-foreground mt-4">
          {isAr
            ? '© 2026 المدرسة الوطنية للتجارة والتسيير بفاس — جامعة سيدي محمد بن عبد الله'
            : '© 2026 ENCG Fès — Université Sidi Mohamed Ben Abdellah · Tous droits réservés'}
        </div>
      </div>
    </div>
  )
}
