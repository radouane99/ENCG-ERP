import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowRight, HelpCircle, ShieldCheck, Smartphone, Sparkles, X } from 'lucide-react';
import { useAuthStore } from '@stores/authStore';
import { resolveDashboardVariant, type DashboardVariant } from '@shared/lib/routeAccess';
import { cn } from '@shared/lib/utils';
import { KhatamStar, ZelligeFrieze } from './FassiZelligeMotifs';

interface RoleQuickHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
}

interface HelpStep {
  title: string;
  desc: string;
  path: string;
  cta: string;
}

interface RoleGuide {
  badge: string;
  title: string;
  steps: [HelpStep, HelpStep, HelpStep];
}

const GUIDES_FR: Record<DashboardVariant, RoleGuide> = {
  admin: {
    badge: 'Guide Administration',
    title: 'Vos 3 actions clés en 10 secondes',
    steps: [
      {
        title: 'Traiter le quotidien en 1 clic',
        desc: 'Ouvrez le Bureau Rapide pour valider/refuser les demandes du guichet et voir les 4 KPIs live.',
        path: '/admin/today',
        cta: 'Ouvrir Bureau Rapide',
      },
      {
        title: 'Superviser le trafic & la sécurité',
        desc: 'Suivez les visiteurs en direct, bloquez une IP suspecte, lancez un backup ou exportez l’audit CNDP PDF.',
        path: '/admin/global-control',
        cta: 'Contrôle Global',
      },
      {
        title: 'Piloter les écrans du hall',
        desc: 'Diffusez les affiches de clubs, annonces urgentes et le bandeau FLASH sur les TV de l’école.',
        path: '/admin/campus-tv',
        cta: 'Gestion Campus TV',
      },
    ],
  },
  director: {
    badge: 'Guide Direction Générale',
    title: 'Pilotage exécutif & signatures',
    steps: [
      {
        title: 'Consulter le pilotage stratégique',
        desc: 'Accédez aux indicateurs globaux, rapports MESRSFC et alertes prioritaires.',
        path: '/admin/pilotage',
        cta: 'Pilotage Académique',
      },
      {
        title: 'Signer dans le Parapheur',
        desc: 'Validez les ordres de mission, attestations et décisions administratives en attente.',
        path: '/admin/parapheur',
        cta: 'Ouvrir Parapheur',
      },
      {
        title: 'Exporter l’Audit Sécurité CNDP',
        desc: 'Téléchargez le rapport mensuel officiel scellé SHA-256 et vérifiez la 2FA des administrateurs.',
        path: '/admin/global-control',
        cta: 'Contrôle Global',
      },
    ],
  },
  scolarite: {
    badge: 'Guide Scolarité & Guichet',
    title: 'Traitement rapide des dossiers',
    steps: [
      {
        title: 'Valider le Guichet Express',
        desc: 'Approuvez les demandes d’attestations et relevés de notes en 1 clic depuis le Bureau Rapide.',
        path: '/admin/today',
        cta: 'Bureau Rapide',
      },
      {
        title: 'Gérer les inscriptions TAFEM / 2A–5A',
        desc: 'Validez les nouveaux inscrits, réinscriptions et affectations en sections / sous-groupes TD.',
        path: '/academic/enrollments',
        cta: 'Inscriptions',
      },
      {
        title: 'Préparer les examens & convocations',
        desc: 'Générez les convocations PDF, listes d’émargement et scannez les présences le jour J.',
        path: '/admin/convocations',
        cta: 'Convocations',
      },
    ],
  },
  'hr-officer': {
    badge: 'Guide Ressources Humaines',
    title: 'Gestion RH & Vacataires (IGR 17%)',
    steps: [
      {
        title: 'Contrôler les dossiers Vacataires',
        desc: 'Vérifiez les 4 pièces légales (RIB, Autorisation, Diplôme, CIN) et exportez l’état de liquidation CSV.',
        path: '/vacataires',
        cta: 'Vacataires & Contrats',
      },
      {
        title: 'Suivre le Parapheur Électronique',
        desc: 'Traitez les ordres de mission et attestations dans le circuit de signature à 3 niveaux.',
        path: '/admin/parapheur',
        cta: 'Parapheur RH',
      },
      {
        title: 'Éditer les Cartes Pro du personnel',
        desc: 'Validez et imprimez les cartes professionnelles officielles de l’établissement.',
        path: '/admin/staff-cards',
        cta: 'Cartes Pro',
      },
    ],
  },
  'communication-clubs': {
    badge: 'Guide Communication & Clubs',
    title: 'Pilotage de la vie associative',
    steps: [
      {
        title: 'Valider les clubs & événements',
        desc: 'Approuvez les créations de clubs, bureaux, passations annuelles et autorisations PDF.',
        path: '/admin/clubs-communication',
        cta: 'Hub Clubs',
      },
      {
        title: 'Traiter les réservations de salles',
        desc: 'Vérifiez les créneaux anti-conflits et attribuez les amphithéâtres ou salles aux clubs.',
        path: '/admin/clubs-room-requests',
        cta: 'Demandes Salles',
      },
      {
        title: 'Diffuser sur Campus TV',
        desc: 'Épinglez les affiches validées et les flash infos sur les écrans du hall ENCG Fès.',
        path: '/admin/campus-tv',
        cta: 'Gestion Campus TV',
      },
    ],
  },
  'department-head': {
    badge: 'Guide Chef de Département',
    title: 'Coordination pédagogique',
    steps: [
      {
        title: 'Suivre les affectations & EDT',
        desc: 'Consultez la répartition des modules, demandes de changement EDT et remplacements.',
        path: '/admin/substitutions',
        cta: 'Substitutions',
      },
      {
        title: 'Valider les notes & PV Apogée',
        desc: 'Contrôlez les délibérations de modules et traitez les recours étudiants sous 48h.',
        path: '/admin/grades/pv',
        cta: 'PV & Délibérations',
      },
      {
        title: 'Faire l’appel en 2 clics',
        desc: 'Accédez à vos propres séances du jour pour pointer les présences instantanément.',
        path: '/professor/quick-attendance',
        cta: 'Appel du Jour',
      },
    ],
  },
  professor: {
    badge: 'Guide Enseignant',
    title: 'Vos 3 outils essentiels au quotidien',
    steps: [
      {
        title: 'Faire l’appel en 2 clics',
        desc: 'Ouvrez « Appel du Jour », cliquez sur votre séance EN COURS et pointez uniquement les absents (ou flash QR).',
        path: '/professor/quick-attendance',
        cta: 'Appel du Jour',
      },
      {
        title: 'Consulter & télécharger votre EDT PDF',
        desc: 'Retrouvez vos salles, groupes et exportez votre emploi du temps officiel en PDF ou calendrier ICS.',
        path: '/professor/schedules',
        cta: 'Mon Emploi du Temps',
      },
      {
        title: 'Saisir les notes & demander vos documents RH',
        desc: 'Saisissez vos notes Apogée ou téléchargez vos attestations / bordereaux de vacation en 1 clic.',
        path: '/professor/documents',
        cta: 'Guichet RH',
      },
    ],
  },
  student: {
    badge: 'Guide Étudiant ENCG Fès',
    title: 'Votre campus en 3 réflexes',
    steps: [
      {
        title: 'Consulter « Ma Journée »',
        desc: 'Voyez vos cours du jour (même hors-ligne), votre Section, votre Sous-groupe TD et votre prochain examen.',
        path: '/student/today',
        cta: 'Ma Journée',
      },
      {
        title: 'Présenter votre Carte QR & scanner l’appel',
        desc: 'Votre carte étudiant officielle fonctionne sans réseau ; scannez le QR du professeur en 1 clic.',
        path: '/student/card',
        cta: 'Ma Carte QR',
      },
      {
        title: 'Demander une attestation & suivre vos notes',
        desc: 'Commandez vos attestations PDF au guichet électronique et consultez vos résultats LMD en temps réel.',
        path: '/student/documents',
        cta: 'Guichet PDF',
      },
    ],
  },
  'library-manager': {
    badge: 'Guide Bibliothèque',
    title: 'Gestion du fonds & des prêts',
    steps: [
      {
        title: 'Gérer le catalogue & les emprunts',
        desc: 'Enregistrez les prêts, retours et ouvrages disponibles pour les étudiants et chercheurs.',
        path: '/admin/library',
        cta: 'Ouvrir Bibliothèque',
      },
      {
        title: 'Scanner une carte étudiant',
        desc: 'Utilisez l’icône Scan QR dans l’en-tête pour identifier instantanément un lecteur.',
        path: '/dashboard',
        cta: 'Tableau de bord',
      },
      {
        title: 'Sécuriser votre compte',
        desc: 'Activez la double authentification (2FA) ou consultez vos sessions actives dans votre profil.',
        path: '/profile',
        cta: 'Mon Profil',
      },
    ],
  },
  'discipline-committee': {
    badge: 'Guide Conseil de Discipline',
    title: 'Suivi des dossiers disciplinaires',
    steps: [
      {
        title: 'Consulter les dossiers en cours',
        desc: 'Accédez aux affaires disciplinaires, convocations et procès-verbaux sécurisés.',
        path: '/discipline',
        cta: 'Dossiers Discipline',
      },
      {
        title: 'Vérifier les absences liées',
        desc: 'Consultez l’historique d’assiduité pour étayer les décisions du conseil.',
        path: '/dashboard',
        cta: 'Tableau de bord',
      },
      {
        title: 'Protéger vos accès (2FA)',
        desc: 'Activez la double authentification sur votre profil pour protéger les données sensibles.',
        path: '/profile',
        cta: 'Mon Profil',
      },
    ],
  },
  candidate: {
    badge: 'Guide Candidat',
    title: 'Finaliser votre préinscription',
    steps: [
      {
        title: 'Compléter votre dossier',
        desc: 'Vérifiez vos informations personnelles et déposez les pièces justificatives demandées.',
        path: '/dashboard',
        cta: 'Mon Dossier',
      },
      {
        title: 'Suivre la validation Scolarité',
        desc: 'Une notification vous avertit dès que votre dossier est validé par l’administration.',
        path: '/notifications',
        cta: 'Mes Notifications',
      },
      {
        title: 'Mettre à jour votre profil',
        desc: 'Assurez-vous que votre email et numéro de téléphone sont exacts pour recevoir vos convocations.',
        path: '/profile',
        cta: 'Mon Profil',
      },
    ],
  },
};

const GUIDES_AR: Partial<Record<DashboardVariant, RoleGuide>> = {
  admin: {
    badge: 'دليل الإدارة السريع',
    title: 'أهم 3 خطوات في 10 ثوانٍ',
    steps: [
      {
        title: 'تسيير اليوم بنقرة واحدة',
        desc: 'افتح «مكتب اليوم السريع» للمصادقة على طلبات الشباك والاطلاع على المؤشرات المباشرة.',
        path: '/admin/today',
        cta: 'مكتب اليوم السريع',
      },
      {
        title: 'مراقبة الزوار والأمان',
        desc: 'تابع المتصلين مباشرة، احظر أي IP مشبوه، أنشئ نسخة احتياطية أو حمّل تقرير CNDP PDF.',
        path: '/admin/global-control',
        cta: 'المراقبة الشاملة',
      },
      {
        title: 'تسيير شاشات Campus TV',
        desc: 'اعرض ملصقات الأندية والإعلانات العاجلة والشريط الإخباري في بهو المدرسة.',
        path: '/admin/campus-tv',
        cta: 'إدارة Campus TV',
      },
    ],
  },
  professor: {
    badge: 'دليل الأستاذ السريع',
    title: 'أهم 3 أدوات يومية للأستاذ',
    steps: [
      {
        title: 'تسجيل الحضور في نقرتين',
        desc: 'افتح «تسجيل حضور اليوم»، اختر الحصة الجارية (EN COURS) وسجّل الغائبين فقط أو اعرض QR.',
        path: '/professor/quick-attendance',
        cta: 'حضور اليوم',
      },
      {
        title: 'جدول الحصص وتحميل PDF',
        desc: 'اطلع على قاعاتك ومجموعاتك وحمّل جدول أوقاتك الرسمي بصيغة PDF أو ICS.',
        path: '/professor/schedules',
        cta: 'جدول أوقاتي',
      },
      {
        title: 'إدخال النقط وشباك الوثائق',
        desc: 'أدخل نقط الطلبة أو اطلب شواهدك الإدارية ومستحقات الساعات (IGR 17%) بنقرة واحدة.',
        path: '/professor/documents',
        cta: 'شباك الوثائق',
      },
    ],
  },
  student: {
    badge: 'دليل الطالب السريع',
    title: 'حرمك الجامعي في 3 خطوات',
    steps: [
      {
        title: 'تصفّح «يومي الدراسي»',
        desc: 'شاهد حصص اليوم (حتى بدون إنترنت)، مجموعتك (Section) وفوج الأعمال الموجهة (TD) وموعد الامتحان القادم.',
        path: '/student/today',
        cta: 'يومي الدراسي',
      },
      {
        title: 'بطاقة الطالب QR وتسجيل الحضور',
        desc: 'بطاقتك الرقمية تعمل بدون إنترنت، ويمكنك مسح رمز QR الخاص بالأستاذ بنقرة واحدة.',
        path: '/student/card',
        cta: 'بطاقتي الرقمية',
      },
      {
        title: 'طلب الشواهد ومتابعة النقط',
        desc: 'اطلب شهادة التسجيل أو بيان النقط من الشباك الإلكتروني وتابع نتائجك وغياباتك مباشرة.',
        path: '/student/documents',
        cta: 'الشباك الإلكتروني',
      },
    ],
  },
};

export default function RoleQuickHelpModal({ isOpen, onClose }: RoleQuickHelpModalProps) {
  const { i18n } = useTranslation('common');
  const { user, activeRole } = useAuthStore();
  const navigate = useNavigate();

  if (!isOpen) return null;

  const isAr = i18n.language.startsWith('ar');
  const variant = resolveDashboardVariant(user?.roles, {
    activeRole,
    admissionPending: user?.admission_pending,
  });

  const guide = (isAr ? GUIDES_AR[variant] : undefined) || GUIDES_FR[variant] || GUIDES_FR.student;

  const goTo = (path: string) => {
    onClose();
    navigate(path);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="quick-help-title"
      dir={isAr ? 'rtl' : 'ltr'}
      className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/70 backdrop-blur-sm p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg overflow-hidden rounded-2xl bg-card border border-[#DFA642]/40 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <ZelligeFrieze height={4} />

        {/* Header */}
        <div className="bg-gradient-to-br from-[#0B1F3F] to-[#133463] text-white px-5 py-4 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-[#DFA642]/15 border border-[#DFA642]/40 px-2.5 py-0.5 text-[10px] font-extrabold text-[#DFA642] uppercase tracking-wider">
              <KhatamStar className="w-3 h-3" />
              <span>{guide.badge}</span>
            </div>
            <h2 id="quick-help-title" className="text-base sm:text-lg font-black flex items-center gap-2">
              <HelpCircle className="w-5 h-5 text-[#DFA642] shrink-0" />
              <span>{guide.title}</span>
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق' : 'Fermer'}
            className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* 3 Role-Specific Steps */}
        <div className="p-5 space-y-3">
          {guide.steps.map((step, idx) => (
            <div
              key={step.path + idx}
              className="rounded-xl border border-border bg-background/60 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
            >
              <div className="flex items-start gap-3 min-w-0">
                <span className="w-7 h-7 rounded-lg bg-[#0B1F3F] text-[#DFA642] border border-[#DFA642]/40 font-black text-xs flex items-center justify-center shrink-0 mt-0.5">
                  {idx + 1}
                </span>
                <div className="min-w-0">
                  <p className="text-xs sm:text-sm font-extrabold text-foreground">{step.title}</p>
                  <p className="text-[11px] text-muted-foreground mt-0.5 leading-relaxed">{step.desc}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => goTo(step.path)}
                className="shrink-0 inline-flex items-center justify-center gap-1 px-3 py-1.5 rounded-lg bg-primary/10 hover:bg-primary/20 text-primary text-xs font-bold transition-colors cursor-pointer"
              >
                <span>{step.cta}</span>
                <ArrowRight className={cn('w-3.5 h-3.5', isAr && 'rotate-180')} />
              </button>
            </div>
          ))}
        </div>

        {/* Footer quick links */}
        <div className="px-5 py-3.5 bg-muted/40 border-t border-border flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => goTo('/app')}
              className="inline-flex items-center gap-1.5 font-bold text-foreground hover:text-primary cursor-pointer"
            >
              <Smartphone className="w-3.5 h-3.5 text-[#DFA642]" />
              <span>{isAr ? 'تطبيق Android' : 'App Android (.APK)'}</span>
            </button>
            <button
              type="button"
              onClick={() => goTo('/profile')}
              className="inline-flex items-center gap-1.5 font-bold text-foreground hover:text-primary cursor-pointer"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
              <span>{isAr ? 'الأمان و 2FA' : 'Sécurité & 2FA'}</span>
            </button>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0B1F3F] text-[#DFA642] text-xs font-extrabold cursor-pointer"
          >
            <Sparkles className="w-3 h-3" />
            <span>{isAr ? 'فهمت' : 'Compris'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}
