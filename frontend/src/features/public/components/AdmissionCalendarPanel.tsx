import { Link } from 'react-router-dom'
import { CalendarDays, ArrowRight } from 'lucide-react'
import { useAdmissionCalendar } from '../api/useAdmissionCalendar'

const copy = {
  fr: {
    kicker: 'Admissions & Inscriptions',
    title: 'Calendrier des inscriptions',
    open: 'Inscriptions ouvertes',
    upcoming: 'Prochaine ouverture',
    closed: 'Inscriptions fermées',
    closedText:
      'Aucune session d’inscription n’est ouverte actuellement. Les prochaines dates seront publiées après programmation par l’administration.',
    loading: 'Vérification du calendrier…',
    error: 'Calendrier momentanément indisponible. Réessayez pour vérifier les dates.',
    retry: 'Réessayer',
    register: 'Accéder à cette session',
    login: 'Suivre mon dossier existant',
    dates: 'Du',
    until: 'au',
    zone: 'Dates selon le calendrier de l’établissement · heure du Maroc.',
  },
  en: {
    kicker: 'Admissions & Enrollment',
    title: 'Enrollment calendar',
    open: 'Enrollment open',
    upcoming: 'Upcoming enrollment',
    closed: 'Enrollment closed',
    closedText:
      'No enrollment session is currently open. Dates will appear after the administration schedules a session.',
    loading: 'Checking the calendar…',
    error: 'Calendar temporarily unavailable. Retry to check the dates.',
    retry: 'Retry',
    register: 'Open this session',
    login: 'Track my existing application',
    dates: 'From',
    until: 'to',
    zone: 'Institution calendar · Morocco time.',
  },
  ar: {
    kicker: 'القبول والتسجيل',
    title: 'رزنامة التسجيل',
    open: 'التسجيل مفتوح',
    upcoming: 'التسجيل قريباً',
    closed: 'التسجيل مغلق',
    closedText:
      'لا توجد دورة تسجيل مفتوحة حالياً. ستنشر المواعيد بعد برمجتها من طرف الإدارة.',
    loading: 'جار التحقق من الرزنامة…',
    error: 'الرزنامة غير متاحة مؤقتاً. أعد المحاولة للتحقق من المواعيد.',
    retry: 'إعادة المحاولة',
    register: 'الولوج إلى هذه الدورة',
    login: 'تتبع ملفي الحالي',
    dates: 'من',
    until: 'إلى',
    zone: 'مواعيد المؤسسة حسب توقيت المغرب.',
  },
}

export default function AdmissionCalendarPanel({
  lang = 'fr',
  compact = false,
}: {
  lang?: 'fr' | 'en' | 'ar'
  compact?: boolean
}) {
  const calendar = useAdmissionCalendar()
  const t = copy[lang]
  const format = (date: string) =>
    new Intl.DateTimeFormat(lang === 'ar' ? 'ar-MA' : lang, {
      day: 'numeric',
      month: 'long',
      year: 'numeric',
      timeZone: 'Africa/Casablanca',
    }).format(new Date(`${date}T12:00:00Z`))

  return (
    <section
      id="inscriptions"
      data-testid="public-admission-calendar"
      className={`mx-auto scroll-mt-28 ${compact ? 'py-4' : 'max-w-7xl px-4 sm:px-6 pt-12 pb-6'}`}
      dir={lang === 'ar' ? 'rtl' : 'ltr'}
    >
      <div className={`portal-surface ${compact ? 'p-4' : 'p-6 sm:p-8'}`}>
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between border-b border-[var(--portal-line)] pb-5">
          <div>
            {!compact && <p className="portal-kicker mb-2.5">{t.kicker}</p>}
            <h2
              className={`flex items-center gap-3 font-semibold text-[var(--portal-ink)] ${
                compact ? 'text-lg' : 'portal-heading'
              }`}
            >
              <span className="portal-icon">
                <CalendarDays className="h-4 w-4" />
              </span>
              <span>{t.title}</span>
            </h2>
          </div>

          {!calendar.isPending && !calendar.isError && (
            <p
              role="status"
              data-state={calendar.data.state}
              className="portal-status self-start sm:self-center"
            >
              {t[calendar.data.state]}
            </p>
          )}
        </div>

        {calendar.isPending ? (
          <p role="status" className="mt-5 text-sm text-[var(--portal-ink-muted)]">
            {t.loading}
          </p>
        ) : calendar.isError ? (
          <div className="mt-5 space-y-3">
            <p role="alert" className="text-sm text-[var(--portal-ink)]">
              {t.error}
            </p>
            <button
              type="button"
              onClick={() => {
                void calendar.refetch()
              }}
              className="portal-action portal-action-secondary"
            >
              {t.retry}
            </button>
          </div>
        ) : (
          <>
            {calendar.data.state === 'closed' && (
              <p className="mt-5 max-w-3xl text-sm leading-6 text-[var(--portal-ink-muted)]">
                {t.closedText}
              </p>
            )}
            {calendar.data.campaigns.length > 0 && (
              <div
                className={`mt-5 grid gap-4 ${
                  compact || calendar.data.campaigns.length === 1 ? 'grid-cols-1' : 'md:grid-cols-2'
                }`}
              >
                {calendar.data.campaigns.map((campaign) => (
                  <article
                    key={campaign.id}
                    className={`portal-notice ${
                      !compact && calendar.data.campaigns.length === 1
                        ? 'flex flex-col md:flex-row md:items-center md:justify-between gap-4'
                        : ''
                    }`}
                  >
                    <div>
                      <p className="font-mono text-xs font-semibold uppercase tracking-wide text-[var(--portal-ink-muted)]">
                        {campaign.entry_route.toUpperCase()} · S{campaign.entry_semester} ·{' '}
                        {t[campaign.state]}
                      </p>
                      <h3 className="mt-2 text-base font-semibold text-[var(--portal-ink)]">
                        {campaign.name}
                      </h3>
                      <p className="mt-1.5 text-sm text-[var(--portal-ink-muted)]">
                        {t.dates} {format(campaign.open_date)} {t.until}{' '}
                        {format(campaign.close_date)}
                      </p>
                    </div>
                    {campaign.state === 'open' && !compact && (
                      <Link
                        to={`/inscription?campaign_id=${campaign.id}`}
                        className={`portal-action portal-action-primary shrink-0 ${
                          calendar.data.campaigns.length === 1 ? 'mt-2 md:mt-0' : 'mt-4'
                        }`}
                      >
                        <span>{t.register}</span>
                        <ArrowRight
                          className={lang === 'ar' ? 'h-4 w-4 rotate-180' : 'h-4 w-4'}
                        />
                      </Link>
                    )}
                  </article>
                ))}
              </div>
            )}
          </>
        )}

        <div className="mt-6 flex flex-col gap-3 border-t border-[var(--portal-line)] pt-5 sm:flex-row sm:items-center sm:justify-between">
          <Link to="/login" className="portal-action portal-action-secondary">
            {t.login}
          </Link>
          <p className="text-xs text-[var(--portal-ink-muted)]">{t.zone}</p>
        </div>
      </div>
    </section>
  )
}
