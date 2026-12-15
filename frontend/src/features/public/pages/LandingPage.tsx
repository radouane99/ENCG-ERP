import '../public-portal.css';
import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '@shared/lib/api';
import { useTranslation } from 'react-i18next';
import { changeAppLanguage, LOCALE_META, normalizeLocale } from '@shared/lib/locale';
import {
  ArrowRight,
  ArrowUpRight,
  CheckCircle2,
  Clock,
  ExternalLink,
  FileCheck2,
  GraduationCap,
  LogIn,
  Mail,
  MapPin,
  Menu,
  Moon,
  Phone,
  Send,
  ShieldCheck,
  Sun,
  UserCheck,
  X,
} from 'lucide-react';
import { cn } from '@shared/lib/utils';
import { useAuthStore } from '@stores/authStore';
import { useTheme } from '@shared/components/layout/useTheme';
import RoleJourneySection from '@features/public/components/RoleJourneySection';
import FaqSection from '@features/public/components/FaqSection';
import PublicAdmissionsInformation from '../components/PublicAdmissionsInformation';
import { usePublicPortal } from '../api/usePublicPortal';
import AdmissionCalendarPanel from '../components/AdmissionCalendarPanel';
import TafemAdmissibilitySection from '@features/public/components/TafemAdmissibilitySection';
import MobileAppDownloadSection from '../components/MobileAppDownloadSection';
import {
  KhatamStar,
  ZelligeCornerWatermark,
  ZelligeFrieze,
  ZelligeHeroArt,
} from '../components/FassiZelligeMotifs';
import {
  EncgFiguresAndFormations,
  FlashInfoTicker,
  HeroCampusSlider,
  OfficialNoticesGrid,
  ScrollProgressAndTopButton,
  UsmbaEservicesStrip,
} from '../components/UsmbaShowcaseSections';

const dict = {
  fr: {
    utilityAffiliation: 'Université Sidi Mohamed Ben Abdellah — Fès · Royaume du Maroc',
    utilityShort: 'USMBA · Fès',
    officialSiteShort: 'www.encg.usmba.ac.ma',
    navAdmissions: 'Admissions',
    navFormations: 'Formations',
    navGuide: 'Inscription',
    navSpaces: 'Espaces',
    navServices: 'Services',
    navFaq: 'FAQ',
    navContact: 'Contact',
    navDash: 'Tableau de bord',
    navLogin: 'Connexion',
    openNav: 'Ouvrir la navigation',
    closeNav: 'Fermer la navigation',
    light: 'Activer le mode clair',
    dark: 'Activer le mode sombre',
    heroKicker: 'Portail institutionnel · ENCG Fès',
    heroTitle: 'Scolarité, admissions et services académiques.',
    heroTitleCompact: 'Scolarité, formations et services académiques.',
    heroDesc:
      'Plateforme officielle de l’École Nationale de Commerce et de Gestion de Fès dédiée aux inscriptions TAFEM et CNAEM, au suivi du parcours LMD et aux démarches administratives des étudiants, enseignants et services de gestion.',
    heroDescCompact:
      'Plateforme officielle de l’École Nationale de Commerce et de Gestion de Fès dédiée au suivi du parcours LMD, aux emplois du temps, aux examens et aux démarches administratives des étudiants, enseignants et services de gestion.',
    btnLogin: 'Accéder à mon espace',
    btnCalendar: 'Calendrier des inscriptions',
    btnFormations: 'Découvrir les formations',
    quickFormationsTitle: 'Formations & Filières',
    quickFormationsSub: '9 filières ENCG · 9 Masters DU · Doctorat LAREMEF',
    fact1Title: 'Cycle Grande École',
    fact1Sub: 'Formation initiale Bac+5 (S1 à S10)',
    fact2Title: 'Architecture LMD',
    fact2Sub: 'Notes, délibérations et emplois du temps',
    fact3Title: 'Actes vérifiables',
    fact3Sub: 'Attestations et relevés contrôlables par QR',
    campusCaptionTitle: 'Campus ENCG Fès — USMBA',
    campusCaptionSub: 'Route d’Immouzer, Fès · Établissement public d’enseignement supérieur',
    quickAccessHeading: 'Accès directs',
    quickStudentTitle: 'Espace Étudiant',
    quickStudentSub: 'Résultats, emploi du temps et demandes d’attestations',
    quickProfTitle: 'Espace Enseignant',
    quickProfSub: 'Saisie des notes, absences, cahier de textes et surveillances',
    quickCandidateTitle: 'Candidats TAFEM & CNAEM',
    quickCandidateSub: 'Suivi de dossier et pièces justificatives',
    servicesKicker: 'Services numériques',
    servicesTitle: 'Dématérialisation des démarches et fiabilité des actes.',
    servicesDesc:
      'Le portail réunit l’ensemble des procédures de scolarité dans un cadre sécurisé. Chaque acteur dispose d’un périmètre dédié, tandis que les documents officiels délivrés par l’établissement intègrent un dispositif de vérification.',
    servicesBtn: 'Accéder à mon espace',
    verifyQrBtn: 'Vérifier un document QR',
    servicesNote:
      'Les décisions académiques, validations de modules et résultats définitifs relèvent exclusivement des jurys de délibération officiels de l’établissement.',
    pillars: [
      {
        code: '01',
        title: 'Dossier académique et suivi LMD',
        desc: 'Consultation des notes publiées, des emplois du temps par section et sous-groupe TD, des convocations aux examens et des relevés de parcours.',
      },
      {
        code: '02',
        title: 'Documents officiels et vérification QR',
        desc: 'Demande et téléchargement d’attestations et de documents administratifs munis d’un identifiant numérique unique vérifiable par les tiers.',
      },
      {
        code: '03',
        title: 'Assistance pédagogique et administrative',
        desc: 'Accompagnement intégré dans l’espace authentifié pour l’orientation, la réglementation des études et la transmission des demandes aux services concernés.',
      },
    ],
    contactKicker: 'Contact & Orientation',
    contactTitle: 'Contacter l’établissement',
    contactSubtitle: 'Service de la Scolarité, Admissions et Administration',
    contactDesc:
      'Pour toute question relative aux admissions, à votre dossier ou à l’accès à la plateforme, adressez votre demande via ce formulaire. Elle est enregistrée avec un numéro de référence et orientée vers le service compétent.',
    hours: 'Horaires d’accueil',
    address: 'Adresse',
    phone: 'Téléphone',
    email: 'Email',
    unknownAddress: 'ENCG Fès, Route d’Immouzer, B.P. A81 — 30000 Fès, Maroc',
    unknownPhone: '0535 62 29 32 / 0535 62 46 66',
    unknownEmail: 'communication.encg@usmba.ac.ma',
    sent: 'Demande enregistrée',
    keepRef: 'Conservez votre référence',
    refHelp: 'Le service concerné pourra retrouver votre demande.',
    sendAgain: 'Envoyer un autre message',
    sendError: 'Votre demande n’a pas pu être enregistrée. Réessayez.',
    formName: 'Nom complet',
    formNamePlaceholder: 'Ex. Mohammed Alaoui',
    formEmail: 'Adresse email',
    formEmailPlaceholder: 'nom.prenom@exemple.ma',
    formSubject: 'Objet de la demande',
    chooseSubject: '— Sélectionner un sujet —',
    subjectAdmission: 'Admission & Inscription',
    subjectPlatform: 'Problème technique',
    subjectAccess: 'Accès au compte / connexion',
    subjectDocs: 'Document ou dossier à compléter',
    subjectTraining: 'Informations Formation',
    subjectOther: 'Autre',
    formMsg: 'Message',
    formMsgPlaceholder: 'Précisez votre demande sans transmettre de mot de passe ni de pièce d’identité…',
    formBtn: 'Envoyer le message',
    sending: 'Envoi en cours...',
    footerSchoolName: 'École Nationale de Commerce et de Gestion de Fès',
    footerUniversityName: 'Université Sidi Mohamed Ben Abdellah — Fès',
    footerAffiliation:
      'Établissement public d’enseignement supérieur relevant du Ministère de l’Enseignement Supérieur, de la Recherche Scientifique et de l’Innovation (Royaume du Maroc).',
    footerColPortal: 'Portail & Accès',
    footerColInstitution: 'Liens institutionnels',
    footerColContact: 'Coordonnées',
    official: 'Site Officiel ENCG',
    university: 'Université USMBA',
    student: 'Portail Étudiant',
    professor: 'Espace Professeur',
    admin: 'Administration',
    trackDossier: 'Suivre mon dossier',
    recoverAccess: 'Récupération d’accès',
    rights: '© 2026 École Nationale de Commerce et de Gestion de Fès — USMBA. Tous droits réservés.',
    legalMeta: 'Système LMD · Protection des données (Loi 09-08 — CNDP)',
  },
  en: {
    utilityAffiliation: 'Sidi Mohamed Ben Abdellah University — Fes · Kingdom of Morocco',
    utilityShort: 'USMBA · Fes',
    officialSiteShort: 'www.encg.usmba.ac.ma',
    navAdmissions: 'Admissions',
    navFormations: 'Programs',
    navGuide: 'How to enroll',
    navSpaces: 'Spaces',
    navServices: 'Services',
    navFaq: 'FAQ',
    navContact: 'Contact',
    navDash: 'Dashboard',
    navLogin: 'Login',
    openNav: 'Open navigation',
    closeNav: 'Close navigation',
    light: 'Enable light mode',
    dark: 'Enable dark mode',
    heroKicker: 'Institutional Portal · ENCG Fes',
    heroTitle: 'Admissions, academic records, and campus services.',
    heroTitleCompact: 'Academic records, programs, and campus services.',
    heroDesc:
      'Official digital portal of the National School of Business and Management of Fes (ENCG Fes) for TAFEM and CNAEM admissions, LMD academic tracking, and administrative services for students, faculty, and staff.',
    heroDescCompact:
      'Official digital portal of the National School of Business and Management of Fes (ENCG Fes) for LMD academic tracking, timetables, examinations, and digital services for students, faculty, and staff.',
    btnLogin: 'Access my space',
    btnCalendar: 'Enrollment calendar',
    btnFormations: 'Explore programs',
    quickFormationsTitle: 'Programs & Degrees',
    quickFormationsSub: '9 ENCG majors · 9 University Masters · PhD LAREMEF',
    fact1Title: 'Grande École Program',
    fact1Sub: '5-year state degree (S1 to S10)',
    fact2Title: 'LMD Framework',
    fact2Sub: 'Grades, deliberation boards, and timetables',
    fact3Title: 'Verifiable Records',
    fact3Sub: 'Certificates and transcripts with QR verification',
    campusCaptionTitle: 'ENCG Fes Campus — USMBA',
    campusCaptionSub: 'Route d’Immouzer, Fes · Public Higher Education Institution',
    quickAccessHeading: 'Direct access',
    quickStudentTitle: 'Student Portal',
    quickStudentSub: 'Grades, schedules, and administrative certificates',
    quickProfTitle: 'Faculty Space',
    quickProfSub: 'Grade entry, attendance, course logs, and exam duty',
    quickCandidateTitle: 'TAFEM & CNAEM Applicants',
    quickCandidateSub: 'Application tracking and required documents',
    servicesKicker: 'Digital services',
    servicesTitle: 'Streamlined procedures and verifiable institutional records.',
    servicesDesc:
      'The portal brings together core academic workflows in a unified environment. Each role has scoped access, and official documents issued by the school carry a verifiable digital reference.',
    servicesBtn: 'Access my space',
    verifyQrBtn: 'Verify a QR document',
    servicesNote:
      'Official academic standing, module validation, and final graduation decisions remain exclusively under the authority of the institution’s examination boards.',
    pillars: [
      {
        code: '01',
        title: 'Academic file and LMD tracking',
        desc: 'Access published grades, section and tutorial group schedules, official exam convocations, and academic transcripts.',
      },
      {
        code: '02',
        title: 'Official documents and QR verification',
        desc: 'Request and download enrollment certificates and administrative records bearing a unique verifiable identifier.',
      },
      {
        code: '03',
        title: 'Integrated academic guidance',
        desc: 'In-portal support for academic regulations, course guidance, and structured routing of administrative inquiries.',
      },
    ],
    contactKicker: 'Contact & Inquiries',
    contactTitle: 'Contact the institution',
    contactSubtitle: 'Registrar’s Office, Admissions, and Administration',
    contactDesc:
      'For questions regarding admissions, your application file, or portal access, submit your inquiry below. Each request is logged with a tracking reference and routed to the appropriate office.',
    hours: 'Reception hours',
    address: 'Address',
    phone: 'Phone',
    email: 'Email',
    unknownAddress: 'ENCG Fes, Route d’Immouzer, P.O. Box A81 — 30000 Fes, Morocco',
    unknownPhone: '+212 535 62 29 32 / 0535 62 46 66',
    unknownEmail: 'communication.encg@usmba.ac.ma',
    sent: 'Request recorded',
    keepRef: 'Keep your reference',
    refHelp: 'The relevant department can use it to find your request.',
    sendAgain: 'Send another message',
    sendError: 'Your request could not be recorded. Try again.',
    formName: 'Full name',
    formNamePlaceholder: 'e.g. Mohammed Alaoui',
    formEmail: 'Email address',
    formEmailPlaceholder: 'name@example.ma',
    formSubject: 'Subject',
    chooseSubject: '— Select a subject —',
    subjectAdmission: 'Admissions and enrollment',
    subjectPlatform: 'Technical issue',
    subjectAccess: 'Account access or sign-in',
    subjectDocs: 'Missing document or incomplete application',
    subjectTraining: 'Program information',
    subjectOther: 'Other',
    formMsg: 'Message',
    formMsgPlaceholder: 'Describe your inquiry without sharing passwords or identity documents…',
    formBtn: 'Send message',
    sending: 'Sending…',
    footerSchoolName: 'National School of Business and Management of Fes',
    footerUniversityName: 'Sidi Mohamed Ben Abdellah University — Fes',
    footerAffiliation:
      'Public higher education institution under the Ministry of Higher Education, Scientific Research and Innovation (Kingdom of Morocco).',
    footerColPortal: 'Portal & Access',
    footerColInstitution: 'Institutional Links',
    footerColContact: 'Contact Details',
    official: 'Official ENCG website',
    university: 'USMBA University',
    student: 'Student portal',
    professor: 'Faculty portal',
    admin: 'Administration',
    trackDossier: 'Track my application',
    recoverAccess: 'Account recovery',
    rights: '© 2026 ENCG Fes — Sidi Mohamed Ben Abdellah University. All rights reserved.',
    legalMeta: 'LMD System · Data Protection (Law 09-08 — CNDP)',
  },
  ar: {
    utilityAffiliation: 'جامعة سيدي محمد بن عبد الله — فاس · المملكة المغربية',
    utilityShort: 'جامعة سيدي محمد بن عبد الله · فاس',
    officialSiteShort: 'www.encg.usmba.ac.ma',
    navAdmissions: 'القبول',
    navFormations: 'التكوينات',
    navGuide: 'التسجيل',
    navSpaces: 'الفضاءات',
    navServices: 'الخدمات',
    navFaq: 'الأسئلة',
    navContact: 'التواصل',
    navDash: 'لوحة التحكم',
    navLogin: 'تسجيل الدخول',
    openNav: 'فتح قائمة التنقل',
    closeNav: 'إغلاق قائمة التنقل',
    light: 'تفعيل الوضع الفاتح',
    dark: 'تفعيل الوضع الداكن',
    heroKicker: 'البوابة المؤسساتية · المدرسة الوطنية للتجارة والتسيير بفاس',
    heroTitle: 'الشؤون الدراسية، القبول والخدمات الجامعية.',
    heroTitleCompact: 'الشؤون الدراسية، التكوينات والخدمات الجامعية.',
    heroDesc:
      'البوابة الرقمية الرسمية للمدرسة الوطنية للتجارة والتسيير بفاس المخصصة للتسجيل عبر TAFEM وCNAEM، وتتبع المسار الجامعي LMD، والخدمات الإدارية لفائدة الطلبة والأساتذة والإدارة.',
    heroDescCompact:
      'البوابة الرقمية الرسمية للمدرسة الوطنية للتجارة والتسيير بفاس المخصصة لتتبع المسار الجامعي LMD، واستعمالات الزمن، والامتحانات والخدمات الإدارية لفائدة الطلبة والأساتذة والإدارة.',
    btnLogin: 'الولوج إلى فضائي',
    btnCalendar: 'رزنامة التسجيل',
    btnFormations: 'استكشاف التكوينات',
    quickFormationsTitle: 'التكوينات والمسالك',
    quickFormationsSub: '9 مسالك أساسية · 9 ماسترات جامعية · الدكتوراه',
    fact1Title: 'دبلوم المدرسة الوطنية',
    fact1Sub: 'تكوين أساسي باك+5 (من S1 إلى S10)',
    fact2Title: 'نظام LMD المعتمد',
    fact2Sub: 'النقط، المداولات واستعمالات الزمن',
    fact3Title: 'وثائق قابلة للتحقق',
    fact3Sub: 'شهادات وبيانات نقط برمز تحقق QR',
    campusCaptionTitle: 'المركب الجامعي ENCG فاس — USMBA',
    campusCaptionSub: 'طريق إيموزار، فاس · مؤسسة عمومية للتعليم العالي',
    quickAccessHeading: 'ولوج مباشر',
    quickStudentTitle: 'فضاء الطالب',
    quickStudentSub: 'النتائج، استعمال الزمن وطلبات الشهادات الإدارية',
    quickProfTitle: 'فضاء الأستاذ',
    quickProfSub: 'إدخال النقط، تتبع الغياب، دفتر النصوص والحراسة',
    quickCandidateTitle: 'المترشحون TAFEM وCNAEM',
    quickCandidateSub: 'تتبع الملف والوثائق المطلوبة للتسجيل',
    servicesKicker: 'الخدمات الرقمية',
    servicesTitle: 'رقمنة الإجراءات وموثوقية الوثائق الإدارية.',
    servicesDesc:
      'توحد البوابة مختلف المساطر البيداغوجية والإدارية في بيئة رقمية مؤمّنة، مع فضاء خاص لكل فئة ونظام تحقق إلكتروني للوثائق الصادرة عن المؤسسة.',
    servicesBtn: 'الولوج إلى فضائي',
    verifyQrBtn: 'التحقق من وثيقة عبر QR',
    servicesNote:
      'تظل القرارات البيداغوجية والمصادقة على الوحدات والنتائج النهائية من الاختصاص الحصري للجان المداولات الرسمية بالمؤسسة.',
    pillars: [
      {
        code: '01',
        title: 'الملف الأكاديمي وتتبع المسار LMD',
        desc: 'الاطلاع على النقط المصادق عليها، واستعمالات الزمن حسب الأفواج والمجموعات الفرعية، واستدعاءات الامتحانات.',
      },
      {
        code: '02',
        title: 'الوثائق الرسمية والتحقق عبر رمز QR',
        desc: 'طلب وتحميل الشهادات المدرسية والوثائق الإدارية المزودة بمعرّف رقمي فريد قابل للتحقق الإلكتروني.',
      },
      {
        code: '03',
        title: 'المواكبة البيداغوجية والإدارية',
        desc: 'توجيه مدمج داخل الفضاء الشخصي للاطلاع على الضوابط البيداغوجية وتوجيه الطلبات إلى المصالح المختصة.',
      },
    ],
    contactKicker: 'التواصل والتوجيه',
    contactTitle: 'التواصل مع المؤسسة',
    contactSubtitle: 'مصلحة الشؤون الطلابية، القبول والإدارة',
    contactDesc:
      'لأي استفسار حول القبول أو ملف التسجيل أو الولوج إلى البوابة، يرجى إرسال طلبكم عبر الاستمارة أسفله. يتم تسجيل كل طلب بمرجع خاص وإحالته على المصلحة المعنية.',
    hours: 'ساعات الاستقبال',
    address: 'العنوان',
    phone: 'الهاتف',
    email: 'البريد الإلكتروني',
    unknownAddress: 'المدرسة الوطنية للتجارة والتسيير بفاس، طريق إيموزار، ص.ب A81 — 30000 فاس، المغرب',
    unknownPhone: '0535 62 29 32 / 0535 62 46 66',
    unknownEmail: 'communication.encg@usmba.ac.ma',
    sent: 'تم تسجيل الطلب',
    keepRef: 'احتفظ بمرجع طلبك',
    refHelp: 'يستطيع القسم المعني العثور على طلبك بهذا المرجع.',
    sendAgain: 'إرسال رسالة أخرى',
    sendError: 'تعذر تسجيل طلبك. أعد المحاولة.',
    formName: 'الاسم الكامل',
    formNamePlaceholder: 'مثال: محمد العلوي',
    formEmail: 'البريد الإلكتروني',
    formEmailPlaceholder: 'name@example.ma',
    formSubject: 'موضوع الطلب',
    chooseSubject: '— اختر موضوعاً —',
    subjectAdmission: 'القبول والتسجيل',
    subjectPlatform: 'مشكلة تقنية',
    subjectAccess: 'الوصول إلى الحساب أو تسجيل الدخول',
    subjectDocs: 'وثيقة ناقصة أو ملف غير مكتمل',
    subjectTraining: 'معلومات عن التكوينات',
    subjectOther: 'موضوع آخر',
    formMsg: 'نص الرسالة',
    formMsgPlaceholder: 'اشرح طلبك بدقة دون إرسال كلمة المرور أو نسخ وثائق الهوية…',
    formBtn: 'إرسال الرسالة',
    sending: 'جارٍ الإرسال…',
    footerSchoolName: 'المدرسة الوطنية للتجارة والتسيير بفاس',
    footerUniversityName: 'جامعة سيدي محمد بن عبد الله — فاس',
    footerAffiliation:
      'مؤسسة عمومية للتعليم العالي تابعة لوزارة التعليم العالي والبحث العلمي والابتكار (المملكة المغربية).',
    footerColPortal: 'البوابة والولوج',
    footerColInstitution: 'روابط مؤسساتية',
    footerColContact: 'بيانات الاتصال',
    official: 'الموقع الرسمي للمدرسة',
    university: 'جامعة سيدي محمد بن عبد الله',
    student: 'بوابة الطلبة',
    professor: 'فضاء الأساتذة',
    admin: 'الإدارة',
    trackDossier: 'تتبع ملفي',
    recoverAccess: 'استعادة الولوج للحساب',
    rights: '© 2026 المدرسة الوطنية للتجارة والتسيير بفاس — جامعة سيدي محمد بن عبد الله. جميع الحقوق محفوظة.',
    legalMeta: 'نظام LMD · حماية المعطيات الشخصية (القانون 09-08 — CNDP)',
  },
};

type Lang = 'fr' | 'en' | 'ar';

export default function LandingPage() {
  const navigate = useNavigate();
  const publicPortal = usePublicPortal();
  const publicContact = publicPortal.isError ? undefined : publicPortal.data?.contact;
  const admissionsVisible = Boolean(publicPortal.data?.admissions_public_visible);
  const [contactError, setContactError] = useState(false);
  const [contactReference, setContactReference] = useState('');
  const { isAuthenticated } = useAuthStore();
  const { theme, setTheme } = useTheme();

  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const { i18n } = useTranslation();
  const lang = normalizeLocale(i18n.resolvedLanguage || i18n.language);
  const [formState, setFormState] = useState({ name: '', email: '', subject: '', message: '' });
  const [formSent, setFormSent] = useState(false);
  const [formSending, setFormSending] = useState(false);

  const t = dict[lang];
  const isRTL = lang === 'ar';

  const currentTheme =
    theme === 'system'
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
        ? 'dark'
        : 'light'
      : theme;

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 12);
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => {
      window.removeEventListener('scroll', handleScroll);
    };
  }, []);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormSending(true);
    setContactError(false);

    try {
      const response = await api.post('/contact', {
        name: formState.name,
        email: formState.email,
        subject: formState.subject || 'Contact depuis ENCG ERP',
        message: formState.message,
      });
      setFormSending(false);
      setContactReference(response.data?.reference || '');
      setFormSent(true);
      setFormState({ name: '', email: '', subject: '', message: '' });
    } catch (err) {
      console.error('Contact API error:', err);
      setFormSending(false);
      setContactError(true);
    }
  };

  return (
    <div
      lang={lang}
      dir={isRTL ? 'rtl' : 'ltr'}
      className="public-portal min-h-screen font-sans antialiased selection:bg-[#13294B] selection:text-white"
    >
      {/* ── Top Reading Progress Bar & Floating Back-to-Top ── */}
      <ScrollProgressAndTopButton lang={lang} />

      {/* ── Institutional Header & Navigation ── */}
      <nav
        onKeyDown={(event) => {
          if (event.key === 'Escape') setMobileMenuOpen(false);
        }}
        className={cn(
          'sticky top-0 z-50 w-full transition-shadow duration-200',
          scrolled && 'shadow-sm'
        )}
      >
        {/* Top Institutional Utility Bar — Bleu de Fès */}
        <div className="bg-[#0B1F3F] dark:bg-[#060E1C] text-slate-200">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 sm:px-6 py-2 text-xs">
            <div className="flex min-w-0 items-center gap-2">
              <KhatamStar className="h-3.5 w-3.5 shrink-0 text-[#DFA642]" />
              <span className="hidden md:inline truncate text-slate-100/95 font-medium">
                {t.utilityAffiliation}
              </span>
              <span className="md:hidden truncate text-slate-100/95 font-medium">
                {t.utilityShort}
              </span>
            </div>

            <div className="flex shrink-0 items-center gap-3">
              <a
                href="https://www.encg.usmba.ac.ma/"
                target="_blank"
                rel="noreferrer"
                className="hidden lg:inline-flex items-center gap-1 text-slate-300 hover:text-white transition-colors"
              >
                <span>{t.officialSiteShort}</span>
                <ExternalLink className="h-3 w-3 opacity-75" />
              </a>

              <span className="hidden lg:inline-block h-3.5 w-px bg-white/15" aria-hidden="true" />

              {/* Language Switcher (Desktop/Tablet) */}
              <div className="hidden sm:flex items-center gap-1" role="group" aria-label="Langue">
                {(['fr', 'en', 'ar'] as Lang[]).map((l) => (
                  <button
                    key={l}
                    type="button"
                    lang={l}
                    aria-label={LOCALE_META[l].label}
                    aria-pressed={lang === l}
                    onClick={() => void changeAppLanguage(l)}
                    className={cn(
                      'px-2 py-0.5 text-[11px] font-semibold uppercase rounded transition-colors cursor-pointer',
                      lang === l
                        ? 'bg-[#FCFBF8] text-[#0B1F3F]'
                        : 'text-slate-300 hover:text-white hover:bg-white/10'
                    )}
                  >
                    {l}
                  </button>
                ))}
              </div>

              <span className="hidden sm:inline-block h-3.5 w-px bg-white/15" aria-hidden="true" />

              {/* Theme Toggle */}
              <button
                type="button"
                onClick={() => setTheme(currentTheme === 'dark' ? 'light' : 'dark')}
                aria-label={currentTheme === 'dark' ? t.light : t.dark}
                className="inline-flex h-7 w-7 items-center justify-center rounded text-slate-300 hover:bg-white/10 hover:text-white transition-colors cursor-pointer"
              >
                {currentTheme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>
        </div>

        {/* Fine Fassi Zellij Architectural Border Frieze */}
        <ZelligeFrieze height={5} />

        {/* Main Institutional Header */}
        <div className="bg-[#FCFBF8]/95 dark:bg-[#0A1526]/95 backdrop-blur-md border-b border-[var(--portal-line)]">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-6 px-4 sm:px-6 py-3">
            {/* Official Crest & Wordmark */}
            <a href="#vision" className="flex shrink-0 items-center gap-3 focus-visible:rounded">
              <div className="flex h-12 sm:h-14 items-center rounded bg-white px-2 py-1 dark:ring-1 dark:ring-white/15">
                <img
                  src="/logo-encg.png"
                  alt="ENCG Fès — USMBA"
                  className="h-full w-auto max-w-[180px] sm:max-w-[225px] object-contain"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
              </div>
            </a>

            {/* Primary Navigation Links — Guaranteed Single-Line */}
            <div className="hidden xl:flex items-center gap-6 text-[0.875rem] font-medium text-[var(--portal-ink-muted)] whitespace-nowrap">
              {admissionsVisible && (
                <a href="#inscriptions" className="portal-nav-link whitespace-nowrap hover:text-[var(--portal-ink)]">
                  {t.navAdmissions}
                </a>
              )}
              <a href="#formations" className="portal-nav-link whitespace-nowrap hover:text-[var(--portal-ink)]">
                {t.navFormations}
              </a>
              {admissionsVisible && (
                <a href="#guide-inscription" className="portal-nav-link whitespace-nowrap hover:text-[var(--portal-ink)]">
                  {t.navGuide}
                </a>
              )}
              <a href="#ecosystem" className="portal-nav-link whitespace-nowrap hover:text-[var(--portal-ink)]">
                {t.navSpaces}
              </a>
              <a href="#ia" className="portal-nav-link whitespace-nowrap hover:text-[var(--portal-ink)]">
                {t.navServices}
              </a>
              <a href="#questions-frequentes" className="portal-nav-link whitespace-nowrap hover:text-[var(--portal-ink)]">
                {t.navFaq}
              </a>
              <a href="#contact" className="portal-nav-link whitespace-nowrap hover:text-[var(--portal-ink)]">
                {t.navContact}
              </a>
              <Link
                to="/clubs-encg"
                className="portal-nav-link whitespace-nowrap font-bold text-[#9E711C] dark:text-[#DFA642] hover:opacity-80"
              >
                {lang === 'ar' ? 'الأندية الطلابية' : lang === 'en' ? 'Clubs' : 'Clubs ENCG'}
              </Link>
            </div>

            {/* Right Actions */}
            <div className="flex shrink-0 items-center gap-2">
              {isAuthenticated ? (
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="portal-action portal-action-primary !min-h-10 !px-4 text-sm"
                >
                  {t.navDash}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="portal-action portal-action-primary !min-h-10 !px-4 text-sm"
                >
                  <LogIn className={cn('h-4 w-4', isRTL && 'rotate-180')} />
                  <span>{t.navLogin}</span>
                </button>
              )}

              <button
                type="button"
                aria-controls="public-mobile-navigation"
                aria-expanded={mobileMenuOpen}
                aria-label={mobileMenuOpen ? t.closeNav : t.openNav}
                onClick={() => setMobileMenuOpen((value) => !value)}
                className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--portal-line-strong)] bg-[var(--portal-surface-bg)] text-[var(--portal-ink)] xl:hidden cursor-pointer"
              >
                {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
              </button>
            </div>
          </div>

          {/* Mobile & Tablet Drawer */}
          {mobileMenuOpen && (
            <div
              id="public-mobile-navigation"
              className="border-t border-[var(--portal-line)] bg-[var(--portal-surface-bg)] px-4 sm:px-6 py-3 xl:hidden"
            >
              <div className="mx-auto grid max-w-7xl gap-1 text-sm sm:grid-cols-2">
                {[
                  ...(admissionsVisible ? [['#inscriptions', t.navAdmissions]] : []),
                  ['#formations', t.navFormations],
                  ...(admissionsVisible ? [['#guide-inscription', t.navGuide]] : []),
                  ['#ecosystem', t.navSpaces],
                  ['#ia', t.navServices],
                  ['#questions-frequentes', t.navFaq],
                  ['#contact', t.navContact],
                ].map(([href, label]) => (
                  <a
                    key={href}
                    href={href}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex min-h-11 items-center rounded-md px-3 font-medium text-[var(--portal-ink)] hover:bg-[var(--portal-tint)] transition-colors"
                  >
                    {label}
                  </a>
                ))}
              </div>
              <div className="mt-3 flex gap-2 border-t border-[var(--portal-line)] pt-3 sm:hidden">
                {(['fr', 'en', 'ar'] as Lang[]).map((value) => (
                  <button
                    key={value}
                    type="button"
                    lang={value}
                    aria-label={LOCALE_META[value].label}
                    aria-pressed={lang === value}
                    onClick={() => void changeAppLanguage(value)}
                    className={cn(
                      'min-h-10 flex-1 rounded-md text-xs font-semibold uppercase transition-colors cursor-pointer',
                      lang === value
                        ? 'bg-[#13294B] text-white'
                        : 'bg-[var(--portal-tint)] text-[var(--portal-ink-muted)]'
                    )}
                  >
                    {value}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </nav>

      {/* ── USMBA Official Flash Info Ticker (Live Admin Announcements + Fallback) ── */}
      <FlashInfoTicker lang={lang} announcements={publicPortal.data?.announcements} />

      {/* ── Institutional Hero with Fassi Zellij Composition ── */}
      <header
        id="vision"
        className="relative overflow-hidden border-b border-[var(--portal-line)] bg-[#FCFBF8] dark:bg-[#0A1526]"
      >
        <ZelligeHeroArt isRTL={isRTL} />

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 py-12 lg:py-16">
          <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12 lg:gap-12">
            {/* Editorial Copy Column */}
            <div className="lg:col-span-7 lg:pt-3">
              <p className="portal-kicker mb-5">{t.heroKicker}</p>

              <h1 className="portal-serif text-3xl sm:text-4xl lg:text-[3.2rem] font-semibold tracking-tight text-[var(--portal-ink)] leading-[1.12]">
                {admissionsVisible ? t.heroTitle : t.heroTitleCompact}
              </h1>

              <p className="mt-5 max-w-2xl text-base sm:text-[1.0625rem] leading-7 text-[var(--portal-ink-muted)]">
                {admissionsVisible ? t.heroDesc : t.heroDescCompact}
              </p>

              <div className="mt-8 flex flex-col sm:flex-row items-stretch sm:items-center gap-3.5">
                <button
                  type="button"
                  onClick={() => navigate(isAuthenticated ? '/dashboard' : '/login')}
                  className="portal-action portal-action-primary !px-6 !py-3 text-[0.9375rem]"
                >
                  <span>{isAuthenticated ? t.navDash : t.btnLogin}</span>
                  <ArrowRight className={cn('h-4 w-4', isRTL && 'rotate-180')} />
                </button>

                <button
                  type="button"
                  onClick={() =>
                    document
                      .getElementById(admissionsVisible ? 'inscriptions' : 'formations')
                      ?.scrollIntoView({ behavior: 'smooth' })
                  }
                  className="portal-action portal-action-secondary !px-6 !py-3 text-[0.9375rem]"
                >
                  <GraduationCap className="h-4 w-4 text-[var(--portal-teal)]" />
                  <span>{admissionsVisible ? t.btnCalendar : t.btnFormations}</span>
                </button>
              </div>

              {/* Institutional Key Facts Strip */}
              <div className="mt-10 grid grid-cols-1 gap-5 border-t border-[var(--portal-line)] pt-7 sm:grid-cols-3">
                <div>
                  <div className="text-sm font-semibold text-[var(--portal-ink)]">{t.fact1Title}</div>
                  <p className="mt-1 text-xs leading-5 text-[var(--portal-ink-muted)]">{t.fact1Sub}</p>
                </div>
                <div className="sm:border-s sm:border-[var(--portal-line)] sm:ps-5">
                  <div className="text-sm font-semibold text-[var(--portal-ink)]">{t.fact2Title}</div>
                  <p className="mt-1 text-xs leading-5 text-[var(--portal-ink-muted)]">{t.fact2Sub}</p>
                </div>
                <div className="sm:border-s sm:border-[var(--portal-line)] sm:ps-5">
                  <div className="text-sm font-semibold text-[var(--portal-ink)]">{t.fact3Title}</div>
                  <p className="mt-1 text-xs leading-5 text-[var(--portal-ink-muted)]">{t.fact3Sub}</p>
                </div>
              </div>
            </div>

            {/* Campus Visual & Direct Access Plate */}
            <div className="lg:col-span-5">
              <div className="portal-surface shadow-md shadow-[#0B1F3F]/8 dark:shadow-black/35">
                <ZelligeFrieze height={5} />
                <HeroCampusSlider lang={lang} isRTL={isRTL} />

                {/* Structured Direct Access List */}
                <div className="divide-y divide-[var(--portal-line)] bg-[var(--portal-surface-bg)]">
                  <div className="flex items-center gap-2 px-5 py-3 bg-[var(--portal-tint)] border-b border-[var(--portal-line)]">
                    <KhatamStar className="h-3 w-3 text-[#C88A1B]" />
                    <span className="portal-eyebrow">{t.quickAccessHeading}</span>
                  </div>

                  <Link
                    to="/login"
                    className="group flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-[var(--portal-tint)] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--portal-ink)] group-hover:text-[#133A72] dark:group-hover:text-white">
                        {t.quickStudentTitle}
                      </div>
                      <div className="mt-0.5 text-xs text-[var(--portal-ink-muted)] truncate">
                        {t.quickStudentSub}
                      </div>
                    </div>
                    <ArrowUpRight className={cn('h-4 w-4 shrink-0 text-[var(--portal-ink-muted)] group-hover:text-[var(--portal-crimson)] transition-colors', isRTL && '-scale-x-100')} />
                  </Link>

                  <Link
                    to="/login"
                    className="group flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-[var(--portal-tint)] transition-colors"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-semibold text-[var(--portal-ink)] group-hover:text-[#133A72] dark:group-hover:text-white">
                        {t.quickProfTitle}
                      </div>
                      <div className="mt-0.5 text-xs text-[var(--portal-ink-muted)] truncate">
                        {t.quickProfSub}
                      </div>
                    </div>
                    <ArrowUpRight className={cn('h-4 w-4 shrink-0 text-[var(--portal-ink-muted)] group-hover:text-[var(--portal-teal)] transition-colors', isRTL && '-scale-x-100')} />
                  </Link>

                  {admissionsVisible ? (
                    <Link
                      to="/admissions/mon-dossier"
                      className="group flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-[var(--portal-tint)] transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--portal-ink)] group-hover:text-[#133A72] dark:group-hover:text-white">
                          {t.quickCandidateTitle}
                        </div>
                        <div className="mt-0.5 text-xs text-[var(--portal-ink-muted)] truncate">
                          {t.quickCandidateSub}
                        </div>
                      </div>
                      <ArrowUpRight className={cn('h-4 w-4 shrink-0 text-[var(--portal-ink-muted)] group-hover:text-[var(--portal-ochre)] transition-colors', isRTL && '-scale-x-100')} />
                    </Link>
                  ) : (
                    <a
                      href="#formations"
                      className="group flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-[var(--portal-tint)] transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-semibold text-[var(--portal-ink)] group-hover:text-[#133A72] dark:group-hover:text-white">
                          {t.quickFormationsTitle}
                        </div>
                        <div className="mt-0.5 text-xs text-[var(--portal-ink-muted)] truncate">
                          {t.quickFormationsSub}
                        </div>
                      </div>
                      <ArrowUpRight className={cn('h-4 w-4 shrink-0 text-[var(--portal-ink-muted)] group-hover:text-[var(--portal-ochre)] transition-colors', isRTL && '-scale-x-100')} />
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main>
        {/* ── USMBA Plateformes & E-Services Ribbon ── */}
        <UsmbaEservicesStrip lang={lang} isRTL={isRTL} admissionsVisible={admissionsVisible} />

        {/* ── Official Notices & Updates Grid (FLS-Inspired) ── */}
        <OfficialNoticesGrid
          lang={lang}
          isRTL={isRTL}
          announcements={publicPortal.data?.announcements}
          admissionsVisible={admissionsVisible}
        />

        {/* ── Admissions Calendar, Official Notices & Registration Guide (Admin-controlled) ── */}
        {admissionsVisible && (
          <>
            <AdmissionCalendarPanel lang={lang} />
            <PublicAdmissionsInformation lang={lang} />
            <TafemAdmissibilitySection isRtl={isRTL} />
          </>
        )}

        {/* ── ENCG Fès en Chiffres (Animated) & Formations Accréditées ── */}
        <EncgFiguresAndFormations lang={lang} isRTL={isRTL} admissionsVisible={admissionsVisible} />

        {/* ── User Spaces / Roles ── */}
        <div id="ecosystem" className="scroll-mt-28">
          <RoleJourneySection lang={lang} isRTL={isRTL} />
        </div>

        {/* ── Digital Services & Institutional Reliability ── */}
        <section
          id="ia"
          className="relative overflow-hidden scroll-mt-28 border-y border-[var(--portal-line)] bg-[#FCFBF8] dark:bg-[#0A1526] py-16 lg:py-20"
        >
          <ZelligeCornerWatermark side="end" />
          <div className="relative z-10 mx-auto grid max-w-7xl grid-cols-1 items-start gap-12 px-4 sm:px-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="portal-kicker mb-4">{t.servicesKicker}</p>
              <h2 className="portal-heading">{t.servicesTitle}</h2>
              <p className="mt-4 text-base leading-7 text-[var(--portal-ink-muted)]">
                {t.servicesDesc}
              </p>

              <div className="mt-7 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate(isAuthenticated ? '/dashboard' : '/login')}
                  className="portal-action portal-action-primary"
                >
                  <span>{t.servicesBtn}</span>
                  <ArrowRight className={cn('h-4 w-4', isRTL && 'rotate-180')} />
                </button>
                <Link to="/verify" className="portal-action portal-action-secondary">
                  <FileCheck2 className="h-4 w-4 text-[var(--portal-teal)]" />
                  <span>{t.verifyQrBtn}</span>
                </Link>
              </div>

              <div className="mt-7 flex items-start gap-3 rounded-lg border border-[var(--portal-line)] bg-[var(--portal-tint)] p-4 text-xs leading-5 text-[var(--portal-ink-muted)]">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[var(--portal-navy)] dark:text-blue-300" />
                <p>{t.servicesNote}</p>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="portal-surface divide-y divide-[var(--portal-line)]">
                {t.pillars.map((pillar, index) => {
                  const Icon = index === 0 ? UserCheck : index === 1 ? FileCheck2 : ShieldCheck;
                  return (
                    <div key={pillar.code} className="flex items-start gap-5 p-6">
                      <div className="flex flex-col items-center gap-2 shrink-0">
                        <span className="font-mono text-xs font-semibold text-[var(--portal-crimson)]">
                          {pillar.code}
                        </span>
                        <span className="portal-icon">
                          <Icon className="h-4 w-4" />
                        </span>
                      </div>
                      <div>
                        <h3 className="text-base font-semibold text-[var(--portal-ink)]">
                          {pillar.title}
                        </h3>
                        <p className="mt-1.5 text-sm leading-6 text-[var(--portal-ink-muted)]">
                          {pillar.desc}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        {/* ── FAQ ── */}
        <div id="questions-frequentes" className="scroll-mt-28">
          <FaqSection lang={lang} isRTL={isRTL} admissionsVisible={admissionsVisible} />
        </div>

        {/* ── Contact & Support Desk ── */}
        <section
          id="contact"
          className="relative overflow-hidden scroll-mt-28 border-t border-[var(--portal-line)] bg-[#FCFBF8] dark:bg-[#0A1526] py-16 lg:py-20"
        >
          <ZelligeCornerWatermark side="start" />
          <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6">
            <div className="grid grid-cols-1 items-start gap-10 lg:grid-cols-12">
              {/* Institutional Contact Directory */}
              <div className="lg:col-span-5">
                <p className="portal-kicker mb-4">{t.contactKicker}</p>
                <h2 className="portal-heading">{t.contactTitle}</h2>
                <p className="mt-2 text-sm font-medium text-[var(--portal-ink)]">
                  {t.contactSubtitle}
                </p>
                <p className="mt-4 text-sm leading-6 text-[var(--portal-ink-muted)]">
                  {t.contactDesc}
                </p>

                <dl className="mt-8 divide-y divide-[var(--portal-line)] border-y border-[var(--portal-line)]">
                  {publicContact?.hours && (
                    <div className="flex items-start gap-3.5 py-4">
                      <span className="portal-icon !h-9 !w-9">
                        <Clock className="h-4 w-4" />
                      </span>
                      <div>
                        <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--portal-ink-muted)]">
                          {t.hours}
                        </dt>
                        <dd className="mt-1 whitespace-pre-line text-sm text-[var(--portal-ink)]">
                          {publicContact.hours}
                        </dd>
                      </div>
                    </div>
                  )}

                  <div className="flex items-start gap-3.5 py-4">
                    <span className="portal-icon !h-9 !w-9">
                      <MapPin className="h-4 w-4" />
                    </span>
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--portal-ink-muted)]">
                        {t.address}
                      </dt>
                      <dd className="mt-1 text-sm text-[var(--portal-ink)] leading-relaxed">
                        {publicContact?.address || t.unknownAddress}
                      </dd>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5 py-4">
                    <span className="portal-icon !h-9 !w-9">
                      <Phone className="h-4 w-4" />
                    </span>
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--portal-ink-muted)]">
                        {t.phone}
                      </dt>
                      <dd className="mt-1 text-sm text-[var(--portal-ink)]" dir="ltr">
                        {publicContact?.phone || t.unknownPhone}
                      </dd>
                    </div>
                  </div>

                  <div className="flex items-start gap-3.5 py-4">
                    <span className="portal-icon !h-9 !w-9">
                      <Mail className="h-4 w-4" />
                    </span>
                    <div>
                      <dt className="text-xs font-semibold uppercase tracking-wide text-[var(--portal-ink-muted)]">
                        {t.email}
                      </dt>
                      <dd className="mt-1 text-sm text-[var(--portal-ink)]" dir="ltr">
                        {publicContact?.email || t.unknownEmail}
                      </dd>
                    </div>
                  </div>
                </dl>
              </div>

              {/* Contact Form */}
              <div className="lg:col-span-7">
                <div className="portal-surface">
                  {formSent ? (
                    <div className="flex flex-col items-center justify-center gap-4 px-6 py-14 text-center">
                      <div className="flex h-14 w-14 items-center justify-center rounded-full border border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-400">
                        <CheckCircle2 className="h-7 w-7" />
                      </div>
                      <h3 className="portal-serif text-2xl font-semibold text-[var(--portal-ink)]">
                        {t.sent}
                      </h3>
                      <p role="status" className="max-w-md text-sm leading-6 text-[var(--portal-ink-muted)]">
                        {t.keepRef}{' '}
                        <strong dir="ltr" className="font-mono text-[var(--portal-ink)]">
                          {contactReference}
                        </strong>
                        . {t.refHelp}
                      </p>
                      <button
                        type="button"
                        onClick={() => setFormSent(false)}
                        className="portal-action portal-action-secondary mt-2"
                      >
                        {t.sendAgain}
                      </button>
                    </div>
                  ) : (
                    <form onSubmit={handleFormSubmit} className="p-6 sm:p-8 space-y-5">
                      {contactError && (
                        <p
                          role="alert"
                          className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                        >
                          {t.sendError}
                        </p>
                      )}

                      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                        <div>
                          <label
                            htmlFor="public-contact-name"
                            className="mb-1.5 block text-sm font-medium text-[var(--portal-ink)]"
                          >
                            {t.formName}
                          </label>
                          <input
                            id="public-contact-name"
                            type="text"
                            required
                            maxLength={255}
                            value={formState.name}
                            onChange={(e) =>
                              setFormState((s) => ({ ...s, name: e.target.value }))
                            }
                            placeholder={t.formNamePlaceholder}
                            className="portal-input"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="public-contact-email"
                            className="mb-1.5 block text-sm font-medium text-[var(--portal-ink)]"
                          >
                            {t.formEmail}
                          </label>
                          <input
                            id="public-contact-email"
                            type="email"
                            required
                            maxLength={255}
                            value={formState.email}
                            onChange={(e) =>
                              setFormState((s) => ({ ...s, email: e.target.value }))
                            }
                            placeholder={t.formEmailPlaceholder}
                            className="portal-input"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="public-contact-subject"
                          className="mb-1.5 block text-sm font-medium text-[var(--portal-ink)]"
                        >
                          {t.formSubject}
                        </label>
                        <select
                          id="public-contact-subject"
                          value={formState.subject}
                          onChange={(e) =>
                            setFormState((s) => ({ ...s, subject: e.target.value }))
                          }
                          className="portal-input"
                        >
                          <option value="">{t.chooseSubject}</option>
                          <option value="admission">{t.subjectAdmission}</option>
                          <option value="platform">{t.subjectPlatform}</option>
                          <option value="access">{t.subjectAccess}</option>
                          <option value="documents">{t.subjectDocs}</option>
                          <option value="formation">{t.subjectTraining}</option>
                          <option value="autre">{t.subjectOther}</option>
                        </select>
                      </div>

                      <div>
                        <label
                          htmlFor="public-contact-message"
                          className="mb-1.5 block text-sm font-medium text-[var(--portal-ink)]"
                        >
                          {t.formMsg}
                        </label>
                        <textarea
                          id="public-contact-message"
                          maxLength={10000}
                          rows={5}
                          required
                          value={formState.message}
                          onChange={(e) =>
                            setFormState((s) => ({ ...s, message: e.target.value }))
                          }
                          placeholder={t.formMsgPlaceholder}
                          className="portal-input resize-y"
                        />
                      </div>

                      <div className="pt-1">
                        <button
                          type="submit"
                          disabled={formSending}
                          className="portal-action portal-action-primary w-full sm:w-auto !px-7 disabled:opacity-65 disabled:cursor-not-allowed"
                        >
                          {formSending ? (
                            <>
                              <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                              <span>{t.sending}</span>
                            </>
                          ) : (
                            <>
                              <Send className="h-4 w-4" />
                              <span>{t.formBtn}</span>
                            </>
                          )}
                        </button>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Official ENCG Fès Mobile App Download & QR Code Section ── */}
        <MobileAppDownloadSection lang={lang} isRTL={isRTL} />
      </main>

      {/* ── Institutional University Footer with Fassi Zellij Heritage ── */}
      <footer className="relative overflow-hidden zellige-footer-backdrop text-slate-300">
        {/* Authentic Fassi Zellij Ceramic Mosaic Crown Frieze */}
        <ZelligeFrieze height={10} />
        <ZelligeCornerWatermark side="end" inverted />

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 pt-14 pb-8">
          <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12">
            {/* Institution Identity */}
            <div className="lg:col-span-4 space-y-4">
              <div className="inline-flex rounded bg-white px-3 py-2">
                <img
                  src="/logo-encg.png"
                  alt="ENCG Fès — USMBA"
                  className="h-12 w-auto object-contain"
                  onError={(e) => {
                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                  }}
                />
              </div>

              <div>
                <p className="text-sm font-semibold text-white">{t.footerSchoolName}</p>
                <p className="text-xs text-slate-300/90 mt-0.5">{t.footerUniversityName}</p>
              </div>

              <p className="text-xs leading-6 text-slate-400 max-w-sm">
                {t.footerAffiliation}
              </p>
            </div>

            {/* Portal & Spaces */}
            <div className="lg:col-span-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
                {t.footerColPortal}
              </h3>
              <ul className="space-y-2.5 text-sm">
                {admissionsVisible ? (
                  <>
                    <li>
                      <a href="#inscriptions" className="text-slate-300 hover:text-white transition-colors">
                        {t.navAdmissions}
                      </a>
                    </li>
                    <li>
                      <a href="#guide-inscription" className="text-slate-300 hover:text-white transition-colors">
                        {t.navGuide}
                      </a>
                    </li>
                    <li>
                      <Link to="/admissions/mon-dossier" className="text-slate-300 hover:text-white transition-colors">
                        {t.trackDossier}
                      </Link>
                    </li>
                  </>
                ) : (
                  <>
                    <li>
                      <a href="#formations" className="text-slate-300 hover:text-white transition-colors">
                        {t.navFormations}
                      </a>
                    </li>
                    <li>
                      <a href="#ia" className="text-slate-300 hover:text-white transition-colors">
                        {t.navServices}
                      </a>
                    </li>
                  </>
                )}
                <li>
                  <Link to="/login" className="text-slate-300 hover:text-white transition-colors">
                    {t.student}
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="text-slate-300 hover:text-white transition-colors">
                    {t.professor}
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="text-slate-300 hover:text-white transition-colors">
                    {t.admin}
                  </Link>
                </li>
              </ul>
            </div>

            {/* Institutional Links */}
            <div className="lg:col-span-2">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
                {t.footerColInstitution}
              </h3>
              <ul className="space-y-2.5 text-sm">
                <li>
                  <a
                    href="https://www.encg.usmba.ac.ma/"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors"
                  >
                    <span>{t.official}</span>
                    <ExternalLink className="h-3 w-3 opacity-65" />
                  </a>
                </li>
                <li>
                  <a
                    href="https://usmba.ac.ma"
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-slate-300 hover:text-white transition-colors"
                  >
                    <span>{t.university}</span>
                    <ExternalLink className="h-3 w-3 opacity-65" />
                  </a>
                </li>
                <li>
                  <a href="#questions-frequentes" className="text-slate-300 hover:text-white transition-colors">
                    {t.navFaq}
                  </a>
                </li>
                <li>
                  <Link to="/forgot-password" className="text-slate-300 hover:text-white transition-colors">
                    {t.recoverAccess}
                  </Link>
                </li>
              </ul>
            </div>

            {/* Official Contact Details */}
            <div className="lg:col-span-3">
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white mb-4">
                {t.footerColContact}
              </h3>
              <ul className="space-y-3 text-sm text-slate-300">
                <li className="flex items-start gap-2.5">
                  <MapPin className="mt-1 h-4 w-4 shrink-0 text-slate-400" />
                  <span className="leading-6">{publicContact?.address || t.unknownAddress}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Phone className="h-4 w-4 shrink-0 text-slate-400" />
                  <span dir="ltr">{publicContact?.phone || t.unknownPhone}</span>
                </li>
                <li className="flex items-center gap-2.5">
                  <Mail className="h-4 w-4 shrink-0 text-slate-400" />
                  <span dir="ltr">{publicContact?.email || t.unknownEmail}</span>
                </li>
                {publicContact?.hours && (
                  <li className="flex items-start gap-2.5">
                    <Clock className="mt-1 h-4 w-4 shrink-0 text-slate-400" />
                    <span className="whitespace-pre-line text-xs leading-5 text-slate-400">
                      {publicContact.hours}
                    </span>
                  </li>
                )}
              </ul>
            </div>
          </div>

          {/* Legal & Institutional Bottom Bar */}
          <div className="mt-12 flex flex-col items-start justify-between gap-3 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center">
            <p>{t.rights}</p>
            <p>{t.legalMeta}</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
