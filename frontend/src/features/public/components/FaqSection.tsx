import { useState } from 'react'
import { ArrowRight, ChevronDown } from 'lucide-react'

export type FaqLang = 'fr' | 'en' | 'ar'

interface FaqSectionProps {
  lang?: FaqLang
  isRTL?: boolean
  admissionsVisible?: boolean
}

const content = {
  fr: {
    eyebrow: 'FAQ',
    title: 'Questions fréquentes',
    subtitle: 'Informations essentielles sur l’accès au portail, les documents officiels et les démarches de scolarité.',
    calendarCta: 'Calendrier des inscriptions',
    contactCta: 'Contacter la scolarité',
    items: [
      {
        question: 'Comment les documents officiels sont-ils accessibles ?',
        answer:
          'Les relevés, attestations et documents administratifs sont disponibles en ligne via un espace sécurisé, avec historique et export PDF.',
      },
      {
        question: 'Qui peut utiliser la plateforme ?',
        answer:
          'L’ERP est pensé pour les administrateurs, les enseignants, les étudiants et les services de support, avec des parcours adaptés à chaque rôle.',
      },
      {
        question: 'Comment vérifier l’authenticité d’une attestation ou d’un relevé ?',
        answer:
          'Chaque document officiel édité par l’établissement comporte un identifiant unique et un code QR permettant de contrôler sa validité auprès du registre de l’école.',
      },
      {
        question: 'Que faire en cas de perte de mot de passe ou de blocage de compte ?',
        answer:
          'Utilisez la procédure de récupération d’accès depuis la page de connexion avec votre adresse email institutionnelle, ou contactez le service de la scolarité via le formulaire dédié.',
      },
    ],
  },
  en: {
    eyebrow: 'FAQ',
    title: 'Frequently asked questions',
    subtitle: 'Key information about portal access, official certificates, and academic procedures.',
    calendarCta: 'Enrollment calendar',
    contactCta: 'Contact the registrar',
    items: [
      {
        question: 'How are official documents accessed?',
        answer:
          'Transcripts, certificates, and administrative documents are available online in a secure space, with history and PDF export.',
      },
      {
        question: 'Who can use the platform?',
        answer:
          'The ERP is designed for administrators, teachers, students, and support teams, with workflows tailored to each role.',
      },
      {
        question: 'How can the authenticity of a certificate or transcript be verified?',
        answer:
          'Official documents issued by the school carry a unique digital reference and QR code that can be verified against the institution’s registry.',
      },
      {
        question: 'What if I lose my password or cannot sign in?',
        answer:
          'Use the account recovery flow on the sign-in page with your institutional email, or reach out to the registrar’s office via the contact form below.',
      },
    ],
  },
  ar: {
    eyebrow: 'الأسئلة الشائعة',
    title: 'أسئلة متكررة',
    subtitle: 'معلومات أساسية حول الولوج إلى البوابة والوثائق الرسمية وإجراءات التمدرس.',
    calendarCta: 'رزنامة التسجيل',
    contactCta: 'التواصل مع مصلحة الشؤون الطلابية',
    items: [
      {
        question: 'كيف يمكن الوصول إلى الوثائق الرسمية؟',
        answer:
          'تتوفر الكشوف والشهادات والوثائق الإدارية عبر منصة آمنة مع تاريخ وإمكانية تصدير PDF.',
      },
      {
        question: 'من يمكنه استخدام المنصة؟',
        answer:
          'تم تصميم البوابة للإداريين والأساتذة والطلبة وفرق الدعم، مع مسارات مخصصة لكل دور.',
      },
      {
        question: 'كيف يتم التحقق من صحة الشهادات وبيانات النقط؟',
        answer:
          'تتضمن الوثائق الرسمية الصادرة عن المؤسسة معرّفاً رقمياً فريداً ورمز QR يتيح التحقق الإلكتروني من مطابقتها لسجل المدرسة.',
      },
      {
        question: 'ماذا أفعل في حالة نسيان كلمة المرور أو تعذر الولوج؟',
        answer:
          'يمكنكم استعادة كلمة المرور من صفحة تسجيل الدخول عبر بريدكم المؤسساتي، أو مراسلة مصلحة الشؤون الطلابية من خلال استمارة التواصل.',
      },
    ],
  },
}

export default function FaqSection({ lang = 'fr', isRTL = false, admissionsVisible = false }: FaqSectionProps) {
  const copy = content[lang]
  const [openIndex, setOpenIndex] = useState<number | null>(null)

  return (
    <section id="faq" className="mx-auto max-w-7xl px-4 sm:px-6 py-14 lg:py-16">
      <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <p className="portal-kicker mb-4">{copy.eyebrow}</p>
          <h2 className="portal-heading">{copy.title}</h2>
          <p className="mt-3 text-sm leading-6 text-[var(--portal-ink-muted)]">
            {copy.subtitle}
          </p>
          <a
            href={admissionsVisible ? '#inscriptions' : '#contact'}
            className="portal-action portal-action-secondary mt-6"
          >
            <span>{admissionsVisible ? copy.calendarCta : copy.contactCta}</span>
            <ArrowRight className={isRTL ? 'h-4 w-4 rotate-180' : 'h-4 w-4'} />
          </a>
        </div>

        <div className="lg:col-span-8">
          <div className="portal-surface divide-y divide-[var(--portal-line)]">
            {copy.items.map((item, index) => {
              const isOpen = openIndex === index
              return (
                <div key={item.question}>
                  <button
                    type="button"
                    onClick={() => setOpenIndex(isOpen ? null : index)}
                    aria-expanded={isOpen}
                    className="flex w-full items-center justify-between gap-4 px-6 py-5 text-start cursor-pointer hover:bg-[var(--portal-tint)] transition-colors"
                  >
                    <span className="text-[0.95rem] font-semibold text-[var(--portal-ink)]">
                      {item.question}
                    </span>
                    <ChevronDown
                      className={
                        isOpen
                          ? 'h-4 w-4 shrink-0 text-[var(--portal-crimson)] transition-transform rotate-180'
                          : 'h-4 w-4 shrink-0 text-[var(--portal-ink-muted)] transition-transform'
                      }
                    />
                  </button>
                  {isOpen ? (
                    <div className="px-6 pb-5 text-sm leading-7 text-[var(--portal-ink-muted)]">
                      {item.answer}
                    </div>
                  ) : null}
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
