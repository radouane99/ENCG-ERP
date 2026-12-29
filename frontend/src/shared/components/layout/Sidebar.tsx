import { useState, useMemo, useRef, useEffect } from 'react';
import { NavLink, useNavigate, useLocation } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useAuthStore } from '@stores/authStore';
import { cn } from '@shared/lib/utils';
import { KhatamStar, ZelligeFrieze } from './FassiZelligeMotifs';
import { LayoutDashboard, Users, GraduationCap, BookOpen, Calendar, ClipboardList, Award, Settings, SlidersHorizontal, Rocket, ChevronRight, ChevronDown, Briefcase, Clock, UserPlus, Target, ScanLine, CalendarDays, Activity, Kanban, MapPin, Crown, Book, BrainCircuit, Landmark, ShieldCheck, Globe, PlaneTakeoff, Lock, Compass, X, IdCard, Eye, Calculator, TrendingUp, Search, BellRing, UserX, Gavel, CalendarCheck, MailCheck, FileEdit, UserCog, UserCheck, Clock3, DoorOpen, HeartHandshake, CreditCard, Stamp, FilterX, Archive, Key, Mic, ArrowRightLeft, Scale, RefreshCw } from 'lucide-react';

interface NavItem {
  label: string
  labelAr?: string
  href: string
  icon: React.ElementType
  badge?: string
  roles?: string[]
}

interface NavGroup {
  groupTitle: string
  groupTitleAr?: string
  items: NavItem[]
}

// Professional, structured, and modular navigation architecture for ENCG ERP
const navigation: (NavItem | NavGroup)[] = [
  // ── TABLEAU DE BORD GLOBAL ──
  {
    label: 'Tableau de Bord',
    labelAr: 'لوحة التحكم الرئيسية',
    href: '/dashboard',
    icon: LayoutDashboard
  },

  // ── 1. PILOTAGE, STRATÉGIE & DÉCISION ──
  {
    groupTitle: 'PILOTAGE & STRATÉGIE',
    groupTitleAr: 'القيادة والاستراتيجية',
    items: [
      { label: 'Bureau du Jour (Mode Rapide)', labelAr: 'مكتب اليوم السريع', href: '/admin/today', icon: Clock, badge: 'SIMPLE', roles: ['super-admin', 'institution-admin', 'director', 'scolarite'] },
      { label: 'Pilotage Académique', labelAr: 'القيادة الأكاديمية', href: '/admin/pilotage', icon: Target, roles: ['super-admin', 'institution-admin', 'director'] },
      { label: 'Tableau des Alertes', labelAr: 'مركز التنبيهات المركزي', href: '/admin/alerts', icon: BellRing, roles: ['super-admin', 'institution-admin', 'director'] },
      { label: 'Rapport Ministère MESRSFC', labelAr: 'تقرير الوزارة الرسمي', href: '/admin/ministry-report', icon: Landmark, roles: ['super-admin', 'institution-admin', 'director'] },
      { label: 'Analytique & Prédictions', labelAr: 'التحليلات والتوقعات', href: '/admin/predictive-analytics', icon: BrainCircuit, roles: ['super-admin', 'institution-admin'] },
      { label: 'Indicateurs Financiers', labelAr: 'المؤشرات المالية', href: '/admin/finance-dashboard', icon: Calculator, roles: ['super-admin', 'institution-admin'] },
      { label: 'Évaluations Enseignements', labelAr: 'تقييم الدروس والأساتذة', href: '/admin/evaluations', icon: Award, badge: 'ANEAQ', roles: ['super-admin', 'institution-admin', 'director', 'department-head', 'filiere-head'] },
    ]
  },

  // ── 2. GUICHET, SCOLARITÉ & ÉTUDIANTS ──
  {
    groupTitle: 'SCOLARITÉ & ÉTUDIANTS',
    groupTitleAr: 'الشؤون الطلابية والمسالك',
    items: [
      { label: 'Guichet Unique & Demandes', labelAr: 'الشباك والطلبات الإدارية', href: '/admin/guichet', icon: ClipboardList, badge: 'SLA', roles: ['super-admin', 'institution-admin', 'director', 'scolarite'] },
      { label: 'Registre des documents PDF', labelAr: 'سجل الوثائق الرقمية', href: '/admin/document-registry', icon: FileEdit, roles: ['super-admin', 'institution-admin', 'director', 'scolarite'] },
      { label: 'Gestion des Étudiants', labelAr: 'إدارة الطلبة', href: '/admin/students', icon: Users, roles: ['super-admin', 'institution-admin', 'director', 'scolarite'] },
      { label: 'Étudiants Suspendus', labelAr: 'الطلبة الموقوفون', href: '/admin/students?status=suspended', icon: UserX, roles: ['super-admin', 'institution-admin', 'director', 'scolarite'] },
      { label: 'Retrait Dossiers / Bac', labelAr: 'سحب ملفات الطلبة والبكالوريا', href: '/admin/dossier-withdrawals', icon: Archive, badge: 'Bac', roles: ['super-admin', 'institution-admin', 'director', 'scolarite'] },
      { label: 'Cachet du Directeur', labelAr: 'خاتم وتوقيع المدير', href: '/admin/settings#director-stamp', icon: Stamp, roles: ['super-admin', 'institution-admin', 'director'] },
      { label: 'Nouvelles inscriptions (TAFEM / CNAEM)', labelAr: 'التسجيل الجديد وطافيم', href: '/academic/enrollments', icon: UserPlus, badge: 'Nouveaux', roles: ['super-admin', 'institution-admin', 'director', 'scolarite'] },
      { label: 'Réinscriptions (Anciens)', labelAr: 'إعادة تسجيل القدامى', href: '/admin/reinscriptions', icon: RefreshCw, badge: '2A-5A', roles: ['super-admin', 'institution-admin', 'director', 'scolarite'] },
      { label: 'Lauréats & diplomations', labelAr: 'الخريجون والتخرج', href: '/alumni/dashboard', icon: Award, roles: ['super-admin', 'institution-admin', 'director', 'scolarite', 'pedagogy_officer'] },
      { label: 'Gestion des Filières & LMD', labelAr: 'إدارة المسالك والشعب', href: '/academic/filieres', icon: GraduationCap, badge: 'LMD', roles: ['super-admin', 'institution-admin', 'director', 'scolarite'] },
      { label: 'Gestion des Modules & ECM', labelAr: 'إدارة المواد والمقررات', href: '/academic/modules', icon: BookOpen, badge: 'LMD', roles: ['super-admin', 'institution-admin', 'director', 'scolarite'] },
      { label: 'Cartes Étudiants & Pass', labelAr: 'بطاقات الطلبة الرقمية', href: '/admin/student-cards', icon: IdCard, badge: 'Pass', roles: ['super-admin', 'institution-admin', 'director', 'scolarite'] },
      { label: 'Cartes Pro (Personnel)', labelAr: 'البطاقات المهنية للإدارة', href: '/admin/staff-cards', icon: Stamp, badge: 'État', roles: ['super-admin', 'institution-admin', 'director', 'scolarite'] },
      { label: 'Crédits & Dérogations LMD', labelAr: 'الأرصدة والاستثناءات', href: '/academic/credits-derogations', icon: Scale, roles: ['super-admin', 'institution-admin', 'director', 'scolarite'] },
      { label: 'Calendrier Académique', labelAr: 'الرزنامة الجامعية', href: '/admin/academic-calendar', icon: CalendarDays, roles: ['super-admin', 'institution-admin', 'director', 'scolarite'] },
      { label: 'Suivi des Absences', labelAr: 'تتبع الغيابات', href: '/admin/absences', icon: UserX, roles: ['super-admin', 'institution-admin', 'director', 'scolarite'] },
      { label: 'Conseil de Discipline', labelAr: 'مجلس التأديب', href: '/discipline', icon: Gavel, roles: ['super-admin', 'institution-admin', 'director', 'discipline-committee'] },
    ]
  },

  // ── 3. EXAMENS, NOTES & DÉLIBÉRATIONS ──
  {
    groupTitle: 'EXAMENS & DÉLIBÉRATIONS',
    groupTitleAr: 'الامتحانات والمداولات',
    items: [
      { label: 'Planification des Examens', labelAr: 'برمجة الامتحانات', href: '/admin/exams', icon: CalendarCheck, roles: ['super-admin', 'institution-admin', 'director', 'scolarite'] },
      { label: 'Gestion des Convocations', labelAr: 'إدارة الاستدعاءات', href: '/admin/convocations', icon: MailCheck, roles: ['super-admin', 'institution-admin', 'director', 'scolarite'] },
      { label: 'Scanner QR des Présences', labelAr: 'ماسح الحضور بالباركود', href: '/admin/exams/scan', icon: ScanLine, badge: 'QR', roles: ['super-admin', 'institution-admin', 'director', 'scolarite'] },
      { label: 'Saisie des Notes & Rattrapages', labelAr: 'إدخال النقاط والتدارك', href: '/admin/grades', icon: FileEdit, roles: ['super-admin', 'institution-admin', 'director', 'department-head', 'filiere-head', 'scolarite'] },
      { label: 'Délibérations & PVs Apogée', labelAr: 'المداولات ومحاضر أبوجي', href: '/admin/grades/pv', icon: Calculator, badge: 'LMD', roles: ['super-admin', 'institution-admin', 'director', 'department-head', 'filiere-head', 'scolarite'] },
      { label: 'Réclamations & Recours (48h)', labelAr: 'شكايات ومراجعة النقاط', href: '/admin/grade-appeals', icon: Scale, badge: '48h', roles: ['super-admin', 'institution-admin', 'director', 'department-head', 'filiere-head', 'scolarite'] },
      { label: 'Orientation & Spécialités S6/S7', labelAr: 'توجيه واختيار الشعب', href: '/admin/specialty-allocation', icon: Compass, badge: 'LMD', roles: ['super-admin', 'institution-admin', 'director', 'scolarite'] },
      { label: 'Sessions de Rattrapage', labelAr: 'دورة الاستدراك', href: '/admin/retake', icon: RefreshCw, roles: ['super-admin', 'institution-admin', 'director', 'scolarite'] },
      { label: 'Archives PVs & Émargements', labelAr: 'أرشيف المحاضر والتوقيعات', href: '/admin/exams/pv-archive', icon: Archive, badge: 'PV', roles: ['super-admin', 'institution-admin', 'director', 'scolarite'] },
      { label: 'Verrouillage des Épreuves', labelAr: 'قفل الاختبارات والنتائج', href: '/admin/exam-locking', icon: Lock, roles: ['super-admin', 'institution-admin', 'director'] },
    ]
  },

  // ── 4. CORPS ENSEIGNANT & EMPLOIS DU TEMPS ──
  {
    groupTitle: 'ENSEIGNANTS & PLANNINGS',
    groupTitleAr: 'الأساتذة واستعمالات الزمن',
    items: [
      { label: 'Corps Enseignant & Vacataires', labelAr: 'هيئة التدريس والأساتذة', href: '/professors', icon: UserCheck, roles: ['super-admin', 'institution-admin', 'hr-officer'] },
      { label: 'Parapheur Électronique', labelAr: 'المحفظة الإلكترونية وأوامر المهمة', href: '/admin/parapheur', icon: Stamp, badge: 'RH', roles: ['super-admin', 'institution-admin', 'director', 'department-head', 'hr-officer'] },
      { label: 'Affectations Pédagogiques', labelAr: 'التوزيع البيداغوجي للمواد', href: '/admin/professor-assignments', icon: ClipboardList, roles: ['super-admin', 'institution-admin', 'department-head', 'director'] },
      { label: 'Emplois du Temps & Planification', labelAr: 'استعمالات الزمن والتخطيط', href: '/admin/ai-timetable-scheduler', icon: Calendar, badge: 'EDT', roles: ['super-admin', 'institution-admin', 'director', 'department-head', 'filiere-head', 'scolarite'] },
      { label: 'Demandes de changement EDT', labelAr: 'طلبات تغيير استعمال الزمن', href: '/admin/schedule-change-requests', icon: Calendar, roles: ['super-admin', 'institution-admin', 'director', 'department-head', 'filiere-head', 'scolarite'] },
      { label: 'Substitutions & Remplacements', labelAr: 'التعويضات والنيابات', href: '/admin/substitutions', icon: ArrowRightLeft, roles: ['super-admin', 'institution-admin', 'director', 'department-head'] },
      { label: 'Disponibilités & Conflits', labelAr: 'أوقات التوفر وطلبات التعديل', href: '/admin/professor-availability', icon: Clock3, roles: ['super-admin', 'institution-admin', 'director', 'hr-officer'] },
      { label: 'Cahiers de Textes', labelAr: 'دفاتر النصوص الجامعية', href: '/admin/textbooks', icon: Book, roles: ['super-admin', 'institution-admin', 'director', 'department-head'] },
    ]
  },

  // ── 5. CAMPUS, STAGES & VIE ÉTUDIANTE ──
  {
    groupTitle: 'CAMPUS, STAGES & PFE',
    groupTitleAr: 'الحرم الجامعي ومشاريع التخرج',
    items: [
      { label: 'Hub Stages, PFE & Soutenances', labelAr: 'مسار التداريب ومناقشات التخرج', href: '/admin/pfe-workflow', icon: Kanban, badge: 'PFE', roles: ['super-admin', 'institution-admin', 'director'] },
      { label: 'Campus, Salles & Réservations', labelAr: 'القاعات والمدرجات والحجوزات', href: '/infrastructure/classrooms', icon: DoorOpen, roles: ['super-admin', 'institution-admin', 'director', 'scolarite'] },
      { label: 'Clubs & Vie Étudiante', labelAr: 'الأندية والأنشطة الطلابية', href: '/admin/clubs', icon: HeartHandshake, roles: ['super-admin', 'institution-admin', 'director'] },
      { label: 'Communication & Pilotage Clubs', labelAr: 'التواصل وتدبير الأندية والأنشطة', href: '/admin/clubs-communication', icon: Award, badge: 'Clubs', roles: ['super-admin', 'institution-admin', 'director'] },
      { label: 'Budgets & Dépenses Clubs', labelAr: 'ميزانيات ومصاريف الأندية', href: '/admin/club-finance', icon: Calculator, roles: ['super-admin', 'institution-admin', 'director', 'communication-clubs'] },
      { label: 'Demandes Salles Clubs', labelAr: 'طلبات القاعات للأندية', href: '/admin/clubs-room-requests', icon: DoorOpen, roles: ['super-admin', 'institution-admin', 'director', 'communication-clubs'] },
      { label: 'Mobilité Internationale', labelAr: 'برامج التبادل والحركية', href: '/admin/mobility', icon: PlaneTakeoff, roles: ['super-admin', 'institution-admin', 'director'] },
      { label: 'Bibliothèque & Prêts', labelAr: 'المكتبة وإدارة الإعارات', href: '/admin/library', icon: BookOpen, badge: 'Biblio', roles: ['super-admin', 'institution-admin', 'director', 'library-manager', 'scolarite'] },
      { label: 'Portail Doctorants (CEDoc)', labelAr: 'مركز دراسات الدكتوراه', href: '/cedoc/dashboard', icon: GraduationCap, badge: 'CEDoc', roles: ['super-admin', 'institution-admin', 'director', 'professor'] },
    ]
  },

  // ── 6. SÉCURITÉ, RBAC & ADMINISTRATION ──
  {
    groupTitle: 'SÉCURITÉ & SYSTÈME',
    groupTitleAr: 'الأمان وإعدادات النظام',
    items: [
      { label: 'Comptes Utilisateurs', labelAr: 'إدارة حسابات المستخدمين', href: '/admin/users', icon: UserCog, roles: ['super-admin', 'institution-admin', 'admin', 'director'] },
      { label: 'Droits & Privilèges (RBAC)', labelAr: 'مصفوفة الأدوار والصلاحيات', href: '/admin/roles-permissions', icon: Key, badge: 'RBAC', roles: ['super-admin', 'institution-admin', 'admin', 'director'] },
      { label: 'Diplômes Blockchain', labelAr: 'شهادات البلوكشين المؤمنة', href: '/admin/blockchain-diplomas', icon: ShieldCheck, badge: 'BC', roles: ['super-admin', 'institution-admin'] },
      { label: 'Contrôle Global & Trafic', labelAr: 'المراقبة الشاملة وحركة الزوار', href: '/admin/global-control', icon: Activity, badge: 'LIVE', roles: ['admin', 'super-admin', 'institution-admin', 'director'] },
      { label: 'Gestion Campus TV', labelAr: 'إدارة شاشات الحرم الجامعي', href: '/admin/campus-tv', icon: Globe, badge: 'TV', roles: ['admin', 'super-admin', 'institution-admin', 'director', 'communication-clubs'] },
      { label: 'Journal d\'Audit (Logs)', labelAr: 'سجل العمليات والمراجعة', href: '/admin/activity-logs', icon: Activity, roles: ['super-admin', 'institution-admin'] },
      { label: 'Archivage & Bascule d\'Année', labelAr: 'الأرشفة وترحيل السنة', href: '/admin/archiving', icon: Archive, badge: 'LMD', roles: ['super-admin', 'institution-admin'] },
      { label: 'Notifications PWA Push', labelAr: 'بث الإشعارات الفورية', href: '/admin/pwa-notifications', icon: BellRing, badge: 'PWA', roles: ['super-admin', 'institution-admin'] },
      { label: 'Gouvernance Workflows', labelAr: 'حوكمة المسارات (بدون كود)', href: '/admin/workflow-policies', icon: SlidersHorizontal, badge: 'ZERO-CODE', roles: ['super-admin', 'institution-admin', 'admin', 'director'] },
      { label: 'Suite Opérationnelle', labelAr: 'الجناح العملياتي الإداري', href: '/admin/operations-suite', icon: Rocket, badge: 'PRO', roles: ['super-admin', 'institution-admin', 'admin', 'director'] },
      { label: 'Checklist Rentrée', labelAr: 'قائمة جاهزية الدخول الجامعي', href: '/admin/rentree-wizard', icon: CalendarCheck, badge: 'RENTRÉE', roles: ['super-admin', 'institution-admin', 'admin', 'director'] },
      { label: 'Paramètres Système', labelAr: 'إعدادات النظام العامة', href: '/admin/settings', icon: Settings, roles: ['super-admin', 'institution-admin'] },
    ]
  },

  // ── ESPACE ÉTUDIANT (Strictement réservé pour role: student) ──
  {
    groupTitle: 'ESPACE ÉTUDIANT',
    groupTitleAr: 'فضاء الطالب',
    items: [
      { label: 'Ma Journée (Vue Rapide)', labelAr: 'يومي الدراسي السريع', href: '/student/today', icon: Clock, badge: 'SIMPLE', roles: ['student'] },
      { label: 'Mon dossier d’admission', labelAr: 'ملف التسجيل', href: '/admissions/mon-dossier', icon: ClipboardList, roles: ['student'] },
      { label: 'Réinscription Annuelle', labelAr: 'إعادة التسجيل السنوي', href: '/student/reinscription', icon: RefreshCw, badge: '2A-5A', roles: ['student'] },
      { label: 'Mon Emploi du Temps', labelAr: 'جداول أوقاتي', href: '/student/schedule', icon: CalendarDays, roles: ['student'] },
      { label: 'Scanner QR Présence', labelAr: 'ماسح الحضور في الحصة', href: '/attendance/scan', icon: ScanLine, badge: 'QR', roles: ['student'] },
      { label: 'Espace Classroom & LMS', labelAr: 'الفصول الافتراضية والمقررات', href: '/student/classroom', icon: GraduationCap, badge: 'LMS', roles: ['student'] },
      { label: 'Mes Notes & Résultats', labelAr: 'نقاطي ونتائجي', href: '/student/grades', icon: TrendingUp, roles: ['student'] },
      { label: 'Simulateur LMD (V/VC/RAT)', labelAr: 'محاكي التقييم والتعويض LMD', href: '/student/lmd-simulator', icon: Calculator, badge: 'LMD', roles: ['student'] },
      { label: 'Choix de Spécialité S6/S7', labelAr: 'اختيار التخصص حسب الاستحقاق', href: '/student/specialty-choices', icon: Compass, badge: 'Mérite', roles: ['student'] },
      { label: 'Orientation Master & LMD', labelAr: 'التوجيه الأكاديمي والماستر', href: '/student/orientation', icon: Target, roles: ['student'] },
      { label: 'Mes Absences & Justificatifs', labelAr: 'غياباتي والمبررات', href: '/student/absences', icon: UserX, roles: ['student'] },
      { label: 'Mes Convocations PDF', labelAr: 'استدعاءاتي', href: '/student/convocations', icon: MailCheck, roles: ['student'] },
      { label: 'Guichet Électronique', labelAr: 'الشباك الإلكتروني', href: '/student/documents', icon: Stamp, roles: ['student'] },
      { label: 'Carte Numérique (Pass)', labelAr: 'بطاقتي الرقمية', href: '/student/card', icon: CreditCard, roles: ['student'] },
      { label: 'Mes Stages & PFE', labelAr: 'تداريبي ومشاريع التخرج', href: '/student/internships', icon: Briefcase, roles: ['student'] },
      { label: 'Carrières & Offres de Stages', labelAr: 'عروض التداريب والتوظيف', href: '/student/careers', icon: Landmark, badge: 'Stages', roles: ['student'] },
      { label: 'Lettres de Recommandation', labelAr: 'رسائل التوصية الأكاديمية', href: '/student/recommendations', icon: MailCheck, roles: ['student'] },
      { label: 'Évaluation des Enseignements', labelAr: 'تقييم الدروس (جودة)', href: '/student/evaluations', icon: Award, roles: ['student'] },
      { label: 'Mon Club (Bureau)', labelAr: 'مكتب النادي الطلابي', href: '/student/mon-club', icon: Award, badge: 'Club', roles: ['student'] },
      { label: 'Portfolio & Compétences', labelAr: 'ملفي المفهومي والمهارات', href: '/student/portfolio', icon: Crown, roles: ['student'] },
      { label: 'Clubs Étudiants', labelAr: 'أنديتي الطلابية', href: '/student/clubs', icon: HeartHandshake, roles: ['student'] },
      { label: 'Mobilité & Échanges', labelAr: 'برامج الحركية', href: '/student/mobility', icon: Globe, roles: ['student'] },
      { label: 'Bibliothèque Numérique', labelAr: 'المكتبة الرقمية', href: '/student/library', icon: BookOpen, roles: ['student'] },
      { label: 'Support & Tickets Scolarité', labelAr: 'تذاكر الدعم الإداري', href: '/student/requests', icon: ClipboardList, roles: ['student'] },
    ]
  },

  // ── ESPACE ENSEIGNANT-CHERCHEUR (Strictement réservé pour role: professor, vacataire) ──
  {
    groupTitle: 'ESPACE ENSEIGNANT',
    groupTitleAr: 'فضاء الأستاذ',
    items: [
      { label: 'Appel du Jour (Émargement)', labelAr: 'تسجيل حضور اليوم السريع', href: '/professor/quick-attendance', icon: ClipboardList, badge: '2 CLICS', roles: ['professor', 'vacataire'] },
      { label: 'Mon Emploi du Temps', labelAr: 'جدول أوقاتي', href: '/professor/schedules', icon: CalendarDays, roles: ['professor', 'vacataire'] },
      { label: 'Mes Disponibilités EDT', labelAr: 'أوقات توفري الأسبوعية', href: '/professor/availability', icon: Clock3, roles: ['professor', 'vacataire'] },
      { label: 'Classes Virtuelles & LMS', labelAr: 'الفصول الافتراضية والدروس', href: '/classroom', icon: GraduationCap, badge: 'LMS', roles: ['professor', 'vacataire'] },
      { label: 'Salles libres (extra / rattrapage)', labelAr: 'القاعات المتاحة للاستدراك', href: '/professor/rooms/availability', icon: MapPin, badge: 'DISPO', roles: ['professor', 'vacataire'] },
      { label: 'Saisie des Notes (Apogée)', labelAr: 'إدخال النقاط (أبوجي)', href: '/admin/grades', icon: FileEdit, roles: ['professor', 'vacataire'] },
      { label: 'Double Correction Apogée', labelAr: 'التصحيح المزدوج للمواد', href: '/professor/double-grading', icon: ArrowRightLeft, badge: 'LMD', roles: ['professor'] },
      { label: 'Recours & Réclamations (48h)', labelAr: 'شكايات ومراجعة النقاط', href: '/professor/grade-appeals', icon: Scale, badge: '48h', roles: ['professor', 'vacataire'] },
      { label: 'Cahier de Texte Vocal', labelAr: 'دفتر النصوص الصوتي', href: '/professor/voice-textbook', icon: Mic, roles: ['professor', 'vacataire'] },
      { label: 'Générateur de QCM', labelAr: 'منشئ اختبارات QCM', href: '/professor/qcm-generator', icon: BookOpen, roles: ['professor', 'vacataire'] },
      { label: 'Présences & Émargement Officiel', labelAr: 'الحضور والإمضاء الرسمي', href: '/professor/student-rosters', icon: ClipboardList, roles: ['professor', 'vacataire'] },
      { label: 'Surveillances Planifiées', labelAr: 'جدول الحراسات المبرمجة', href: '/professor/proctoring', icon: Eye, roles: ['professor'] },
      { label: 'Encadrements Stages', labelAr: 'تأطير التداريب', href: '/professor/internships', icon: Briefcase, roles: ['professor', 'vacataire'] },
      { label: 'Suivi PFE (Kanban) & Soutenances', labelAr: 'تتبع ومناقشات PFE', href: '/professor/pfe-evaluation', icon: Award, badge: 'PFE', roles: ['professor', 'vacataire'] },
      { label: 'Lettres de Recommandation', labelAr: 'رسائل التوصية للطلبة', href: '/professor/recommendations', icon: MailCheck, roles: ['professor', 'vacataire'] },
      { label: 'Analytique de mes Cours', labelAr: 'إحصائيات موادي', href: '/professor/analytics', icon: TrendingUp, roles: ['professor', 'vacataire'] },
      { label: 'Recherche & Publications', labelAr: 'البحث العلمي والمنشورات', href: '/professor/research', icon: Book, roles: ['professor'] },
      { label: 'Charge Statutaire & Vacations', labelAr: 'الحصص ومستحقات الساعات', href: '/professor/workload', icon: Clock, badge: 'RH', roles: ['professor', 'vacataire'] },
      { label: 'Guichet RH & Ordres de Mission', labelAr: 'شباك الوثائق الإدارية والمهمات', href: '/professor/documents', icon: Stamp, badge: 'RH', roles: ['professor', 'vacataire'] },
    ]
  },
]

interface SidebarProps {
  onClose?: () => void;
}

export default function Sidebar({ onClose }: SidebarProps) {
  const { i18n } = useTranslation('common');
  const { user, hasAnyRole, activeRole } = useAuthStore();
  const loc = i18n.language.slice(0, 2)
  const isRtl = loc === 'ar'
  const navLabel = (item: { label: string; labelAr?: string; labelEn?: string }) =>
    loc === 'ar' ? (item.labelAr || item.label) : loc === 'en' ? (item.labelEn || item.label) : item.label
  const navigate = useNavigate()
  const location = useLocation()

  // Search and collapsing states
  // Search and collapsing states
const [searchQuery, setSearchQuery] = useState('');
  const [collapsedGroups, setCollapsedGroups] = useState<Record<string, boolean>>({});
  const searchInputRef = useRef<HTMLInputElement>(null)

  // Toggle group open/collapsed state
  const toggleGroup = (title: string) => {
    setCollapsedGroups(prev => ({
      ...prev,
      [title]: !prev[title]
    }))
  }

  // Focus search box when pressing '/'
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === '/' && document.activeElement !== searchInputRef.current) {
        const tag = (document.activeElement?.tagName || '').toLowerCase()
        if (tag !== 'input' && tag !== 'textarea') {
          e.preventDefault()
          searchInputRef.current?.focus()
        }
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [])

  // Auto-expand group containing current route on location change
  useEffect(() => {
    navigation.forEach(navItem => {
      if ('groupTitle' in navItem) {
        const hasActive = navItem.items.some(item => location.pathname.startsWith(item.href))
        if (hasActive) {
          setCollapsedGroups(prev => ({ ...prev, [navItem.groupTitle]: false }))
        }
      }
    })
  }, [location.pathname])

  // Filter navigation items by role and search query
  const filteredNavigation = useMemo(() => {
    const query = searchQuery.trim().toLowerCase()

    return navigation.map(navItem => {
      if ('groupTitle' in navItem) {
        // Candidate / Pre-registration segregation:
        // Candidates must NOT see post-admission student features until officially validated by administration!
        if (user?.admission_pending) {
          if (navItem.groupTitle === 'ESPACE ÉTUDIANT') {
            const candidateItems = [
              {
                label: 'Mon dossier d’admission',
                labelAr: 'ملف الترشيح والتسجيل',
                href: '/dashboard',
                icon: ClipboardList,
                roles: ['student']
              }
            ]
            if (!query) {
              return {
                groupTitle: 'ESPACE CANDIDAT',
                groupTitleAr: 'فضاء المرشح',
                items: candidateItems
              }
            }
            const matchingItems = candidateItems.filter(item =>
              'espace candidat'.includes(query) ||
              'فضاء المرشح'.includes(query) ||
              item.label.toLowerCase().includes(query) ||
              (item.labelAr && item.labelAr.toLowerCase().includes(query)) ||
              item.href.toLowerCase().includes(query)
            )
            return matchingItems.length > 0 ? { groupTitle: 'ESPACE CANDIDAT', groupTitleAr: 'فضاء المرشح', items: matchingItems } : null
          }
          return null
        }

        // Role check first
        const roleFiltered = navItem.items.filter(item => {
          if (!item.roles) return true
          if (activeRole) {
            const normalizedActive = activeRole.replace('_', '-').toLowerCase()
            return item.roles.some(r => r.toLowerCase().replace('_', '-') === normalizedActive)
          }
          return hasAnyRole(item.roles)
        })
        if (roleFiltered.length === 0) return null

        if (!query) {
          return { ...navItem, items: roleFiltered }
        }

        // Search query matching: check title, Arabic title, label, Arabic label, or href
        const matchesGroupTitle = (navItem.groupTitle || '').toLowerCase().includes(query) ||
                                  (navItem.groupTitleAr || '').toLowerCase().includes(query)

        const matchingItems = roleFiltered.filter(item =>
          matchesGroupTitle ||
          item.label.toLowerCase().includes(query) ||
          (item.labelAr && item.labelAr.toLowerCase().includes(query)) ||
          item.href.toLowerCase().includes(query)
        )

        if (matchingItems.length === 0) return null
        return { ...navItem, items: matchingItems }
      } else {
        if (navItem.roles && !hasAnyRole(navItem.roles)) return null
        if (!query) return navItem

        const matches = navItem.label.toLowerCase().includes(query) ||
                        (navItem.labelAr && navItem.labelAr.toLowerCase().includes(query)) ||
                        navItem.href.toLowerCase().includes(query)

        return matches ? navItem : null
      }
    }).filter(Boolean) as (NavItem | (NavGroup & { items: NavItem[] }))[]
  }, [searchQuery, hasAnyRole, activeRole, user?.admission_pending])

  // Total matching routes count
  const totalMatchesCount = useMemo(() => {
    let count = 0
    filteredNavigation.forEach(item => {
      if ('groupTitle' in item) {
        count += item.items.length
      } else if (item) {
        count += 1
      }
    })
    return count
  }, [filteredNavigation])

  return (
    <div
      className={cn(
        'flex flex-col w-[280px] shrink-0 h-full overflow-hidden',
        'zellige-sidebar-bg',
        'border-e border-sidebar-border',
        'shadow-xl lg:shadow-none transition-shadow'
      )}
    >
      {/* Fassi Zellij Architectural Crown Frieze */}
      <ZelligeFrieze height={5} />
      {/* Mobile Close Button */}
      {onClose && (
        <button
          onClick={onClose}
          className="absolute top-4 end-4 p-2 rounded-full bg-white/10 text-white/70 hover:text-white hover:bg-white/20 lg:hidden z-50 transition-colors"
          aria-label="Fermer le menu"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      {/* Header Logo */}
      <div className="flex items-center justify-center px-4 py-3 border-b border-sidebar-border bg-gradient-to-b from-white/[0.03] to-transparent shrink-0">
        <div className="w-full bg-white rounded-xl px-3 py-1.5 shadow-sm border border-white/20 flex items-center justify-center transition-transform hover:scale-[1.01]">
          <img src="/logo-encg.png" alt="ENCG Fès" className="h-9 w-auto max-w-full object-contain" />
        </div>
      </div>

      {/* Dynamic Route Search Bar */}
      <div className="px-4 py-3 border-b border-sidebar-border/80 bg-black/15 shrink-0">
        <div className="relative flex items-center">
          <Search className="absolute start-3 w-3.5 h-3.5 text-sidebar-foreground/50 pointer-events-none" />
          <input
            ref={searchInputRef}
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={isRtl ? "ابحث عن أي مسار أو صفحة..." : "Rechercher une page (ex: notes)..."}
            className="w-full bg-white/5 border border-white/10 rounded-xl ps-9 pe-8 py-2 text-xs text-white placeholder:text-sidebar-foreground/40 focus:outline-none focus:ring-2 focus:ring-amber-400/50 focus:border-amber-400/50 transition-all shadow-inner"
          />
          {searchQuery ? (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute end-2.5 p-1 rounded-full text-white/50 hover:text-white hover:bg-white/15 transition-colors cursor-pointer"
              aria-label="Réinitialiser la recherche"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          ) : (
            <kbd className="absolute end-2.5 hidden sm:inline-flex items-center px-1.5 py-0.5 text-[9px] font-bold text-white/40 bg-white/10 border border-white/10 rounded pointer-events-none">
              /
            </kbd>
          )}
        </div>
        {searchQuery && (
          <div className="flex items-center justify-between mt-2 px-1 text-[10px] text-amber-300 font-medium">
            <span>{isRtl ? `${totalMatchesCount} مسارات مطابقة` : `${totalMatchesCount} page(s) trouvée(s)`}</span>
            <button
              onClick={() => setSearchQuery('')}
              className="hover:underline opacity-80 hover:opacity-100 cursor-pointer"
            >
              {isRtl ? 'إلغاء' : 'Effacer'}
            </button>
          </div>
        )}
      </div>

      {/* Institution & User Role Badge */}
      {user && !searchQuery && (
        <div className="mx-4 mt-4 px-3.5 py-2.5 rounded-lg bg-white/8 border border-white/12 shrink-0">
          <p className="text-xs font-semibold text-white truncate">{user.institution_name}</p>
          <div className="flex items-center gap-2 mt-1">
            <KhatamStar className="w-3 h-3 shrink-0 text-[#DFA642]" />
            <p className="text-[10px] text-[#EED08B] font-semibold uppercase tracking-wider truncate">
              {user.admission_pending ? (isRtl ? 'مرشح / قيد التسجيل' : 'CANDIDAT / PRÉINSCRIPTION') : user.roles[0]}
            </p>
          </div>
        </div>
      )}

      {/* Main Navigation List */}
      <nav className="flex-1 overflow-y-auto px-3.5 py-4 space-y-1.5 custom-scrollbar">
        {filteredNavigation.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 px-4 text-center">
            <div className="w-12 h-12 rounded-2xl bg-white/10 border border-white/15 flex items-center justify-center text-amber-400 mb-3 shadow-inner">
              <FilterX className="w-6 h-6" />
            </div>
            <p className="text-sm font-bold text-white">
              {isRtl ? 'لا توجد نتائج مطابقة' : 'Aucun résultat trouvé'}
            </p>
            <p className="text-xs text-sidebar-foreground/60 mt-1.5 max-w-[200px] leading-relaxed">
              {isRtl 
                ? `لم نجد أي مسار يطابق "${searchQuery}"` 
                : `Aucune page ne correspond à "${searchQuery}"`
              }
            </p>
            <button
              onClick={() => setSearchQuery('')}
              className="mt-4 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:text-white bg-white/10 hover:bg-white/15 border border-white/15 rounded-lg transition-colors cursor-pointer"
            >
              {isRtl ? 'مسح البحث' : 'Effacer la recherche'}
            </button>
          </div>
        ) : (
          filteredNavigation.map((navItem, idx) => {
            if ('groupTitle' in navItem) {
              const isCollapsed = Boolean(!searchQuery && collapsedGroups[navItem.groupTitle])
              const groupItems = navItem.items

              return (
                <div key={navItem.groupTitle || idx} className="mt-4 first:mt-0">
                  {/* Collapsible Group Header */}
                  <button
                    onClick={() => toggleGroup(navItem.groupTitle)}
                    className="w-full flex items-center justify-between px-2.5 py-1.5 text-[11px] font-bold tracking-[0.08em] text-sidebar-foreground/60 hover:text-white uppercase group transition-colors rounded-lg hover:bg-white/5 cursor-pointer"
                  >
                    <span className="truncate">
                      {isRtl ? (navItem.groupTitleAr || navItem.groupTitle) : navItem.groupTitle}
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0 text-sidebar-foreground/40 group-hover:text-white/80">
                      <span className="text-[10px] px-1.5 py-0.5 bg-white/10 rounded-full border border-white/5 font-mono text-white/70">
                        {groupItems.length}
                      </span>
                      {isCollapsed ? (
                        <ChevronRight className="w-3.5 h-3.5 transition-transform rtl:rotate-180" />
                      ) : (
                        <ChevronDown className="w-3.5 h-3.5 transition-transform" />
                      )}
                    </div>
                  </button>

                  {/* Group Nav Items */}
                  {!isCollapsed && (
                    <div className="space-y-1 mt-1">
                      {groupItems.map((item) => (
                        <NavLink
                          key={item.href}
                          to={item.href}
                          onClick={onClose}
                          className={({ isActive }: { isActive: boolean }) =>
                            cn(
                              'flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer select-none group relative',
                              isActive 
                                ? 'bg-white/14 text-white font-semibold'
                                : 'text-sidebar-foreground/80 hover:text-white hover:bg-white/8'
                            )
                          }
                        >
                          {({ isActive }: { isActive: boolean }) => (
                            <>
                              {/* Active indicator edge bar */}
                              {isActive && (
                                <div className="absolute start-0 top-1.5 bottom-1.5 w-[3px] bg-[#DFA642] rounded-e" />
                              )}
                              <item.icon className={cn(
                                "w-4 h-4 shrink-0 transition-colors",
                                isActive ? "text-[#DFA642]" : "text-sidebar-foreground/70 group-hover:text-white"
                              )} />
                              <span className={cn(
                                "flex-1 truncate transition-colors",
                                isActive ? "font-semibold text-white" : "font-medium"
                              )}>
                                {navLabel(item)}
                              </span>
                              {item.badge && (
                                <span className="ms-auto px-1.5 py-0.5 text-[9px] font-semibold tracking-wider uppercase rounded bg-white/10 text-[#EED08B] border border-white/15">
                                  {item.badge}
                                </span>
                              )}
                            </>
                          )}
                        </NavLink>
                      ))}
                    </div>
                  )}
                </div>
              )
            } else {
              return (
                <div key={navItem.href} className="mt-4 first:mt-0">
                  <NavLink
                    to={navItem.href}
                    onClick={onClose}
                    className={({ isActive }: { isActive: boolean }) =>
                      cn(
                        'flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer select-none group relative',
                        isActive 
                          ? 'bg-white/14 text-white font-semibold'
                          : 'text-sidebar-foreground/80 hover:text-white hover:bg-white/8'
                      )
                    }
                  >
                    {({ isActive }: { isActive: boolean }) => (
                      <>
                        {isActive && (
                          <div className="absolute start-0 top-1.5 bottom-1.5 w-[3px] bg-[#DFA642] rounded-e" />
                        )}
                        <navItem.icon className={cn(
                          "w-4 h-4 shrink-0 transition-colors",
                          isActive ? "text-[#DFA642]" : "text-sidebar-foreground/70 group-hover:text-white"
                        )} />
                        <span className={cn(
                          "flex-1 truncate transition-colors",
                          isActive ? "font-semibold text-white" : "font-medium"
                        )}>
                          {navLabel(navItem)}
                        </span>
                      </>
                    )}
                  </NavLink>
                </div>
              )
            }
          })
        )}
      </nav>

      {/* User Footer Profile Card */}
      {user && (
        <div
          className="flex items-center gap-3 px-4 py-4 bg-sidebar-background border-t border-sidebar-border cursor-pointer hover:bg-sidebar-accent transition-colors group shrink-0"
          onClick={() => {
            navigate('/profile');
            onClose?.();
          }}
        >
          <div className="w-9 h-9 rounded-full bg-sidebar-accent flex items-center justify-center text-white text-xs font-black shadow-md shrink-0">
            {user.avatar_path ? (
              <img src={`${(import.meta.env.VITE_API_URL || '').replace(/\/api\/?$/, '')}/storage/${user.avatar_path}`} alt="Avatar" className="w-full h-full object-cover rounded-full" />
            ) : (
              user.name.charAt(0).toUpperCase()
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-white text-xs font-bold truncate group-hover:text-amber-200 transition-colors">{user.name}</p>
            <p className="text-sidebar-foreground/60 text-[11px] truncate">{user.email}</p>
          </div>
          <ChevronRight className="w-4 h-4 text-sidebar-foreground/50 group-hover:text-white transition-colors transform rtl:rotate-180 shrink-0" />
        </div>
      )}
    </div>
  )
}
