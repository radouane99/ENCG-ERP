import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  ArrowRight,
  ArrowUp,
  ArrowUpRight,
  Award,
  BookOpen,
  Briefcase,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  FileCheck2,
  GraduationCap,
  Landmark,
  Megaphone,
  Pause,
  Pin,
  Play,
  QrCode,
  Stamp,
  Users,
} from 'lucide-react'
import { cn } from '@shared/lib/utils'
import { KhatamStar, ZelligeCornerWatermark, ZelligeFrieze } from './FassiZelligeMotifs'
import type { PortalAnnouncement } from '../api/usePublicPortal'

type Lang = 'fr' | 'en' | 'ar'

/* ── Scroll-reveal hook (respects prefers-reduced-motion) ────────────── */
function useRevealOnScroll<T extends HTMLElement>() {
  const ref = useRef<T | null>(null)
  const [visible, setVisible] = useState(false)

  useEffect(() => {
    const node = ref.current
    if (!node) return
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setVisible(true)
      return
    }
    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true)
      return
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true)
          observer.disconnect()
        }
      },
      { threshold: 0.14 }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [])

  return { ref, visible }
}

/* ── 0. Top Reading Progress Bar + Floating Back-to-Top Button ───────── */
export function ScrollProgressAndTopButton({ lang }: { lang: Lang }) {
  const [progress, setProgress] = useState(0)
  const [showTop, setShowTop] = useState(false)

  useEffect(() => {
    const onScroll = () => {
      const scrollTop = window.scrollY
      const docHeight = document.documentElement.scrollHeight - window.innerHeight
      setProgress(docHeight > 0 ? Math.min(100, Math.round((scrollTop / docHeight) * 100)) : 0)
      setShowTop(scrollTop > 420)
    }
    onScroll()
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const label = lang === 'ar' ? 'العودة إلى الأعلى' : lang === 'en' ? 'Back to top' : 'Retour en haut'

  return (
    <>
      <div
        aria-hidden="true"
        className="fixed inset-x-0 top-0 z-[60] h-[3px] bg-transparent pointer-events-none"
      >
        <div
          className="h-full transition-[width] duration-150 ease-out"
          style={{
            width: `${progress}%`,
            background: 'linear-gradient(90deg, #133A72 0%, #2A7B76 50%, #DFA642 100%)',
          }}
        />
      </div>

      {showTop && (
        <button
          type="button"
          aria-label={label}
          title={label}
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          className="fixed bottom-24 end-5 z-40 flex h-11 w-11 items-center justify-center rounded-xl border border-[#DFA642]/50 bg-[#0B1F3F] text-[#DFA642] shadow-lg transition-all hover:bg-[#133A72] hover:-translate-y-0.5 cursor-pointer"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}
    </>
  )
}

/* ── 1. Official ENCG Fès Flash Info Ticker Bar ──────────────────────── */
const TICKER_ITEMS: Record<Lang, { badge: string; items: { label: string; href: string }[] }> = {
  fr: {
    badge: 'Avis Officiels',
    items: [
      { label: '04/12/2026 · Avis aux étudiants Nouveaux Bacheliers (Bac 2026) boursiers', href: '#avis-officiels' },
      { label: '03/12/2026 · Emploi du temps du Master MCFO (Temps Aménagé) — Semestre 1 publié', href: '/login' },
      { label: 'Planning annuel des enseignements et des évaluations 2026–2027 disponible', href: '#avis-officiels' },
      { label: 'Formation Initiale ENCG Fès : 9 filières opérationnelles (Finance, CAC, BA, MRH, PSCM, MAC, MD, CI)', href: '#formations' },
      { label: '6e Colloque International ENCG Fès (Avril 2027) — Recherche et pratiques managériales innovantes à l’ère de l’IA', href: '#avis-officiels' },
    ],
  },
  en: {
    badge: 'Official Notices',
    items: [
      { label: '04/12/2026 · Official notice for newly admitted Bac 2026 scholarship students', href: '#avis-officiels' },
      { label: '03/12/2026 · Executive Master MCFO Semester 1 timetable now published', href: '/login' },
      { label: '2026–2027 Annual Teaching and Assessment Schedule available online', href: '#avis-officiels' },
      { label: 'ENCG Fes Initial Training: 9 active tracks (Finance, CAC, BA, MRH, PSCM, MAC, MD, CI)', href: '#formations' },
      { label: '6th ENCG Fes International Colloquium (April 2027) — Innovative Management & AI', href: '#avis-officiels' },
    ],
  },
  ar: {
    badge: 'إعلانات رسمية',
    items: [
      { label: '04/12/2026 · إعلان هام للطلبة الجدد الحاصلين على بكالوريا 2026 المستفيدين من المنحة', href: '#avis-officiels' },
      { label: '03/12/2026 · نشر استعمال الزمن لماستر التدبير المحاسبي والمالي للمنظمات (التوقيت الميسر) — الفصل 1', href: '/login' },
      { label: 'البرنامج السنوي للدروس والامتحانات برسم السنة الجامعية 2026–2027 متاح الآن', href: '#avis-officiels' },
      { label: 'التكوين الأساسي بـ ENCG فاس : 9 مسالك معتمدة (المالية، التدقيق، الإدارة، الموارد البشرية، اللوجستيك، التسويق والتجارة الدولية)', href: '#formations' },
      { label: 'النسخة 6 للملتقى الدولي لـ ENCG فاس (أبريل 2027) حول البحث والممارسات التدبيرية المبتكرة في عصر الذكاء الاصطناعي', href: '#avis-officiels' },
    ],
  },
}

export function FlashInfoTicker({
  lang,
  announcements,
}: {
  lang: Lang
  announcements?: PortalAnnouncement[]
}) {
  const data = TICKER_ITEMS[lang]
  const liveItems =
    Array.isArray(announcements) && announcements.length > 0
      ? announcements.map((item) => {
          const title = lang === 'ar' && item.title_ar ? item.title_ar : item.title
          const prefix = item.starts_on ? `${item.starts_on} · ` : ''
          return { label: `${prefix}${title}`, href: '#avis-officiels' }
        })
      : data.items
  const loopItems = [...liveItems, ...liveItems]

  return (
    <div
      className="border-b border-[var(--portal-line)] bg-[#F1ECE2] dark:bg-[#0D1A2E]"
      role="region"
      aria-label={data.badge}
    >
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 sm:px-6 py-2">
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded bg-[#A31F24] px-2.5 py-1 text-[10.5px] font-bold uppercase tracking-[0.08em] text-white">
          <Megaphone className="h-3 w-3 text-[#DFA642]" />
          <span>{data.badge}</span>
        </span>

        <div className="portal-ticker-viewport min-w-0 flex-1">
          <div className="portal-ticker-track">
            {loopItems.map((item, idx) =>
              item.href.startsWith('#') ? (
                <a
                  key={idx}
                  href={item.href}
                  className="inline-flex items-center gap-2 text-xs font-medium text-[var(--portal-ink)] hover:text-[#133A72] dark:hover:text-[#DFA642] transition-colors whitespace-nowrap"
                >
                  <KhatamStar size={9} className="text-[#C88A1B] shrink-0" />
                  <span>{item.label}</span>
                </a>
              ) : (
                <Link
                  key={idx}
                  to={item.href}
                  className="inline-flex items-center gap-2 text-xs font-medium text-[var(--portal-ink)] hover:text-[#133A72] dark:hover:text-[#DFA642] transition-colors whitespace-nowrap"
                >
                  <KhatamStar size={9} className="text-[#C88A1B] shrink-0" />
                  <span>{item.label}</span>
                </Link>
              )
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

/* ── 2. Interactive Institutional Hero Campus Slider ─────────────────── */
const HERO_SLIDES: Record<
  Lang,
  { tag: string; title: string; subtitle: string; image: string; badge: string; stat: string }[]
> = {
  fr: [
    {
      tag: 'Fondée en 2007 · USMBA Fès',
      title: 'Campus ENCG Fès — Route d’Immouzer',
      subtitle: '1 900+ étudiants · 3 500+ lauréats · 19 nationalités',
      image: '/login-bg.png',
      badge: 'USMBA · Fès',
      stat: '14 promotions',
    },
    {
      tag: 'Formation Initiale & Continue',
      title: '9 Filières ENCG & 9 Masters d’Université',
      subtitle: 'Finance, CAC, BA, MRH, PSCM, MAC, Marketing Digital & CI',
      image: '/campus-formations.jpg',
      badge: 'Bac+5 · LMD',
      stat: '9 filières · 9 DU',
    },
    {
      tag: 'Recherche & Doctorat',
      title: 'Formation Doctorale & Laboratoire LAREMEF',
      subtitle: '313 doctorants · 55 professeurs · 6e Colloque Avril 2027',
      image: '/campus-recherche.jpg',
      badge: 'CEDoc · LAREMEF',
      stat: '313 doctorants',
    },
  ],
  en: [
    {
      tag: 'Founded in 2007 · USMBA Fes',
      title: 'ENCG Fes Campus — Route d’Immouzer',
      subtitle: '1,900+ students · 3,500+ alumni · 19 nationalities',
      image: '/login-bg.png',
      badge: 'USMBA · Fes',
      stat: '14 cohorts',
    },
    {
      tag: 'Initial & Continuing Education',
      title: '9 ENCG Majors & 9 University Masters',
      subtitle: 'Finance, CAC, BA, MRH, PSCM, MAC, Digital Marketing & CI',
      image: '/campus-formations.jpg',
      badge: '5-Year · LMD',
      stat: '9 tracks · 9 Masters',
    },
    {
      tag: 'Research & Doctoral School',
      title: 'Doctoral Program & LAREMEF Research Lab',
      subtitle: '313 doctoral candidates · 55 faculty · 6th Colloquium 2027',
      image: '/campus-recherche.jpg',
      badge: 'CEDoc · LAREMEF',
      stat: '313 PhD researchers',
    },
  ],
  ar: [
    {
      tag: 'تأسست سنة 2007 · جامعة USMBA فاس',
      title: 'المدرسة الوطنية للتجارة والتسيير بفاس',
      subtitle: '+1900 طالب · +3500 خريج · 19 جنسية',
      image: '/login-bg.png',
      badge: 'USMBA · فاس',
      stat: '14 فوجاً',
    },
    {
      tag: 'التكوين الأساسي والمستمر',
      title: '9 مسالك أساسية و9 ماسترات جامعية',
      subtitle: 'المالية، التدقيق، إدارة الأعمال، الموارد البشرية، اللوجستيك والتسويق',
      image: '/campus-formations.jpg',
      badge: 'باك+5 · LMD',
      stat: '9 مسالك · 9 ماسترات',
    },
    {
      tag: 'البحث العلمي والدكتوراه',
      title: 'التكوين في الدكتوراه ومختبر LAREMEF',
      subtitle: '313 باحثاً في سلك الدكتوراه · 55 أستاذاً · الملتقى الدولي 2027',
      image: '/campus-recherche.jpg',
      badge: 'CEDoc · LAREMEF',
      stat: '313 باحثاً',
    },
  ],
}

export function HeroCampusSlider({ lang, isRTL }: { lang: Lang; isRTL: boolean }) {
  const slides = HERO_SLIDES[lang]
  const [index, setIndex] = useState(0)
  const [hovered, setHovered] = useState(false)
  const [manualPaused, setManualPaused] = useState(false)
  const [cycleKey, setCycleKey] = useState(0)
  const pointerStartX = useRef<number | null>(null)

  const paused = hovered || manualPaused

  const goTo = (nextIdx: number) => {
    const normalized = ((nextIdx % slides.length) + slides.length) % slides.length
    setIndex(normalized)
    setCycleKey((k) => k + 1)
  }

  const current = slides[index]
  const slideCounter = `0${index + 1} / 0${slides.length}`
  const playPauseLabel = manualPaused
    ? lang === 'ar'
      ? 'تشغيل العرض التلقائي'
      : lang === 'en'
        ? 'Resume slideshow'
        : 'Reprendre le diaporama'
    : lang === 'ar'
      ? 'إيقاف العرض التلقائي مؤقتاً'
      : lang === 'en'
        ? 'Pause slideshow'
        : 'Mettre en pause le diaporama'

  return (
    <div
      className="relative aspect-[16/10] w-full overflow-hidden bg-[#0B1F3F] select-none group"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onPointerDown={(e) => {
        pointerStartX.current = e.clientX
      }}
      onPointerUp={(e) => {
        if (pointerStartX.current === null) return
        const delta = e.clientX - pointerStartX.current
        pointerStartX.current = null
        if (Math.abs(delta) < 42) return
        const forward = isRTL ? delta > 0 : delta < 0
        goTo(forward ? index + 1 : index - 1)
      }}
    >
      {/* Stacked multi-layer scenes for buttery crossfade + directional Ken Burns */}
      {slides.map((slide, i) => {
        const active = i === index
        const kbClass =
          i === 0 ? 'portal-slide-kb-0' : i === 1 ? 'portal-slide-kb-1' : 'portal-slide-kb-2'
        return (
          <div
            key={slide.image}
            aria-hidden={!active}
            className={cn(
              'absolute inset-0 transition-opacity duration-[900ms] ease-in-out',
              active ? 'opacity-100 z-[1]' : 'opacity-0 z-0 pointer-events-none'
            )}
          >
            <img
              key={active ? `${i}-${cycleKey}` : `${i}-idle`}
              src={slide.image}
              alt={slide.title}
              className={cn(
                'h-full w-full object-cover object-center will-change-transform',
                active && kbClass,
                paused && 'portal-slide-paused'
              )}
            />
          </div>
        )
      })}

      {/* Editorial deep navy gradient veil */}
      <div className="pointer-events-none absolute inset-0 z-[2] bg-gradient-to-t from-[#081730]/95 via-[#0B1F3F]/42 to-[#0B1F3F]/22" />

      {/* Subtle architectural golden light sweep on each slide change */}
      <div
        key={`sheen-${cycleKey}`}
        aria-hidden="true"
        className="portal-slide-sheen pointer-events-none absolute inset-y-0 left-0 z-[3] w-1/3 bg-gradient-to-r from-transparent via-[#DFA642]/30 to-transparent"
      />

      {/* Top badge, slide counter & controls */}
      <div className="absolute inset-x-4 top-3.5 z-[4] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <span
            key={`badge-${cycleKey}`}
            className="portal-caption-enter-1 inline-flex items-center gap-1.5 rounded bg-[#0B1F3F]/85 backdrop-blur-sm border border-[#DFA642]/35 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-[0.08em] text-[#DFA642] shadow-sm"
          >
            <KhatamStar size={10} className="text-[#DFA642]" />
            {current.badge}
          </span>
          <span className="hidden sm:inline-flex items-center rounded bg-[#0B1F3F]/75 backdrop-blur-sm border border-white/15 px-2 py-1 font-mono text-[10px] font-semibold text-white/90">
            {current.stat}
          </span>
        </div>

        <div className="flex items-center gap-1">
          <span
            dir="ltr"
            className="hidden sm:inline-flex items-center rounded bg-[#0B1F3F]/75 backdrop-blur-sm border border-white/15 px-2 py-1 font-mono text-[10px] text-white/85 me-0.5"
          >
            {slideCounter}
          </span>
          <button
            type="button"
            aria-label={playPauseLabel}
            title={playPauseLabel}
            onClick={() => setManualPaused((p) => !p)}
            className="flex h-7 w-7 items-center justify-center rounded bg-[#0B1F3F]/80 text-[#DFA642] hover:bg-[#0B1F3F] border border-white/15 transition-colors cursor-pointer"
          >
            {manualPaused ? <Play className="h-3 w-3" /> : <Pause className="h-3 w-3" />}
          </button>
          <button
            type="button"
            aria-label="Slide précédent"
            onClick={() => goTo(index - 1)}
            className="flex h-7 w-7 items-center justify-center rounded bg-[#0B1F3F]/80 text-white/90 hover:bg-[#0B1F3F] border border-white/15 transition-colors cursor-pointer"
          >
            <ChevronLeft className={cn('h-3.5 w-3.5', isRTL && 'rotate-180')} />
          </button>
          <button
            type="button"
            aria-label="Slide suivant"
            onClick={() => goTo(index + 1)}
            className="flex h-7 w-7 items-center justify-center rounded bg-[#0B1F3F]/80 text-white/90 hover:bg-[#0B1F3F] border border-white/15 transition-colors cursor-pointer"
          >
            <ChevronRight className={cn('h-3.5 w-3.5', isRTL && 'rotate-180')} />
          </button>
        </div>
      </div>

      {/* Bottom staggered editorial caption + live animated progress bars */}
      <div className="absolute inset-x-0 bottom-0 z-[4] px-5 pb-4 pt-12 text-white">
        <div key={`caption-${index}-${cycleKey}`}>
          <div className="portal-caption-enter-1 text-[10.5px] font-semibold uppercase tracking-[0.09em] text-[#DFA642]">
            {current.tag}
          </div>
          <div className="portal-caption-enter-2 mt-0.5 text-sm sm:text-[15.5px] font-semibold leading-snug portal-serif">
            {current.title}
          </div>
          <div className="portal-caption-enter-3 mt-0.5 text-xs text-slate-200/90 truncate">
            {current.subtitle}
          </div>
        </div>

        {/* Live progress bar tracks */}
        <div className="mt-3.5 grid grid-cols-3 gap-2">
          {slides.map((slide, i) => {
            const isActive = i === index
            const isPast = i < index
            return (
              <button
                key={slide.badge}
                type="button"
                aria-label={`${i + 1}. ${slide.title}`}
                onClick={() => goTo(i)}
                className="group/bar py-1 cursor-pointer text-start"
              >
                <div className="h-[3px] w-full overflow-hidden rounded-full bg-white/25 transition-colors group-hover/bar:bg-white/40">
                  {isActive ? (
                    <div
                      key={`progress-${index}-${cycleKey}`}
                      onAnimationEnd={() => goTo(index + 1)}
                      className={cn(
                        'portal-slide-progress-fill h-full w-full rounded-full bg-[#DFA642]',
                        paused && 'portal-slide-paused'
                      )}
                    />
                  ) : (
                    <div
                      className={cn(
                        'h-full rounded-full transition-all duration-300',
                        isPast ? 'w-full bg-[#DFA642]/70' : 'w-0 bg-transparent'
                      )}
                    />
                  )}
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

/* ── 3. USMBA Plateformes & E-Services Ribbon (Razor-Aligned Baselines) ─ */
const ESERVICES: Record<
  Lang,
  { kicker: string; heading: string; tiles: { title: string; sub: string; to: string; icon: typeof GraduationCap }[] }
> = {
  fr: {
    kicker: 'Plateformes & E-Services ENCG Fès',
    heading: 'Accès rapide aux plateformes numériques de l’établissement',
    tiles: [
      { title: 'Espace Étudiant', sub: 'Notes, LMD & emploi du temps', to: '/login', icon: GraduationCap },
      { title: 'Classroom & LMS', sub: 'Cours, supports PDF & devoirs', to: '/login', icon: BookOpen },
      { title: 'Guichet Documents', sub: 'Attestations & relevés officiels', to: '/login', icon: Stamp },
      { title: 'Stages & Carrières', sub: 'Offres PFE/PFA & conventions', to: '/login', icon: Briefcase },
      { title: 'Admissions TAFEM', sub: 'Dépôt de dossier & suivi rang', to: '/inscription', icon: FileCheck2 },
      { title: 'Vérification QR', sub: 'Authentifier un acte ENCG', to: '/verify', icon: QrCode },
    ],
  },
  en: {
    kicker: 'ENCG Fes Platforms & E-Services',
    heading: 'Quick access to institutional digital platforms',
    tiles: [
      { title: 'Student Portal', sub: 'Grades, LMD & timetables', to: '/login', icon: GraduationCap },
      { title: 'Classroom & LMS', sub: 'Courses, PDFs & assignments', to: '/login', icon: BookOpen },
      { title: 'Digital Desk', sub: 'Official certificates & transcripts', to: '/login', icon: Stamp },
      { title: 'Careers & Internships', sub: 'PFE/PFA offers & conventions', to: '/login', icon: Briefcase },
      { title: 'TAFEM Admissions', sub: 'Application file & rank tracking', to: '/inscription', icon: FileCheck2 },
      { title: 'QR Verification', sub: 'Authenticate an ENCG record', to: '/verify', icon: QrCode },
    ],
  },
  ar: {
    kicker: 'المنصات والخدمات الرقمية — ENCG فاس',
    heading: 'الولوج السريع إلى المنصات الرقمية للمدرسة الوطنية للتجارة والتسيير بفاس',
    tiles: [
      { title: 'فضاء الطالب', sub: 'النقط، مسار LMD وجدول الأوقات', to: '/login', icon: GraduationCap },
      { title: 'المنصة التعليمية LMS', sub: 'الدروس، المحاضرات والتمارين', to: '/login', icon: BookOpen },
      { title: 'الشباك الإلكتروني', sub: 'الشواهد وكشوف النقط الموقعة', to: '/login', icon: Stamp },
      { title: 'التداريب والمهن', sub: 'عروض PFE/PFA واتفاقيات التدريب', to: '/login', icon: Briefcase },
      { title: 'الترشيح TAFEM', sub: 'إيداع الملف وتتبع الترتيب', to: '/inscription', icon: FileCheck2 },
      { title: 'التحقق عبر QR', sub: 'التأكد من صحة الوثائق الرسمية', to: '/verify', icon: QrCode },
    ],
  },
}

const ESERVICES_TIMETABLE_TILE: Record<
  Lang,
  { title: string; sub: string; to: string; icon: typeof GraduationCap }
> = {
  fr: { title: 'Emplois du Temps', sub: 'Sections CM & sous-groupes TD', to: '/login', icon: CalendarDays },
  en: { title: 'Timetables', sub: 'Lecture sections & TD sub-groups', to: '/login', icon: CalendarDays },
  ar: { title: 'استعمالات الزمن', sub: 'أفواج المحاضرات ومجموعات TD', to: '/login', icon: CalendarDays },
}

export function UsmbaEservicesStrip({
  lang,
  isRTL,
  admissionsVisible = false,
}: {
  lang: Lang
  isRTL: boolean
  admissionsVisible?: boolean
}) {
  const { ref, visible } = useRevealOnScroll<HTMLElement>()
  const content = ESERVICES[lang]
  const tiles = content.tiles.map((tile) =>
    !admissionsVisible && tile.to === '/inscription' ? ESERVICES_TIMETABLE_TILE[lang] : tile
  )

  return (
    <section
      ref={ref}
      data-visible={visible}
      className="portal-reveal border-b border-[var(--portal-line)] bg-[var(--portal-surface-bg)] py-10"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="mb-6">
          <p className="portal-kicker">{content.kicker}</p>
          <h2 className="mt-2 portal-serif text-xl sm:text-2xl font-semibold text-[var(--portal-ink)]">
            {content.heading}
          </h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3.5">
          {tiles.map((tile) => {
            const Icon = tile.icon
            const cardInner = (
              <>
                <div className="flex items-start justify-between gap-2">
                  <span className="portal-icon !h-9 !w-9">
                    <Icon className="h-4 w-4" />
                  </span>
                  <ArrowUpRight
                    className={cn(
                      'h-4 w-4 text-[var(--portal-ink-muted)] transition-transform duration-200 group-hover:text-[var(--portal-crimson)]',
                      isRTL ? '-scale-x-100 group-hover:-translate-x-0.5' : 'group-hover:translate-x-0.5'
                    )}
                  />
                </div>
                <div className="mt-4">
                  <div className="text-sm font-semibold text-[var(--portal-ink)] group-hover:text-[#133A72] dark:group-hover:text-white transition-colors leading-snug">
                    {tile.title}
                  </div>
                  <p className="mt-1 text-xs leading-5 text-[var(--portal-ink-muted)]">{tile.sub}</p>
                </div>
              </>
            )

            const className =
              'group portal-card-lift flex flex-col rounded-xl border border-[var(--portal-line)] bg-[var(--portal-surface-bg)] p-4'

            return tile.to.startsWith('#') ? (
              <a key={tile.title} href={tile.to} className={className}>
                {cardInner}
              </a>
            ) : (
              <Link key={tile.title} to={tile.to} className={className}>
                {cardInner}
              </Link>
            )
          })}
        </div>
      </div>
    </section>
  )
}

/* ── 4. Official Notices & Actualités Grid (Real ENCG Fès 2026–2027) ─── */
const FALLBACK_NOTICES: Record<
  Lang,
  {
    kicker: string
    heading: string
    pinnedLabel: string
    detailsLabel: string
    items: {
      id: string
      category: string
      accent: 'teal' | 'ochre' | 'navy'
      pinned?: boolean
      date: string
      title: string
      body: string
      href: string
    }[]
  }
> = {
  fr: {
    kicker: 'Annonces & Actualités · ENCG Fès',
    heading: 'Avis officiels et actualités de l’établissement',
    pinnedLabel: 'Nouveau',
    detailsLabel: 'Consulter',
    items: [
      {
        id: 'notice-bourses-2026',
        category: 'Avis aux Étudiants',
        accent: 'ochre',
        pinned: true,
        date: '04/12/2026',
        title: 'Avis aux étudiants Nouveaux Bacheliers (Bac 2026) boursiers',
        body: 'Les nouveaux bacheliers boursiers inscrits en 1re année des Années Préparatoires sont invités à vérifier leur situation administrative et les pièces de bourse sur le portail.',
        href: '/login',
      },
      {
        id: 'notice-mcfo-edt',
        category: 'Formation Continue & TA',
        accent: 'teal',
        pinned: true,
        date: '03/12/2026',
        title: 'Emploi du temps Master MCFO (Temps Aménagé) — Semestre 1',
        body: 'Le planning actualisé de décembre 2026 du Master Management Comptable et Financier des Organisations (TA) ainsi que les emplois du temps S1–S10 sont disponibles.',
        href: '/login',
      },
      {
        id: 'notice-planning-colloque',
        category: 'Calendrier & Recherche',
        accent: 'navy',
        date: '29/10/2026 · Avril 2027',
        title: 'Planning annuel 2026–2027 & 6e Colloque International LAREMEF',
        body: 'Consultez le calendrier annuel des enseignements et évaluations 2026–2027 ainsi que l’appel à communications de la 6e édition du Colloque International sur le management innovant à l’ère de l’IA.',
        href: '#formations',
      },
    ],
  },
  en: {
    kicker: 'News & Official Notices · ENCG Fes',
    heading: 'Official notices and institutional announcements',
    pinnedLabel: 'New',
    detailsLabel: 'View details',
    items: [
      {
        id: 'notice-bourses-2026',
        category: 'Student Notice',
        accent: 'ochre',
        pinned: true,
        date: '04/12/2026',
        title: 'Important notice for newly admitted Bac 2026 scholarship students',
        body: 'First-year preparatory students receiving state scholarships are invited to verify their enrollment file and scholarship records on the portal.',
        href: '/login',
      },
      {
        id: 'notice-mcfo-edt',
        category: 'Continuing Education',
        accent: 'teal',
        pinned: true,
        date: '03/12/2026',
        title: 'Master MCFO (Executive Track) Semester 1 Timetable',
        body: 'Updated December 2026 schedules for the Executive Master in Accounting & Financial Management as well as initial S1–S10 timetables are live.',
        href: '/login',
      },
      {
        id: 'notice-planning-colloque',
        category: 'Calendar & Research',
        accent: 'navy',
        date: '29/10/2026 · April 2027',
        title: '2026–2027 Academic Schedule & 6th International Colloquium',
        body: 'Review the annual 2026–2027 teaching and exam calendar alongside the 6th ENCG Fes International Colloquium on innovative management in the AI era.',
        href: '#formations',
      },
    ],
  },
  ar: {
    kicker: 'الإعلانات والمستجدات · ENCG فاس',
    heading: 'الإعلانات الرسمية ومستجدات المؤسسة',
    pinnedLabel: 'جديد',
    detailsLabel: 'التفاصيل',
    items: [
      {
        id: 'notice-bourses-2026',
        category: 'إعلان للطلبة',
        accent: 'ochre',
        pinned: true,
        date: '04/12/2026',
        title: 'إعلان هام للطلبة الجدد (بكالوريا 2026) المستفيدين من المنحة',
        body: 'يُدعى الطلبة الجدد المسجلون بالسنة الأولى من السنتين التحضيريتين والمستفيدون من المنحة إلى التحقق من وضعيتهم الإدارية عبر البوابة الرقمية.',
        href: '/login',
      },
      {
        id: 'notice-mcfo-edt',
        category: 'التكوين المستمر',
        accent: 'teal',
        pinned: true,
        date: '03/12/2026',
        title: 'استعمال الزمن لماستر التدبير المحاسبي والمالي للمنظمات (TA) — الفصل 1',
        body: 'تم نشر جدول الأوقات المحين لشهر دجنبر 2026 للماستر بالتوقيت الميسر، إلى جانب جداول أوقات السلك الأساسي (G1 & G2).',
        href: '/login',
      },
      {
        id: 'notice-planning-colloque',
        category: 'الرزنامة والبحث العلمي',
        accent: 'navy',
        date: '29/10/2026 · أبريل 2027',
        title: 'البرنامج السنوي 2026–2027 والنسخة 6 للملتقى الدولي LAREMEF',
        body: 'الاطلاع على البرمجة السنوية للدروس والامتحانات 2026–2027 وإعلان الملتقى الدولي السادس حول البحث والممارسات التدبيرية المبتكرة في عصر الذكاء الاصطناعي.',
        href: '#formations',
      },
    ],
  },
}

export function OfficialNoticesGrid({
  lang,
  isRTL,
  announcements,
  admissionsVisible = false,
}: {
  lang: Lang
  isRTL: boolean
  announcements?: PortalAnnouncement[]
  admissionsVisible?: boolean
}) {
  const { ref, visible } = useRevealOnScroll<HTMLElement>()
  const fallback = FALLBACK_NOTICES[lang]

  const hasLive = Array.isArray(announcements) && announcements.length > 0
  const cards = hasLive
    ? announcements!.slice(0, 3).map((item, idx) => ({
        id: item.id,
        category: lang === 'ar' ? 'إعلان رسمي' : lang === 'en' ? 'Official Notice' : 'Avis Officiel',
        accent: (['teal', 'ochre', 'navy'] as const)[idx % 3],
        pinned: idx === 0,
        date: `${item.starts_on} → ${item.ends_on}`,
        title: lang === 'ar' && item.title_ar ? item.title_ar : item.title,
        body: lang === 'ar' && item.body_ar ? item.body_ar : item.body,
        href: admissionsVisible ? '#inscriptions' : '#contact',
      }))
    : fallback.items

  const accentBar: Record<'teal' | 'ochre' | 'navy', string> = {
    teal: 'border-s-[#2A7B76]',
    ochre: 'border-s-[#C88A1B]',
    navy: 'border-s-[#133A72]',
  }
  const badgeTone: Record<'teal' | 'ochre' | 'navy', string> = {
    teal: 'bg-[#2A7B76]/10 text-[#1F615D] dark:text-[#66C7C1] border-[#2A7B76]/25',
    ochre: 'bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642] border-[#C88A1B]/25',
    navy: 'bg-[#133A72]/10 text-[#133A72] dark:text-blue-300 border-[#133A72]/20',
  }

  return (
    <section
      id="avis-officiels"
      ref={ref}
      data-visible={visible}
      className="portal-reveal scroll-mt-28 mx-auto max-w-7xl px-4 sm:px-6 py-10"
    >
      <div className="mb-7 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="portal-kicker mb-2.5">{fallback.kicker}</p>
          <h2 className="portal-heading">{fallback.heading}</h2>
        </div>
        <a
          href="https://www.encg.usmba.ac.ma/"
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#133A72] dark:text-[#DFA642] hover:underline"
        >
          <KhatamStar size={11} className="text-[#C88A1B]" />
          <span>www.encg.usmba.ac.ma</span>
        </a>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {cards.map((card) => {
          const actionNode = card.href.startsWith('#') ? (
            <a
              href={card.href}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#133A72] hover:bg-[#0B1F3F] px-3.5 py-2 text-xs font-semibold text-white transition-colors"
            >
              <span>{fallback.detailsLabel}</span>
              <ArrowRight className={cn('h-3.5 w-3.5 text-[#DFA642]', isRTL && 'rotate-180')} />
            </a>
          ) : (
            <Link
              to={card.href}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#133A72] hover:bg-[#0B1F3F] px-3.5 py-2 text-xs font-semibold text-white transition-colors"
            >
              <span>{fallback.detailsLabel}</span>
              <ArrowRight className={cn('h-3.5 w-3.5 text-[#DFA642]', isRTL && 'rotate-180')} />
            </Link>
          )

          return (
            <article
              key={card.id}
              className={cn(
                'portal-card-lift flex flex-col justify-between rounded-xl border border-[var(--portal-line)] border-s-[4px] bg-[var(--portal-surface-bg)] p-5 shadow-xs',
                accentBar[card.accent]
              )}
            >
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span
                    className={cn(
                      'inline-flex items-center rounded px-2 py-0.5 text-[10.5px] font-semibold border',
                      badgeTone[card.accent]
                    )}
                  >
                    {card.category}
                  </span>
                  {card.pinned && (
                    <span className="inline-flex items-center gap-1 rounded bg-[#A31F24]/10 px-2 py-0.5 text-[10px] font-semibold text-[#A31F24] dark:text-[#E57376]">
                      <Pin className="h-3 w-3" />
                      {fallback.pinnedLabel}
                    </span>
                  )}
                </div>

                <h3 className="portal-serif text-[1.05rem] font-semibold text-[var(--portal-ink)] leading-snug">
                  {card.title}
                </h3>

                <p className="text-xs sm:text-[13px] leading-6 text-[var(--portal-ink-muted)]">
                  {card.body}
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between gap-3 border-t border-[var(--portal-line)] pt-4">
                <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[var(--portal-ink-muted)] tabular-nums">
                  <CalendarDays className="h-3.5 w-3.5 text-[#C88A1B]" />
                  {card.date}
                </span>
                {actionNode}
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}

/* ── 5. Real ENCG Fès Official Key Figures + Authentic Formations Tabs ── */
function AnimatedOrbitalCounter({
  target,
  suffix = '',
  pct,
  stroke,
  icon: Icon,
}: {
  target: number
  suffix?: string
  pct: number
  stroke: string
  icon: typeof GraduationCap
}) {
  const { ref, visible } = useRevealOnScroll<HTMLDivElement>()
  const [value, setValue] = useState(0)

  useEffect(() => {
    if (!visible) return
    if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      setValue(target)
      return
    }
    let frame = 0
    const duration = 950
    const start = performance.now()
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      setValue(Math.round(target * eased))
      if (progress < 1) {
        frame = requestAnimationFrame(tick)
      }
    }
    frame = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(frame)
  }, [visible, target])

  const radius = 38
  const circumference = 2 * Math.PI * radius
  const dashOffset = visible ? circumference * (1 - pct / 100) : circumference

  return (
    <div ref={ref} className="relative mx-auto flex h-24 w-24 items-center justify-center">
      <svg className="h-24 w-24 -rotate-90" viewBox="0 0 92 92" aria-hidden="true">
        <circle cx="46" cy="46" r={radius} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="4" />
        <circle
          cx="46"
          cy="46"
          r={radius}
          fill="none"
          stroke={stroke}
          strokeWidth="4"
          strokeLinecap="round"
          strokeDasharray={circumference}
          strokeDashoffset={dashOffset}
          style={{ transition: 'stroke-dashoffset 1s cubic-bezier(0.22, 1, 0.36, 1)' }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <Icon className="h-3.5 w-3.5 text-white/75 mb-0.5" />
        <span className="portal-serif text-base font-bold text-white tabular-nums leading-none">
          {value.toLocaleString('fr-FR')}
          {suffix}
        </span>
      </div>
    </div>
  )
}

type FormationTabId = 'fca' | 'md' | 'fc' | 'doctorat'

const FORMATIONS_DATA: Record<
  Lang,
  {
    figuresKicker: string
    figuresTitle: string
    figures: { value: number; suffix?: string; pct: number; stroke: string; label: string; sub: string; icon: typeof GraduationCap }[]
    kicker: string
    title: string
    subtitle: string
    tabs: { id: FormationTabId; label: string }[]
    programs: {
      category: FormationTabId
      code: string
      title: string
      level: string
      desc: string
    }[]
    cta: string
    ctaCompact: string
  }
> = {
  fr: {
    figuresKicker: 'Notre École en Chiffres · ENCG Fès (Depuis 2007)',
    figuresTitle: 'Une Grande École publique d’excellence au cœur de l’USMBA Fès',
    figures: [
      { value: 1900, suffix: '+', pct: 90, stroke: '#DFA642', label: 'Étudiants Inscrits', sub: '19 nationalités · 390+ futurs lauréats', icon: Users },
      { value: 3500, suffix: '+', pct: 95, stroke: '#55BDB6', label: 'Lauréats ENCG Fès', sub: '14 promotions diplômées depuis 2007', icon: GraduationCap },
      { value: 9, pct: 86, stroke: '#7CA6E8', label: 'Filières Initiales & 9 Masters DU', sub: '55 professeurs · 3 départements', icon: Award },
      { value: 313, pct: 80, stroke: '#DFA642', label: 'Doctorants (CEDoc)', sub: 'Laboratoire accrédité LAREMEF (2025–2030)', icon: BookOpen },
    ],
    kicker: 'Offre de Formation Officielle · ENCG Fès',
    title: 'Formations & Filières de l’ENCG Fès',
    subtitle: '9 filières opérationnelles en Formation Initiale (TAFEM, TAFSEM, CNAEM), 9 Masters d’Université en Formation Continue, 1 Licence d’Université et une Formation Doctorale adossée au laboratoire LAREMEF.',
    tabs: [
      { id: 'fca', label: 'Finance, Contrôle & Commerce (5)' },
      { id: 'md', label: 'Prépa & Management Digital (4)' },
      { id: 'fc', label: 'Formation Continue & TA (10)' },
      { id: 'doctorat', label: 'Doctorat & LAREMEF' },
    ],
    programs: [
      {
        category: 'fca',
        code: 'FINANCE',
        title: 'Finance',
        level: 'Dépt. Finance, Contrôle et Audit · Cycle Supérieur (3 ans)',
        desc: 'Ingénierie financière, marchés financiers, gestion de trésorerie, évaluation d’entreprise et finance durable.',
      },
      {
        category: 'fca',
        code: 'CAC',
        title: 'Contrôle, Audit et Conseil',
        level: 'Dépt. Finance, Contrôle et Audit · Cycle Supérieur (3 ans)',
        desc: 'Audit légal et contractuel, contrôle de gestion stratégique, conseil en organisation et normes comptables internationales.',
      },
      {
        category: 'fca',
        code: 'PSCM',
        title: 'Purchasing & Supply Chain Management',
        level: 'Dépt. Finance, Contrôle et Audit · Cycle Supérieur (3 ans)',
        desc: 'Achats stratégiques, pilotage de la chaîne logistique globale, transport multimodal et optimisation des opérations.',
      },
      {
        category: 'fca',
        code: 'MAC',
        title: 'Marketing et Action Commerciale',
        level: 'Dépt. Finance, Contrôle et Audit · Cycle Supérieur (3 ans)',
        desc: 'Stratégie commerciale, marketing opérationnel, gestion de la relation client, négociation et développement des ventes.',
      },
      {
        category: 'fca',
        code: 'CI',
        title: 'Commerce International',
        level: 'Dépt. Finance, Contrôle et Audit · Cycle Supérieur (3 ans)',
        desc: 'Commerce extérieur, finance internationale, logistique export, incoterms et développement des entreprises à l’international.',
      },
      {
        category: 'md',
        code: 'PRÉPA · 2 ANS',
        title: 'Années Préparatoires des ENCG',
        level: 'Cycle Préparatoire (S1 à S4) · Accès TAFEM',
        desc: 'Tronc commun fondamental en comptabilité, économie, droit, méthodes quantitatives, management, marketing et langues.',
      },
      {
        category: 'md',
        code: 'BA',
        title: 'Business Administration',
        level: 'Dépt. Management et Digitalisation · Cycle Supérieur (3 ans)',
        desc: 'Management stratégique, gouvernance d’entreprise, entrepreneuriat, pilotage de projets et transformation des organisations.',
      },
      {
        category: 'md',
        code: 'MRH',
        title: 'Management des Ressources Humaines',
        level: 'Dépt. Management et Digitalisation · Cycle Supérieur (3 ans)',
        desc: 'GPEC, droit social marocain, développement des compétences, conduite du changement et dialogue social.',
      },
      {
        category: 'md',
        code: 'MD',
        title: 'Marketing Digital',
        level: 'Dépt. Management et Digitalisation · Cycle Supérieur (3 ans)',
        desc: 'Stratégie digitale, e-commerce, data marketing, acquisition omnicanale, brand content et analytics.',
      },
      {
        category: 'fc',
        code: 'MASTERS DU · 9',
        title: '9 Masters d’Université (Bac+3)',
        level: 'Formation Continue · Diplômes d’Université',
        desc: 'CCA · E-commerce, Marketing Digital & BI · Finance & Audit des Organisations · Ingénierie Comptable, Financière, Fiscale & Juridique · Marketing Digital & Administration des Affaires · MCFE · MRH · Management d’Entreprises de Presse · Relations Publiques & Médias Numériques.',
      },
      {
        category: 'fc',
        code: 'MASTER TA',
        title: 'Master Management Comptable et Financier des Organisations',
        level: 'Temps Aménagé · Promotion 2026–2027',
        desc: 'Formation diplômante adaptée aux cadres et professionnels en comptabilité approfondie, fiscalité et pilotage financier.',
      },
      {
        category: 'fc',
        code: 'LICENCE DU',
        title: 'Licence d’Université : Finance, Comptabilité et Audit',
        level: 'Formation Continue · Accès Bac+2 (DEUG, DUT, BTS, DTS)',
        desc: 'Spécialisation professionnalisante en comptabilité générale et analytique, contrôle financier et audit opérationnel.',
      },
      {
        category: 'doctorat',
        code: 'CEDoc · 313',
        title: 'Formation Doctorale : Management des Organisations',
        level: 'Centre d’Études Doctorales · USMBA Fès',
        desc: '10 axes de recherche : audit & contrôle, entrepreneuriat & logistique, marketing & RSE, RH, finance, transformation digitale et communication.',
      },
      {
        category: 'doctorat',
        code: 'LAREMEF',
        title: 'Laboratoire LAREMEF (Accrédité 2025–2030)',
        level: 'Structure Type 3 · 41+ Membres Permanents · 5 Équipes',
        desc: 'Équipes : Management, Finance & Audit · Entrepreneuriat · NAMAE (Management, Marketing, AI & Ethics) · Finance, Gouvernance & Durabilité · 2MLT (Logistique & Tourisme).',
      },
      {
        category: 'doctorat',
        code: 'PARTENARIATS',
        title: 'Rayonnement International & Socio-Économique',
        level: 'Double Diplômation, Mobilité & Entreprises',
        desc: 'Partenariats actifs avec Rennes School of Business (France), ESSEC de Tunis, Deloitte Extended Services et l’Association Ali Zaoua.',
      },
    ],
    cta: 'Modalités d’admission & calendrier',
    ctaCompact: 'Demander des informations',
  },
  en: {
    figuresKicker: 'ENCG Fes in Numbers · Since 2007',
    figuresTitle: 'A public Moroccan Grande École at the heart of USMBA Fes',
    figures: [
      { value: 1900, suffix: '+', pct: 90, stroke: '#DFA642', label: 'Enrolled Students', sub: '19 nationalities · 390+ upcoming graduates', icon: Users },
      { value: 3500, suffix: '+', pct: 95, stroke: '#55BDB6', label: 'ENCG Fes Alumni', sub: '14 graduating classes since 2007', icon: GraduationCap },
      { value: 9, pct: 86, stroke: '#7CA6E8', label: 'Initial Tracks & 9 DU Masters', sub: '55 professors · 3 departments', icon: Award },
      { value: 313, pct: 80, stroke: '#DFA642', label: 'Doctoral Candidates', sub: 'Accredited LAREMEF Lab (2025–2030)', icon: BookOpen },
    ],
    kicker: 'Official Academic Programs · ENCG Fes',
    title: 'Accredited Programs & Specializations',
    subtitle: '9 operational initial-training tracks (TAFEM, TAFSEM, CNAEM), 9 Continuing Education University Masters, 1 University Bachelor, and Doctoral Studies backed by LAREMEF.',
    tabs: [
      { id: 'fca', label: 'Finance, Audit & Trade (5)' },
      { id: 'md', label: 'Prep & Digital Mgmt (4)' },
      { id: 'fc', label: 'Continuing Ed & Exec (10)' },
      { id: 'doctorat', label: 'Doctoral & LAREMEF' },
    ],
    programs: [
      { category: 'fca', code: 'FINANCE', title: 'Finance', level: 'Dept. Finance, Control & Audit · 3-Year Specialization', desc: 'Corporate finance, capital markets, treasury management, valuation and sustainable finance.' },
      { category: 'fca', code: 'CAC', title: 'Control, Audit & Consulting', level: 'Dept. Finance, Control & Audit · 3-Year Specialization', desc: 'Statutory and contractual audit, strategic management control, consulting and IFRS standards.' },
      { category: 'fca', code: 'PSCM', title: 'Purchasing & Supply Chain Management', level: 'Dept. Finance, Control & Audit · 3-Year Specialization', desc: 'Strategic procurement, global supply chain design, multimodal logistics and operations optimization.' },
      { category: 'fca', code: 'MAC', title: 'Marketing & Commercial Action', level: 'Dept. Finance, Control & Audit · 3-Year Specialization', desc: 'Commercial strategy, operational marketing, customer relationship management and sales development.' },
      { category: 'fca', code: 'CI', title: 'International Trade', level: 'Dept. Finance, Control & Audit · 3-Year Specialization', desc: 'Export management, international finance, customs operations and global market expansion.' },
      { category: 'md', code: 'PREP · 2 YRS', title: 'ENCG Preparatory Cycle', level: 'Years 1 & 2 (S1–S4) · TAFEM Entry', desc: 'Core curriculum in accounting, economics, business law, quantitative methods, management and languages.' },
      { category: 'md', code: 'BA', title: 'Business Administration', level: 'Dept. Management & Digitalization · 3-Year Specialization', desc: 'Strategic management, corporate governance, entrepreneurship and organizational transformation.' },
      { category: 'md', code: 'MRH', title: 'Human Resources Management', level: 'Dept. Management & Digitalization · 3-Year Specialization', desc: 'Talent development, labor law, workforce planning, change management and social dialogue.' },
      { category: 'md', code: 'MD', title: 'Digital Marketing', level: 'Dept. Management & Digitalization · 3-Year Specialization', desc: 'Digital strategy, e-commerce, data-driven marketing, omnichannel acquisition and analytics.' },
      { category: 'fc', code: 'DU MASTERS · 9', title: '9 University Masters (Bachelor+)', level: 'Continuing Education · University Degrees', desc: 'CCA · E-Commerce, Digital Marketing & BI · Finance & Audit · Tax & Financial Engineering · Digital Marketing & Business Admin · MCFE · HR · Media Management · Digital PR.' },
      { category: 'fc', code: 'EXEC MASTER', title: 'Executive Master in Accounting & Financial Management (MCFO)', level: 'Part-Time Track · 2026–2027', desc: 'Flexible executive track for working professionals in corporate accounting, taxation and financial steering.' },
      { category: 'fc', code: 'DU BACHELOR', title: 'University Bachelor: Finance, Accounting & Audit', level: 'Continuing Education · Bac+2 Entry', desc: 'Applied professional degree in accounting, financial reporting and operational auditing.' },
      { category: 'doctorat', code: 'CEDoc · 313', title: 'Doctoral Program: Management of Organizations', level: 'Doctoral Studies Center · USMBA Fes', desc: '10 research tracks spanning audit, entrepreneurship, logistics, marketing, CSR, HR, finance and digital transformation.' },
      { category: 'doctorat', code: 'LAREMEF', title: 'LAREMEF Research Lab (Accredited 2025–2030)', level: '41+ Permanent Faculty · 5 Research Teams', desc: 'Research teams including Finance & Audit, Entrepreneurship, NAMAE (Management, Marketing, AI & Ethics), Governance & Sustainability, and 2MLT.' },
      { category: 'doctorat', code: 'PARTNERS', title: 'International & Corporate Partnerships', level: 'Mobility, Double Degrees & Industry', desc: 'Active partnerships with Rennes School of Business (France), ESSEC Tunis, Deloitte Extended Services and Ali Zaoua Foundation.' },
    ],
    cta: 'Admission requirements & calendar',
    ctaCompact: 'Request program details',
  },
  ar: {
    figuresKicker: 'مدرستنا بالأرقام · ENCG فاس (منذ 2007)',
    figuresTitle: 'مؤسسة عمومية للتميز الأكاديمي في قلب جامعة سيدي محمد بن عبد الله بفاس',
    figures: [
      { value: 1900, suffix: '+', pct: 90, stroke: '#DFA642', label: 'طالب وطالبة', sub: '19 جنسية · +390 خريجاً مرتقباً', icon: Users },
      { value: 3500, suffix: '+', pct: 95, stroke: '#55BDB6', label: 'خريج وخريجة', sub: '14 فوجاً متخرجاً منذ سنة 2007', icon: GraduationCap },
      { value: 9, pct: 86, stroke: '#7CA6E8', label: 'مسالك أساسية و9 ماسترات', sub: '55 أستاذاً · 3 شعب بيداغوجية', icon: Award },
      { value: 313, pct: 80, stroke: '#DFA642', label: 'باحث في سلك الدكتوراه', sub: 'مختبر LAREMEF المعتمد (2025–2030)', icon: BookOpen },
    ],
    kicker: 'العرض التكويني الرسمي · ENCG فاس',
    title: 'التكوينات والمسالك المعتمدة بـ ENCG فاس',
    subtitle: '9 مسالك مفتوحة في التكوين الأساسي (TAFEM / TAFSEM / CNAEM)، و9 ماسترات جامعية وإجازة جامعية في التكوين المستمر، وتكوين دكتوراه مدعوم بمختبر LAREMEF.',
    tabs: [
      { id: 'fca', label: 'المالية، التدقيق والتجارة (5)' },
      { id: 'md', label: 'التحضيري والتدبير الرقمي (4)' },
      { id: 'fc', label: 'التكوين المستمر وTA (10)' },
      { id: 'doctorat', label: 'الدكتوراه ومختبر LAREMEF' },
    ],
    programs: [
      { category: 'fca', code: 'FINANCE', title: 'المالية (Finance)', level: 'شعبة المالية والمراقبة والتدقيق · السلك العالي', desc: 'الهندسة المالية، الأسواق المالية، تدبير الخزينة، تقييم المقاولات والمالية المستدامة.' },
      { category: 'fca', code: 'CAC', title: 'المراقبة، التدقيق والاستشارة (CAC)', level: 'شعبة المالية والمراقبة والتدقيق · السلك العالي', desc: 'التدقيق القانوني والتعاقدي، مراقبة التسيير الاستراتيجي، الاستشارة والمعايير المحاسبية الدولية.' },
      { category: 'fca', code: 'PSCM', title: 'المشتريات وتدبير سلاسل الإمداد (PSCM)', level: 'شعبة المالية والمراقبة والتدقيق · السلك العالي', desc: 'المشتريات الاستراتيجية، قيادة سلاسل الإمداد العالمية، النقل متعدد الوسائط وتحسين العمليات.' },
      { category: 'fca', code: 'MAC', title: 'التسويق والعمل التجاري (MAC)', level: 'شعبة المالية والمراقبة والتدقيق · السلك العالي', desc: 'الاستراتيجية التجارية، التسويق العملياتي، تدبير العلاقة مع الزبناء وتطوير المبيعات.' },
      { category: 'fca', code: 'CI', title: 'التجارة الدولية (CI)', level: 'شعبة المالية والمراقبة والتدقيق · السلك العالي', desc: 'التجارة الخارجية، المالية الدولية، لوجستيك التصدير وتطوير المقاولات دولياً.' },
      { category: 'md', code: 'التحضيري · سنتان', title: 'السنتان التحضيريتان للمدارس الوطنية للتجارة والتسيير', level: 'السلك التحضيري (S1–S4) · ولوج TAFEM', desc: 'جذع مشترك في المحاسبة، الاقتصاد، القانون، الأساليب الكمية، التدبير، التسويق واللغات.' },
      { category: 'md', code: 'BA', title: 'إدارة الأعمال (Business Administration)', level: 'شعبة التدبير والرقمنة · السلك العالي', desc: 'التدبير الاستراتيجي، حكامة المقاولات، المقاولاتية، قيادة المشاريع والتحول التنظيمي.' },
      { category: 'md', code: 'MRH', title: 'تدبير الموارد البشرية (MRH)', level: 'شعبة التدبير والرقمنة · السلك العالي', desc: 'قانون الشغل، التدبير التوقعي للوظائف والكفاءات، قيادة التغيير والحوار الاجتماعي.' },
      { category: 'md', code: 'MD', title: 'التسويق الرقمي (Marketing Digital)', level: 'شعبة التدبير والرقمنة · السلك العالي', desc: 'الاستراتيجية الرقمية، التجارة الإلكترونية، تسويق البيانات، الاستقطاب الرقمي والتحليلات.' },
      { category: 'fc', code: '9 ماسترات DU', title: '9 ماسترات جامعية في التكوين المستمر', level: 'الولوج بشهادة الإجازة (باك+3)', desc: 'المحاسبة والمراقبة والتدقيق · التجارة الإلكترونية والتسويق الرقمي وBI · المالية وتدقيق المنظمات · الهندسة المالية والجبائية · التدبير التجاري والمالي · الموارد البشرية · تدبير مقاولات الصحافة · العلاقات العامة والوسائط الرقمية.' },
      { category: 'fc', code: 'ماستر TA', title: 'ماستر التدبير المحاسبي والمالي للمنظمات (التوقيت الميسر)', level: 'التوقيت الميسر · فوج 2026–2027', desc: 'تكوين موجه للأطر والمهنيين في المحاسبة المعمقة، الجبايات والقيادة المالية للمنظمات.' },
      { category: 'fc', code: 'إجازة DU', title: 'الإجازة الجامعية : المالية، المحاسبة والتدقيق', level: 'التكوين المستمر · الولوج بباك+2', desc: 'تخصص مهني في المحاسبة العامة والتحليلية والمراقبة المالية والتدقيق العملياتي.' },
      { category: 'doctorat', code: 'CEDoc · 313', title: 'تكوين الدكتوراه : تدبير المنظمات', level: 'مركز دراسات الدكتوراه · USMBA فاس', desc: '10 محاور بحثية تشمل التدقيق، المقاولاتية، اللوجستيك، التسويق، الموارد البشرية، المالية والتحول الرقمي.' },
      { category: 'doctorat', code: 'LAREMEF', title: 'مختبر البحث LAREMEF (معتمد 2025–2030)', level: '+41 أستاذاً باحثاً · 5 فرق بحث', desc: 'فرق متخصصة في المالية والتدقيق، المقاولاتية، الذكاء الاصطناعي وأخلاقيات التسويق (NAMAE)، الحكامة والاستدامة، واللوجستيك والسياحة (2MLT).' },
      { category: 'doctorat', code: 'الشراكات', title: 'الإشعاع الدولي والشراكات السوسيو-اقتصادية', level: 'الحركية الدولية والشراكة مع المقاولات', desc: 'شراكات فعالة مع Rennes School of Business بفرنسا، وESSEC تونس، وDeloitte Extended Services ومؤسسة علي زاوا.' },
    ],
    cta: 'شروط الولوج ورزنامة التسجيل',
    ctaCompact: 'طلب معلومات حول التكوين',
  },
}

export function EncgFiguresAndFormations({
  lang,
  isRTL,
  admissionsVisible = false,
}: {
  lang: Lang
  isRTL: boolean
  admissionsVisible?: boolean
}) {
  const data = FORMATIONS_DATA[lang]
  const [activeTab, setActiveTab] = useState<FormationTabId>('fca')
  const formationsReveal = useRevealOnScroll<HTMLElement>()
  const visiblePrograms = data.programs.filter((p) => p.category === activeTab)

  return (
    <>
      {/* ── Key Figures Band (Official ENCG Fès Data + Orbital Rings) ── */}
      <section className="relative overflow-hidden zellige-footer-backdrop text-white">
        <ZelligeFrieze height={5} />
        <ZelligeCornerWatermark side="end" inverted />
        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-12 lg:py-16">
          <div className="mb-10 text-center mx-auto max-w-2xl">
            <div className="inline-flex items-center gap-2 text-[11px] font-bold uppercase tracking-[0.14em] text-[#DFA642]">
              <KhatamStar size={11} className="text-[#DFA642]" />
              <span>{data.figuresKicker}</span>
            </div>
            <h2 className="mt-2.5 portal-serif text-2xl sm:text-3xl font-semibold text-white leading-tight">
              {data.figuresTitle}
            </h2>
            <div className="mx-auto mt-3.5 h-[2px] w-16 bg-gradient-to-r from-transparent via-[#DFA642] to-transparent" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {data.figures.map((fig) => (
              <div
                key={fig.label}
                className="rounded-xl border border-white/15 bg-white/[0.06] backdrop-blur-xs p-5 text-center transition-colors hover:border-[#DFA642]/50 hover:bg-white/[0.09]"
              >
                <AnimatedOrbitalCounter
                  target={fig.value}
                  suffix={fig.suffix}
                  pct={fig.pct}
                  stroke={fig.stroke}
                  icon={fig.icon}
                />
                <div className="mt-3 text-sm font-semibold text-white">{fig.label}</div>
                <p className="mt-1 text-xs leading-5 text-slate-300">{fig.sub}</p>
              </div>
            ))}
          </div>
        </div>
        <ZelligeFrieze height={4} />
      </section>

      {/* ── Formations & Filières Accréditées (Dedicated Single-Row Filter Bar) ── */}
      <section
        id="formations"
        ref={formationsReveal.ref}
        data-visible={formationsReveal.visible}
        className="portal-reveal scroll-mt-28 border-b border-[var(--portal-line)] bg-[#FCFBF8] dark:bg-[#0A1526] py-14 lg:py-18"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <div className="text-center mx-auto max-w-3xl mb-7">
            <p className="portal-kicker mb-3">{data.kicker}</p>
            <h2 className="portal-heading">{data.title}</h2>
            <div className="mx-auto mt-3 h-[2px] w-14 bg-[#C88A1B]" />
            <p className="mt-3 text-sm sm:text-base leading-6 text-[var(--portal-ink-muted)]">
              {data.subtitle}
            </p>
          </div>

          {/* Dedicated Single-Row Centered Filter Bar */}
          <div className="mb-9 flex justify-center overflow-x-auto pb-1">
            <div
              role="tablist"
              aria-label={data.title}
              className="inline-flex flex-nowrap items-center gap-1.5 rounded-xl border border-[var(--portal-line)] bg-[var(--portal-tint)] p-1.5"
            >
              {data.tabs.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={activeTab === tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'whitespace-nowrap px-4 py-2 rounded-lg text-xs font-semibold transition-all cursor-pointer',
                    activeTab === tab.id
                      ? 'bg-[#133A72] text-white shadow-xs'
                      : 'text-[var(--portal-ink-muted)] hover:text-[var(--portal-ink)]'
                  )}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {visiblePrograms.map((prog) => (
              <article
                key={prog.code}
                className="portal-card-lift flex flex-col justify-between rounded-xl border border-[var(--portal-line)] bg-[var(--portal-surface-bg)] p-6"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <span className="inline-flex items-center gap-1.5 rounded bg-[#133A72]/8 dark:bg-blue-950/60 px-2.5 py-1 font-mono text-[11px] font-bold text-[#133A72] dark:text-[#DFA642] border border-[#133A72]/15">
                      <Landmark className="h-3 w-3" />
                      {prog.code}
                    </span>
                  </div>
                  <h3 className="portal-serif text-lg font-semibold text-[var(--portal-ink)] leading-snug">
                    {prog.title}
                  </h3>
                  <p className="mt-1 text-xs font-semibold text-[var(--portal-teal)]">{prog.level}</p>
                  <p className="mt-3 text-sm leading-6 text-[var(--portal-ink-muted)]">{prog.desc}</p>
                </div>

                <div className="mt-5 pt-4 border-t border-[var(--portal-line)]">
                  <a
                    href={admissionsVisible ? '#inscriptions' : '#contact'}
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#133A72] dark:text-[#DFA642] hover:underline"
                  >
                    <span>{admissionsVisible ? data.cta : data.ctaCompact}</span>
                    <ArrowRight className={cn('h-3.5 w-3.5', isRTL && 'rotate-180')} />
                  </a>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>
    </>
  )
}
