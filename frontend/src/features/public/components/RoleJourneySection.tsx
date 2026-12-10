import { ArrowRight, Building2, GraduationCap, Users } from 'lucide-react'

export type RoleJourneyLang = 'fr' | 'en' | 'ar'

interface RoleJourneySectionProps {
  lang?: RoleJourneyLang
  isRTL?: boolean
}

const content = {
  fr: {
    eyebrow: 'Rôles & Acteurs',
    title: 'Trois rôles, trois périmètres d’accès dédiés.',
    subtitle: 'Retrouvez les services et démarches correspondant à votre rôle dans l’établissement.',
    cta: 'Accéder à l’espace',
    roles: [
      {
        code: '01',
        title: 'Administrateur',
        icon: Building2,
        description: 'Pilotage de l’établissement, gestion des campagnes et supervision de la scolarité.',
        points: [
          'Gestion des utilisateurs et de la structure académique',
          'Planification des examens et génération des convocations',
          'Validation des PV, rapports institutionnels et paramétrage',
        ],
      },
      {
        code: '02',
        title: 'Professeur',
        icon: GraduationCap,
        description: 'Acteur pédagogique disposant d’un accès dédié à ses enseignements et obligations.',
        points: [
          'Saisie et validation des notes de contrôle continu et d’examen',
          'Gestion des absences et suivi du cahier de textes',
          'Surveillance des examens et édition des procès-verbaux',
        ],
      },
      {
        code: '03',
        title: 'Étudiant',
        icon: Users,
        description: 'Consultation sécurisée du dossier universitaire et des démarches de scolarité.',
        points: [
          'Consultation des notes, emplois du temps et documents officiels',
          'Soumission des réclamations et justificatifs d’absence',
          'Accès aux services de campus et aux ressources pédagogiques',
        ],
      },
    ],
  },
  en: {
    eyebrow: 'Roles & Actors',
    title: 'Three roles, three dedicated access domains.',
    subtitle: 'Find the services and procedures available for your role at the institution.',
    cta: 'Sign in',
    roles: [
      {
        code: '01',
        title: 'Administrator',
        icon: Building2,
        description: 'Institutional oversight, admissions campaigns, and academic administration.',
        points: [
          'User management and academic structure setup',
          'Exam planning and official convocation generation',
          'Validation of deliberation records and platform configuration',
        ],
      },
      {
        code: '02',
        title: 'Professor',
        icon: GraduationCap,
        description: 'Faculty member with scoped access to teaching assignments and academic duties.',
        points: [
          'Grade entry and validation across modules',
          'Absence tracking and digital course logbook',
          'Exam invigilation and deliberation reporting',
        ],
      },
      {
        code: '03',
        title: 'Student',
        icon: Users,
        description: 'Secure access to academic records, schedules, and administrative requests.',
        points: [
          'View grades, timetables, and official certificates',
          'Submit grade appeals and absence justifications',
          'Access campus services and academic resources',
        ],
      },
    ],
  },
  ar: {
    eyebrow: 'الأدوار والفاعلون',
    title: 'ثلاثة أدوار، ثلاثة نطاقات وصول مخصصة.',
    subtitle: 'تجدون هنا الخدمات والإجراءات المناسبة لدوركم داخل المؤسسة.',
    cta: 'تسجيل الدخول',
    roles: [
      {
        code: '01',
        title: 'المسؤول',
        icon: Building2,
        description: 'تدبير شؤون المؤسسة والإشراف الشامل على التسجيل والمداولات.',
        points: [
          'إدارة المستخدمين والبنية الأكاديمية',
          'تخطيط الامتحانات وتوليد الاستدعاءات الرسمية',
          'اعتماد المحاضر والتقارير الرسمية وإعدادات المنصة',
        ],
      },
      {
        code: '02',
        title: 'الأستاذ',
        icon: GraduationCap,
        description: 'فاعل بيداغوجي بفضاء مخصص لتدريس وحداته وتتبع التزاماته.',
        points: [
          'إدخال النقط واعتمادها حسب الوحدات والأفواج',
          'إدارة الغياب وتتبع دفتر النصوص',
          'حراسة الامتحانات وتوليد المحاضر',
        ],
      },
      {
        code: '03',
        title: 'الطالب',
        icon: Users,
        description: 'ولوج مؤمّن للاطلاع على المسار الدراسي والوثائق الإدارية.',
        points: [
          'عرض النقط والجدول الزمني والوثائق الرسمية',
          'تقديم الشكاوى وتبريرات الغياب',
          'الاستفادة من الخدمات الجامعية والموارد البيداغوجية',
        ],
      },
    ],
  },
}

export default function RoleJourneySection({ lang = 'fr', isRTL = false }: RoleJourneySectionProps) {
  const copy = content[lang]

  return (
    <section className="mx-auto max-w-7xl px-4 sm:px-6 py-14 lg:py-16">
      <div className="mb-10 max-w-3xl">
        <p className="portal-kicker mb-4">{copy.eyebrow}</p>
        <h2 className="portal-heading">{copy.title}</h2>
        <p className="mt-3 text-base leading-7 text-[var(--portal-ink-muted)]">
          {copy.subtitle}
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-3">
        {copy.roles.map((role, index) => {
          const Icon = role.icon
          const topRule =
            index === 0
              ? 'border-t-[#133A72] dark:border-t-[#4e7cd1]'
              : index === 1
                ? 'border-t-[#2A7B76] dark:border-t-[#3CA19B]'
                : 'border-t-[#A31F24] dark:border-t-[#D85257]'
          return (
            <article
              key={role.title}
              className={`portal-surface flex flex-col justify-between border-t-[3px] ${topRule} p-6`}
            >
              <div>
                <div className="mb-5 flex items-center justify-between">
                  <span className="portal-icon">
                    <Icon className="h-5 w-5" />
                  </span>
                  <span className="font-mono text-xs font-semibold text-[var(--portal-ochre)]">
                    {role.code}
                  </span>
                </div>

                <h3 className="portal-serif text-xl font-semibold text-[var(--portal-ink)]">
                  {role.title}
                </h3>
                <p className="mt-2.5 text-sm leading-6 text-[var(--portal-ink-muted)]">
                  {role.description}
                </p>

                <ul className="mt-5 space-y-2.5 border-t border-[var(--portal-line)] pt-5 text-sm text-[var(--portal-ink)]">
                  {role.points.map((point) => (
                    <li key={point} className="flex items-start gap-2.5 leading-6">
                      <span
                        className="mt-2.5 h-1.5 w-1.5 shrink-0 rotate-45 bg-[var(--portal-ochre)]"
                        aria-hidden="true"
                      />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="mt-6 border-t border-[var(--portal-line)] pt-4">
                <a
                  href="/login"
                  className="inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-[#13294B] hover:text-[var(--portal-crimson)] dark:text-blue-300 dark:hover:text-white transition-colors"
                >
                  <span>{copy.cta}</span>
                  <ArrowRight className={isRTL ? 'h-4 w-4 rotate-180' : 'h-4 w-4'} />
                </a>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
