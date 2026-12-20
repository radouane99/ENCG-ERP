import UserActionCenter from '@features/dashboard/components/UserActionCenter'
import { KhatamStar, ZelligeCornerWatermark, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs'
import { useState } from 'react';
import {
Calendar as CalendarIcon,
MapPin,
FileText,
Download,
AlertTriangle,
GraduationCap,
Plus,
BookOpen,
Stamp,
UserX,
MailCheck,
ShieldCheck,
Award,
Clock,
ArrowRight,
Maximize2,
X,
Building2,
CheckCircle2,
BrainCircuit,
Compass,
Scale,
Users,
Layers,
Info,
RefreshCcw,
CheckCircle,
CreditCard,
Briefcase
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { Link } from 'react-router-dom';
import { useAuthStore } from '@/stores/authStore';
import api from '@shared/lib/api';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useCreateDocumentRequest,useDocumentTypes } from '@features/guichet/api/guichetApi';
import { cn } from '@shared/lib/utils';
import { openAuthenticatedUrl } from '@shared/lib/documentAccess';

interface UpcomingClass {
  time: string;
  title: string;
  location: string;
  professor: string;
  status: 'completed' | 'current' | 'upcoming';
}

interface RecentDocument {
  id: number;
  title: string;
  date: string;
  status: string;
  hash: string;
}

interface StudentConvocationItem {
  id: number;
  module: string;
  code: string;
  date: string;
  time: string;
  duration: string;
  room: string;
  seat: string;
  status: string;
  qrToken?: string | null;
}

function parseFrenchDateCountdown(dateStr: string): { daysLeft: number | null; label: string } {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(dateStr.trim());
  if (!match) return { daysLeft: null, label: dateStr };
  const target = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return { daysLeft: diffDays, label: 'Passé' };
  if (diffDays === 0) return { daysLeft: 0, label: 'Aujourd’hui' };
  if (diffDays === 1) return { daysLeft: 1, label: 'Demain (J-1)' };
  return { daysLeft: diffDays, label: `J-${diffDays}` };
}

export default function StudentDashboard() {
  const { user } = useAuthStore();
  const currentDate = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).toUpperCase();

  const { data: documentTypes } = useDocumentTypes();
  const createRequest = useCreateDocumentRequest();
  const [showPassModal, setShowPassModal] = useState(false);
  const [examSessionTab, setExamSessionTab] = useState<'ALL' | 'ORDINAIRE' | 'RATTRAPAGE'>('ALL');

  // Fetch real student stats from backend
  const { data: statsData, isLoading, refetch, isFetching } = useQuery({
    queryKey: ['student-stats'],
    queryFn: async () => {
      const res = await api.get('/student-portal/dashboard');
      return res.data.data;
    },
    staleTime: 60000,
  });

  // Fetch published exam convocations (Ordinaire & Rattrapage)
  const { data: convocations = [], isLoading: loadingConvocations } = useQuery<StudentConvocationItem[]>({
    queryKey: ['student-dashboard-convocations', examSessionTab],
    queryFn: async () => {
      const params = examSessionTab === 'ALL' ? undefined : { session_type: examSessionTab };
      const res = await api.get('/student-portal/convocations', { params, suppressToast: true } as any);
      return Array.isArray(res.data?.convocations) ? res.data.convocations : [];
    },
    staleTime: 60000,
    refetchOnWindowFocus: false,
  });

  const upcomingConvocations = convocations.filter((c) => {
    const cd = parseFrenchDateCountdown(c.date);
    return cd.daysLeft === null || cd.daysLeft >= 0;
  });
  const nextExam = upcomingConvocations[0] || convocations[0] || null;
  const nextExamCountdown = nextExam ? parseFrenchDateCountdown(nextExam.date) : null;

  const statsPayload = statsData && !Array.isArray(statsData) ? statsData : {};
  const stats = {
    gpa: statsPayload.gpa !== undefined && statsPayload.gpa !== null ? Number(statsPayload.gpa) : null,
    classes_today: statsPayload.classes_today ?? 0,
    absences: statsPayload.absences ?? { total: 0, justified: 0, unjustified: 0 },
    upcoming_exams: statsPayload.upcoming_exams ?? 0,
    upcoming_classes: (Array.isArray(statsPayload.upcoming_classes) ? statsPayload.upcoming_classes : []) as UpcomingClass[],
    recent_documents: (Array.isArray(statsPayload.recent_documents) ? statsPayload.recent_documents : []) as RecentDocument[],
  };

  const requestDocument = async (kind: 'attestation' | 'releve') => {
    const types = documentTypes || [];
    const match = types.find((t) => {
      const hay = `${t.name} ${t.code}`.toLowerCase();
      return kind === 'releve'
        ? hay.includes('relev') || hay.includes('transcript')
        : hay.includes('attestation') || hay.includes('scolar');
    }) || types[0];

    if (!match) {
      toast.error('Aucun type de document n’est configuré. Ouvrez le guichet.');
      return;
    }
    try {
      await createRequest.mutateAsync(match.id);
      toast.success(`Demande transmise avec succès — ${match.name} (en cours de traitement)`);
    } catch (err: unknown) {
      const e = err as { response?: { data?: { message?: string } } };
      toast.error(e.response?.data?.message || 'Impossible de créer la demande.');
    }
  };

  const getMention = (note: number) => {
    if (note >= 16) return { label: 'TRÈS BIEN', color: 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20' };
    if (note >= 14) return { label: 'BIEN', color: 'bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20' };
    if (note >= 12) return { label: 'ASSEZ BIEN', color: 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20' };
    if (note >= 10) return { label: 'PASSABLE', color: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20' };
    return { label: 'AJOURNÉ (RATTRAPAGE)', color: 'bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-500/20' };
  };

  const mention = stats.gpa !== null ? getMention(stats.gpa) : { label: 'EN COURS', color: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border-slate-500/20' };
  const userAny = user as any;
  const studentCne = statsPayload?.cne || userAny?.cne || userAny?.student?.cne || '—';
  const studentCin = statsPayload?.cin || userAny?.cin || userAny?.student?.cin || '—';
  const academicInfo = statsPayload?.academic_info || userAny?.academic_info;
  const studentSection = statsPayload?.section || academicInfo?.section_label || userAny?.section || '—';
  const studentSubGroup = statsPayload?.sub_group || academicInfo?.sub_group || userAny?.sub_group || '—';
  const studentGroupName = statsPayload?.group_name || academicInfo?.group_name || userAny?.group_name || '—';
  const studentFiliere = statsPayload?.filiere_name || academicInfo?.filiere_name 
    ? `ENCG Grande École • S${academicInfo?.semester || statsPayload?.semester || 1} ${statsPayload?.filiere_name || academicInfo?.filiere_name}`
    : (userAny?.filiere?.name || 'ENCG Grande École');
  const studentInitials = user?.name ? user.name.split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase() : 'ET';

  const quickActions = [
    {
      to: '/student/grades',
      label: 'Mes Notes',
      sublabel: 'Résultats & Recours',
      icon: BookOpen,
      testId: 'cta-student-grades',
      iconBg: 'bg-primary/10 text-primary border border-primary/15',
      border: 'hover:border-primary/45',
      tag: 'Délibérations',
    },
    {
      to: '/student/schedule',
      label: 'Emploi du Temps',
      sublabel: 'Planning & Séances',
      icon: CalendarIcon,
      testId: 'cta-student-schedule',
      iconBg: 'bg-[#2A7B76]/10 text-[#1F615D] dark:text-[#66C7C1] border border-[#2A7B76]/20',
      border: 'hover:border-[#2A7B76]/45',
      tag: 'Temps Réel',
    },
    {
      to: '/student/documents',
      label: 'Guichet Numérique',
      sublabel: 'Attestations & Relevés',
      icon: Stamp,
      testId: 'cta-student-documents',
      iconBg: 'bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642] border border-[#C88A1B]/25',
      border: 'hover:border-[#C88A1B]/45',
      tag: 'Demandes 1-Clic',
    },
    {
      to: '/student/absences',
      label: 'Assiduité & Absences',
      sublabel: 'Dépôt Justificatifs',
      icon: UserX,
      testId: 'cta-student-absences',
      iconBg: 'bg-[#A31F24]/10 text-[#A31F24] dark:text-[#E57376] border border-[#A31F24]/20',
      border: 'hover:border-[#A31F24]/45',
      tag: 'Régularisation',
    },
    {
      to: '/student/convocations',
      label: 'Convocations',
      sublabel: 'Examens & N° Table',
      icon: MailCheck,
      testId: 'cta-student-convocations',
      iconBg: 'bg-primary/10 text-primary border border-primary/15',
      border: 'hover:border-primary/45',
      tag: 'Officiel',
    },
    {
      to: '/student/card',
      label: 'Carte Étudiant CR80',
      sublabel: 'Carte Officielle & QR',
      icon: CreditCard,
      testId: 'cta-student-card',
      iconBg: 'bg-[#133A72]/12 text-[#133A72] dark:text-[#7BA6E8] border border-[#133A72]/20',
      border: 'hover:border-[#133A72]/45',
      tag: 'Identité',
    },
    {
      to: '/student/classroom',
      label: 'Classroom & LMS',
      sublabel: 'Cours & Supports PDF',
      icon: GraduationCap,
      testId: 'cta-student-classroom',
      iconBg: 'bg-[#2A7B76]/10 text-[#1F615D] dark:text-[#66C7C1] border border-[#2A7B76]/20',
      border: 'hover:border-[#2A7B76]/45',
      tag: 'E-Learning',
    },
    {
      to: '/student/careers',
      label: 'Stages & Carrières',
      sublabel: 'Offres & Candidatures',
      icon: Briefcase,
      testId: 'cta-student-careers',
      iconBg: 'bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642] border border-[#C88A1B]/25',
      border: 'hover:border-[#C88A1B]/45',
      tag: 'Insertion Pro',
    },
  ];

  const passVerifyUrl = `${typeof window !== 'undefined' ? window.location.origin : 'https://erp.irsale.fr'}/verify/student-pass-${encodeURIComponent(String(studentCne))}`;

  return (
    <div data-testid="student-dashboard" className="space-y-8 font-sans animate-in fade-in duration-500 text-foreground pb-12">
      
      <UserActionCenter actor="student"/>
      {/* ── Executive Top Cockpit Header ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-5">
        <div>
          <div className="flex items-center gap-3 flex-wrap">
            <h1 className="text-foreground erp-page-title">
              Espace Étudiant · Suivi Académique
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
              Système Opérationnel
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1 font-medium">
            École Nationale de Commerce et de Gestion de Fès · Année Universitaire 2026-2027 · {currentDate}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/student/today"
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0B1F3F] hover:bg-[#133463] text-[#DFA642] border border-[#DFA642]/40 text-xs font-bold transition-colors shadow-sm"
          >
            <Clock className="w-3.5 h-3.5" /> Ma Journée (Simple)
          </Link>

          <button
            onClick={() => refetch()}
            disabled={isFetching}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-card border border-border text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer"
          >
            <RefreshCcw className={cn("w-3.5 h-3.5 text-primary", isFetching && "animate-spin")} />
            Actualiser
          </button>

          <Link
            to="/student/card"
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-card border border-border text-xs font-semibold text-foreground hover:bg-muted transition-colors"
          >
            <CreditCard className="w-3.5 h-3.5 text-[#2A7B76]" /> Ma Carte QR
          </Link>

          <Link
            to="/student/schedule"
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary hover:bg-secondary text-primary-foreground text-xs font-semibold transition-colors"
          >
            <CalendarIcon className="w-3.5 h-3.5 text-[#DFA642]" /> Mon Emploi du Temps
          </Link>
        </div>
      </div>

      {/* ── Executive Hero Profile Card (Bleu de Fès & Zellij Strapwork) ── */}
      <div className="relative overflow-hidden rounded-2xl erp-page-banner !border-t-0">
        <ZelligeFrieze height={5} className="relative z-20" />
        <ZelligeCornerWatermark side="end" inverted />

        <div className="relative z-10 p-6 sm:p-8 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="flex items-center gap-5">
            {/* Avatar Initials Badge */}
            <div className="relative shrink-0">
              <div className="w-20 h-20 sm:w-22 sm:h-22 rounded-xl bg-[#0B1F3F] border-2 border-[#DFA642]/60 flex items-center justify-center">
                <span
                  className="font-bold text-2xl sm:text-[26px] text-[#DFA642] tracking-wider"
                  style={{ fontFamily: 'var(--font-academic)' }}
                >
                  {studentInitials}
                </span>
              </div>
              <span className="absolute -bottom-1 -right-1 bg-[#2A7B76] border-2 border-[#0B1F3F] w-4 h-4 rounded-full" title="Inscrit & Actif 2026/2027" />
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-[0.09em] bg-white/10 text-[#DFA642] border border-white/15">
                  <KhatamStar size={11} className="text-[#DFA642]" />
                  Étudiant ENCG Fès
                </span>
                <span className="px-2.5 py-0.5 rounded-md text-[10px] font-semibold bg-[#2A7B76]/30 text-[#BCEAE6] border border-[#66C7C1]/35 tabular-nums">
                  Année 2026/2027
                </span>
                <span className="px-2.5 py-0.5 rounded-md text-[10px] font-semibold bg-white/10 text-white/90 border border-white/15 tabular-nums">
                  {studentGroupName}
                </span>
              </div>

              <h2
                className="text-2xl sm:text-[28px] font-bold tracking-tight text-white leading-tight"
                style={{ fontFamily: 'var(--font-academic)' }}
              >
                {user?.name || 'Étudiant ENCG'}
              </h2>

              <p className="text-xs sm:text-sm text-white/80 font-medium flex items-center gap-2">
                <Building2 className="w-4 h-4 text-[#DFA642] shrink-0" />
                {studentFiliere}
              </p>

              {/* Official ENCG Pedagogical Affectation Compact Badges */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {/* Section Amphi badge */}
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#DFA642]/18 border border-[#DFA642]/40">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#DFA642] shrink-0" />
                  <span className="text-[10px] font-semibold text-[#F4D28A] uppercase tracking-[0.06em]">Amphi</span>
                  <span className="text-xs font-bold text-white tabular-nums">{studentSection}</span>
                </div>
                {/* Sub-group TD badge */}
                <div className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#2A7B76]/35 border border-[#66C7C1]/45">
                  <span className="w-1.5 h-1.5 rounded-full bg-[#7CD3CE] shrink-0" />
                  <span className="text-[10px] font-semibold text-[#BCEAE6] uppercase tracking-[0.06em]">TD/TP</span>
                  <span className="text-xs font-bold text-white tabular-nums">{studentSubGroup}</span>
                </div>
                {/* CNE & CIN */}
                <div className="flex items-center gap-2 text-[11px] text-white/85 font-mono font-semibold tabular-nums">
                  <span className="bg-white/10 px-2.5 py-1 rounded-lg border border-white/15">CNE: {studentCne}</span>
                  <span className="bg-white/10 px-2.5 py-1 rounded-lg border border-white/15">CIN: {studentCin}</span>
                </div>
              </div>
            </div>
          </div>

          {/* Pass Digital QR Fast Access Card */}
          <div className="w-full lg:w-auto bg-[#0B1F3F]/65 backdrop-blur-md p-4 sm:p-5 rounded-xl border border-white/15 flex items-center justify-between lg:justify-start gap-4">
            <div
              className="p-2 rounded-xl shrink-0 cursor-pointer hover:opacity-95 transition-opacity"
              style={{ backgroundColor: '#ffffff' }}
              onClick={() => setShowPassModal(true)}
              title="Agrandir le QR Pass"
            >
              <QRCodeSVG
                value={passVerifyUrl}
                size={64}
                level="M"
                bgColor="#ffffff"
                fgColor="#0B1F3F"
              />
            </div>
            <div className="space-y-1">
              <span className="text-[10px] font-semibold tracking-[0.08em] text-[#DFA642] uppercase block">Pass Digital Campus</span>
              <p className="text-xs font-semibold text-white">Accès Examens & Bibliothèque</p>
              <button
                onClick={() => setShowPassModal(true)}
                className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white/80 hover:text-[#DFA642] underline underline-offset-2 cursor-pointer transition-colors"
              >
                <Maximize2 className="w-3.5 h-3.5" /> Agrandir & Vérifier
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* ── Executive Quick Role Actions Navigation ── */}
      <div data-testid="role-quick-actions" className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {quickActions.map((action) => {
          const Icon = action.icon;
          return (
            <Link
              key={action.to}
              to={action.to}
              data-testid={action.testId}
              className={cn(
                "group relative flex flex-col justify-between p-4 rounded-xl border border-border bg-card erp-surface transition-colors",
                action.border
              )}
            >
              <div className="flex items-start justify-between gap-2 mb-3">
                <div className={cn("w-9 h-9 rounded-lg flex items-center justify-center transition-colors", action.iconBg)}>
                  <Icon size={18} />
                </div>
                <span className="text-[9.5px] font-semibold uppercase tracking-[0.05em] px-2 py-0.5 rounded bg-muted text-muted-foreground">
                  {action.tag}
                </span>
              </div>
              <div>
                <div className="text-[13px] font-semibold text-foreground group-hover:text-primary transition-colors">
                  {action.label}
                </div>
                <div className="text-[11px] text-muted-foreground mt-0.5">
                  {action.sublabel}
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {/* ── Official Pedagogical Affectation Architecture Card ── */}
      <div className="relative overflow-hidden rounded-2xl border border-border bg-card erp-surface p-5 sm:p-6">
        <div className="flex flex-wrap items-center gap-3 mb-4 pb-3.5 border-b border-border/80">
          <div className="p-2 rounded-lg bg-primary/10 border border-primary/15">
            <GraduationCap className="w-4 h-4 text-primary" />
          </div>
          <div>
            <h3
              className="text-base font-bold text-foreground"
              style={{ fontFamily: 'var(--font-academic)' }}
            >
              Affectation Pédagogique Officielle
            </h3>
            <p className="text-[11px] text-muted-foreground font-medium">Architecture ENCG Fès — Année Universitaire 2026/2027</p>
          </div>
          <div className="ms-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#2A7B76]/10 border border-[#2A7B76]/25 text-[#1F615D] dark:text-[#66C7C1] text-[10px] font-semibold uppercase tracking-[0.06em]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#2A7B76]" />
            Statut Actif
          </div>
        </div>

        {/* Three-column academic identity grid */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {/* Cours Magistraux Block */}
          <div className="rounded-xl bg-muted/35 border border-border border-t-[3px] border-t-[#133A72] p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-lg bg-primary/10 border border-primary/15 flex items-center justify-center">
                <Building2 className="w-3.5 h-3.5 text-primary" />
              </div>
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-primary">Cours Magistraux (CM)</span>
            </div>
            <div className="text-xl font-bold text-foreground tabular-nums">{studentSection}</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">Section réunie en Amphithéâtre</p>
            <div className="mt-2.5 inline-flex items-center px-2 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-semibold uppercase tracking-[0.05em] tabular-nums">
              {typeof statsPayload.section_students_count === 'number' && statsPayload.section_students_count > 0
                ? `${statsPayload.section_students_count} étudiant${statsPayload.section_students_count > 1 ? 's' : ''} inscrits`
                : 'Amphithéâtre'}
            </div>
          </div>

          {/* TD/TP Sub-Group Block */}
          <div className="rounded-xl bg-muted/35 border border-border border-t-[3px] border-t-[#2A7B76] p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-lg bg-[#2A7B76]/12 border border-[#2A7B76]/20 flex items-center justify-center">
                <Layers className="w-3.5 h-3.5 text-[#1F615D] dark:text-[#66C7C1]" />
              </div>
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#1F615D] dark:text-[#66C7C1]">Sous-Groupe TD/TP</span>
            </div>
            <div className="text-xl font-bold text-foreground tabular-nums">{studentSubGroup}</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">Salle de Travaux Dirigés</p>
            <div className="mt-2.5 inline-flex items-center px-2 py-0.5 rounded bg-[#2A7B76]/12 text-[#1F615D] dark:text-[#66C7C1] text-[10px] font-semibold uppercase tracking-[0.05em]">
              Ordre alphabétique
            </div>
          </div>

          {/* Filière Group Block */}
          <div className="rounded-xl bg-muted/35 border border-border border-t-[3px] border-t-[#C88A1B] p-4">
            <div className="flex items-center gap-2 mb-2">
              <div className="w-7 h-7 rounded-lg bg-[#C88A1B]/12 border border-[#C88A1B]/25 flex items-center justify-center">
                <Users className="w-3.5 h-3.5 text-[#9A670E] dark:text-[#DFA642]" />
              </div>
              <span className="text-[10.5px] font-semibold uppercase tracking-[0.06em] text-[#9A670E] dark:text-[#DFA642]">Groupe Filière</span>
            </div>
            <div className="text-xl font-bold text-foreground font-mono tabular-nums">{studentGroupName}</div>
            <p className="text-[11px] text-muted-foreground mt-0.5">{studentFiliere.split('•')[1]?.trim() || 'Filière Active'}</p>
            <div className="mt-2.5 inline-flex items-center px-2 py-0.5 rounded bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642] text-[10px] font-semibold uppercase tracking-[0.05em] tabular-nums">
              2026 / 2027
            </div>
          </div>
        </div>

        {/* Info pedagogical note */}
        <div className="mt-3.5 flex items-start gap-2.5 px-3.5 py-2.5 rounded-lg bg-muted/50 border border-border/80">
          <Info className="w-3.5 h-3.5 text-primary mt-0.5 shrink-0" />
          <p className="text-[11.5px] text-muted-foreground leading-relaxed">
            Votre sous-groupe TD (<span className="font-semibold text-foreground tabular-nums">{studentSubGroup}</span>) est attribué automatiquement par ordre alphabétique officiel.
            Pour les <span className="font-semibold text-foreground">Cours Magistraux (CM)</span> : toute votre section se réunit en Amphithéâtre.
            Pour les <span className="font-semibold text-foreground">TD/TP</span> : votre sous-groupe occupe une salle dédiée.
          </p>
        </div>
      </div>

      {isLoading ? (
        <div className="flex justify-center items-center py-20 text-muted-foreground text-sm font-medium">
          Chargement de votre espace académique…
        </div>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">

          {/* ── Left & Center 2 Columns ── */}
          <div className="xl:col-span-2 space-y-6">

            {/* KPI Performance Grid (3 balanced columns) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {/* GPA */}
              <div className="bg-card erp-surface rounded-xl p-5 border border-border border-t-[3px] border-t-[#133A72] relative overflow-hidden">
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground block mb-2">Moyenne (GPA)</span>
                <div className="text-[28px] font-bold text-foreground tabular-nums leading-tight">{stats.gpa}<span className="text-base font-medium text-muted-foreground">/20</span></div>
                <div className={cn("inline-flex items-center gap-1 text-[10px] font-semibold px-2 py-0.5 rounded border mt-2.5 uppercase tracking-[0.05em]", mention.color)}>
                  <Award className="w-3 h-3" /> {mention.label}
                </div>
              </div>

              {/* Assiduité */}
              <div className="bg-card erp-surface rounded-xl p-5 border border-border border-t-[3px] border-t-[#2A7B76] relative overflow-hidden">
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground block mb-2">Assiduité</span>
                <div className="text-[28px] font-bold text-[#1F615D] dark:text-[#66C7C1] tabular-nums leading-tight">
                  {stats.absences.unjustified === 0 ? '100%' : `${Math.max(0, 100 - stats.absences.unjustified * 5)}%`}
                </div>
                <p className="text-[11px] font-medium text-muted-foreground mt-2.5 tabular-nums">
                  {stats.absences.unjustified} non justifiée(s)
                </p>
              </div>

              {/* Examens */}
              <div className="bg-card erp-surface rounded-xl p-5 border border-border border-t-[3px] border-t-[#C88A1B] relative overflow-hidden">
                <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground block mb-2">Examens à venir</span>
                <div className="flex items-baseline gap-2">
                  <div className="text-[28px] font-bold text-foreground tabular-nums leading-tight">
                    {upcomingConvocations.length || stats.upcoming_exams || 0}
                  </div>
                  {nextExamCountdown && nextExamCountdown.daysLeft !== null && nextExamCountdown.daysLeft >= 0 && (
                    <span className="rounded bg-[#C88A1B]/15 px-2 py-0.5 font-mono text-[10.5px] font-bold text-[#9A670E] dark:text-[#DFA642]">
                      {nextExamCountdown.label}
                    </span>
                  )}
                </div>
                <Link to="/student/convocations" className="text-[11px] font-semibold text-primary hover:underline mt-2.5 inline-flex items-center gap-1">
                  Convocations PDF →
                </Link>
              </div>
            </div>

            {/* ── Active Strategic Academic Campaigns Banner ── */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="p-5 rounded-xl bg-gradient-to-br from-[#0B1F3F] to-[#133A72] text-white border border-white/10 relative overflow-hidden flex flex-col justify-between">
                <div className="space-y-1.5 z-10">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-[#DFA642]/20 text-[#DFA642] text-[10px] font-semibold uppercase tracking-[0.07em]">
                    <Compass className="w-3.5 h-3.5" /> Tronc Commun → S6/S7
                  </div>
                  <h3
                    className="text-base font-bold pt-1 text-white"
                    style={{ fontFamily: 'var(--font-academic)' }}
                  >
                    Choix de Spécialité au Mérite
                  </h3>
                  <p className="text-xs text-white/75 leading-relaxed">GFC, MACG, MCI, MRH, MLOG. Classement automatique au mérite et numerus clausus.</p>
                </div>
                <div className="pt-4 z-10">
                  <Link to="/student/specialty-choices" className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#DFA642] hover:bg-[#e8b454] text-[#0B1F3F] rounded-lg text-xs font-semibold transition-colors">
                    Déposer mes 5 vœux →
                  </Link>
                </div>
              </div>

              <div className="p-5 rounded-xl bg-gradient-to-br from-[#144340] to-[#2A7B76] text-white border border-white/10 relative overflow-hidden flex flex-col justify-between">
                <div className="space-y-1.5 z-10">
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-white/15 text-[#D2F2EF] text-[10px] font-semibold uppercase tracking-[0.07em]">
                    <Scale className="w-3.5 h-3.5" /> Délibérations & Affichages
                  </div>
                  <h3
                    className="text-base font-bold pt-1 text-white"
                    style={{ fontFamily: 'var(--font-academic)' }}
                  >
                    Guichet Recours & Réclamations
                  </h3>
                  <p className="text-xs text-white/80 leading-relaxed">Délai légal LMD 48h pour vérification de sommation ou report de note d'examen.</p>
                </div>
                <div className="pt-4 z-10">
                  <Link to="/student/grades" className="inline-flex items-center gap-1.5 px-4 py-2 bg-[#FCFBF8] hover:bg-[#F3EFE6] text-[#144340] rounded-lg text-xs font-semibold transition-colors">
                    Consulter mes notes & Recours →
                  </Link>
                </div>
              </div>
            </div>

            {/* ── Calendrier des Examens & Rattrapages + Convocation Directe ── */}
            <div className="bg-card erp-surface rounded-2xl p-6 border border-border space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-border/80">
                <div>
                  <h2
                    className="text-base sm:text-[17px] font-bold text-foreground flex items-center gap-2"
                    style={{ fontFamily: 'var(--font-academic)' }}
                  >
                    <ShieldCheck className="w-4 h-4 text-[#A31F24] dark:text-[#DFA642]" /> Examens, Rattrapages & Convocations
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Compte à rebours, salle assignée, numéro de table et téléchargement direct de votre convocation officielle PDF
                  </p>
                </div>

                <div className="inline-flex rounded-lg border border-border bg-muted/50 p-0.5 text-[11px] font-semibold">
                  {(
                    [
                      ['ALL', 'Toutes'],
                      ['ORDINAIRE', 'Ordinaire'],
                      ['RATTRAPAGE', 'Rattrapage'],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setExamSessionTab(key)}
                      className={cn(
                        'px-2.5 py-1 rounded-md transition-colors cursor-pointer',
                        examSessionTab === key
                          ? 'bg-card text-foreground shadow-xs'
                          : 'text-muted-foreground hover:text-foreground'
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              {loadingConvocations ? (
                <div className="py-8 text-center text-xs text-muted-foreground">
                  Chargement de vos convocations officielles…
                </div>
              ) : convocations.length > 0 ? (
                <div className="space-y-3">
                  {convocations.slice(0, 4).map((conv) => {
                    const countdown = parseFrenchDateCountdown(conv.date);
                    const isImminent = countdown.daysLeft !== null && countdown.daysLeft >= 0 && countdown.daysLeft <= 3;
                    return (
                      <div
                        key={conv.id}
                        className={cn(
                          'p-4 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 transition-colors',
                          isImminent
                            ? 'border-[#C88A1B]/45 bg-[#C88A1B]/8 dark:bg-[#C88A1B]/10'
                            : 'border-border bg-muted/25'
                        )}
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-[11px] font-bold text-primary">
                              {conv.code}
                            </span>
                            <span
                              className={cn(
                                'px-2 py-0.5 rounded font-mono text-[10px] font-bold uppercase',
                                isImminent
                                  ? 'bg-[#A31F24] text-white'
                                  : countdown.daysLeft !== null && countdown.daysLeft < 0
                                    ? 'bg-muted text-muted-foreground'
                                    : 'bg-[#133A72]/12 text-[#133A72] dark:bg-blue-950/60 dark:text-[#DFA642]'
                              )}
                            >
                              {countdown.label}
                            </span>
                            <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                              {conv.date} · {conv.time} ({conv.duration})
                            </span>
                          </div>
                          <h3 className="text-sm font-semibold text-foreground truncate">
                            {conv.module}
                          </h3>
                          <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
                            <span className="inline-flex items-center gap-1 font-medium text-foreground">
                              <MapPin className="w-3.5 h-3.5 text-[#A31F24]" />
                              {conv.room}
                            </span>
                            <span className="inline-flex items-center gap-1 rounded bg-card border border-border px-2 py-0.5 font-mono text-[11px] font-semibold text-foreground">
                              {conv.seat}
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() =>
                            openAuthenticatedUrl(`/api/v1/student-portal/convocations/${conv.id}/download`)
                          }
                          className="inline-flex items-center justify-center gap-2 shrink-0 rounded-lg bg-[#133A72] hover:bg-[#0B1F3F] px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer"
                        >
                          <Download className="w-3.5 h-3.5 text-[#DFA642]" />
                          <span>Convocation PDF</span>
                        </button>
                      </div>
                    );
                  })}

                  <div className="flex justify-end pt-1">
                    <Link
                      to="/student/convocations"
                      className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1"
                    >
                      Voir toutes mes convocations ({convocations.length}) →
                    </Link>
                  </div>
                </div>
              ) : (
                <div className="p-6 text-center rounded-xl bg-muted/40 border border-border space-y-2">
                  <CalendarIcon className="w-6 h-6 text-muted-foreground/60 mx-auto" />
                  <p className="text-xs font-semibold text-foreground">
                    Aucune convocation publiée pour cette session
                  </p>
                  <p className="text-xs text-muted-foreground">
                    Vos convocations officielles (salle, numéro de table et QR de contrôle) apparaîtront ici dès leur publication par la scolarité.
                  </p>
                </div>
              )}
            </div>

            {/* ── Today's Interactive Timetable Timeline ── */}
            <div className="bg-card erp-surface rounded-2xl p-6 border border-border space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-border/80">
                <div>
                  <h2
                    className="text-base sm:text-[17px] font-bold text-foreground flex items-center gap-2"
                    style={{ fontFamily: 'var(--font-academic)' }}
                  >
                    <CalendarIcon className="w-4 h-4 text-primary" /> Emploi du Temps du Jour
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5 tabular-nums">Séances et salles en temps réel pour votre groupe ({studentGroupName} • {studentSubGroup})</p>
                </div>
                <Link to="/student/schedule" className="px-3 py-1.5 bg-primary/8 hover:bg-primary/15 text-primary rounded-lg text-xs font-semibold transition-colors">
                  Planning Complet →
                </Link>
              </div>

              <div className="space-y-3">
                {stats.upcoming_classes.length > 0 ? (
                  stats.upcoming_classes.map((cls: UpcomingClass, i: number) => {
                    const isCurrent = cls.status === 'current';
                    const isDone = cls.status === 'completed';
                    return (
                      <div
                        key={i}
                        className={cn(
                          "p-4 rounded-xl border transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4",
                          isCurrent
                            ? "bg-primary/6 border-primary/35"
                            : isDone
                            ? "bg-muted/40 border-border opacity-75"
                            : "bg-card border-border"
                        )}
                      >
                        <div className="flex items-start gap-3.5">
                          <div className={cn(
                            "w-9 h-9 rounded-lg flex items-center justify-center font-semibold text-xs shrink-0",
                            isCurrent ? "bg-primary text-primary-foreground" : isDone ? "bg-muted text-muted-foreground" : "bg-primary/8 text-primary"
                          )}>
                            {isDone ? <CheckCircle className="w-4 h-4 text-[#2A7B76]" /> : <Clock className="w-4 h-4" />}
                          </div>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-primary tabular-nums">{cls.time}</span>
                              {isCurrent && (
                                <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-[0.06em] bg-primary text-primary-foreground">
                                  En Cours
                                </span>
                              )}
                            </div>
                            <h3 className="font-semibold text-sm text-foreground mt-0.5">{cls.title}</h3>
                            <p className="text-xs text-muted-foreground">{cls.professor}</p>
                          </div>
                        </div>

                        <div className="flex items-center gap-2 sm:self-center shrink-0">
                          <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted text-foreground text-xs font-semibold border border-border">
                            <MapPin className="w-3.5 h-3.5 text-[#A31F24]" /> {cls.location}
                          </span>
                        </div>
                      </div>
                    );
                  })
                ) : (
                  <div className="p-8 text-center rounded-xl bg-muted/40 border border-border space-y-2">
                    <Clock className="w-7 h-7 text-muted-foreground/60 mx-auto" />
                    <p className="text-xs font-semibold text-foreground">Aucun cours programmé aujourd'hui</p>
                    <p className="text-xs text-muted-foreground">Consultez votre emploi du temps hebdomadaire complet pour voir vos prochaines séances.</p>
                  </div>
                )}
              </div>
            </div>

            {/* ── Secrétariat Numérique & Guichet Express ── */}
            <div className="bg-card erp-surface rounded-2xl p-6 border border-border space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-border/80">
                <div>
                  <h2
                    className="text-base sm:text-[17px] font-bold text-foreground flex items-center gap-2"
                    style={{ fontFamily: 'var(--font-academic)' }}
                  >
                    <FileText className="w-4 h-4 text-primary" /> Secrétariat Numérique & Guichet Express
                  </h2>
                  <p className="text-xs text-muted-foreground mt-0.5">Documents officiels avec cachet électronique et QR code de vérification</p>
                </div>
                <Link to="/student/documents" className="text-xs font-semibold text-primary hover:underline">
                  Voir toutes mes demandes →
                </Link>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* 1-Click Request Box */}
                <div className="bg-muted/35 p-5 rounded-xl border border-border space-y-3.5">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-primary">
                    <Plus className="w-4 h-4 text-primary" /> Demande Rapide 1-Clic
                  </div>
                  <p className="text-xs text-muted-foreground leading-relaxed">
                    Générez instantanément votre document officiel certifié par l'administration de l'ENCG Fès.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      data-testid="cta-request-attestation"
                      disabled={createRequest.isPending}
                      onClick={() => requestDocument('attestation')}
                      className="px-3.5 py-2 bg-primary hover:bg-secondary text-primary-foreground rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <Stamp className="w-3.5 h-3.5 text-[#DFA642]" /> Attestation de Scolarité
                    </button>
                    <button
                      type="button"
                      data-testid="cta-request-transcript"
                      disabled={createRequest.isPending}
                      onClick={() => requestDocument('releve')}
                      className="px-3.5 py-2 bg-card border border-border text-foreground hover:bg-muted rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
                    >
                      <FileText className="w-3.5 h-3.5 text-primary" /> Relevé de Notes
                    </button>
                  </div>
                </div>

                {/* Recent Signed Documents */}
                <div className="bg-muted/35 p-5 rounded-xl border border-border space-y-3">
                  <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground block">Dernières Pièces Signées</span>
                  {stats.recent_documents.length > 0 ? (
                    stats.recent_documents.map((doc: RecentDocument, i: number) => (
                      <div key={i} className="flex items-center justify-between bg-card p-3 rounded-lg border border-border">
                        <div className="space-y-0.5">
                          <p className="text-xs font-semibold text-foreground">{doc.title}</p>
                          <span className="text-[10px] font-mono text-[#1F615D] dark:text-[#66C7C1] font-semibold flex items-center gap-1">
                            <ShieldCheck className="w-3 h-3" /> Certifié SHA-256
                          </span>
                        </div>
                        <button
                          onClick={() => openAuthenticatedUrl(`/api/v1/student-portal/document-requests/${doc.id}/download`)}
                          className="p-2 bg-primary/8 hover:bg-primary/15 text-primary rounded-lg transition-colors cursor-pointer"
                          title="Télécharger le document PDF"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </div>
                    ))
                  ) : (
                    <div className="p-4 text-center rounded-lg bg-card border border-border space-y-1">
                      <FileText className="w-5 h-5 text-muted-foreground/60 mx-auto" />
                      <p className="text-xs font-semibold text-foreground">Aucun document demandé récemment</p>
                      <p className="text-[11px] text-muted-foreground">Utilisez la demande 1-Clic pour commander une attestation ou un relevé officiel.</p>
                    </div>
                  )}
                </div>
              </div>
            </div>

          </div>

          {/* ── Right Column ── */}
          <div className="space-y-6">

            {/* Academic Revision Assistant Card (Bleu de Fès & Zellige) */}
            <div className="erp-page-banner !border-t-0 rounded-2xl overflow-hidden relative">
              <ZelligeFrieze height={4} className="relative z-10" />
              <div className="p-6 space-y-4 relative z-10">
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-[0.08em] bg-white/10 text-[#DFA642] border border-white/15">
                    <KhatamStar size={11} className="text-[#DFA642]" /> Tuteur Pédagogique
                  </span>
                  <BrainCircuit className="w-5 h-5 text-[#DFA642]/85" />
                </div>
                <h3
                  className="text-base font-bold leading-snug text-white"
                  style={{ fontFamily: 'var(--font-academic)' }}
                >
                  Préparez vos révisions à partir des supports de cours
                </h3>
                <p className="text-xs text-white/75 leading-relaxed">
                  Générez des synthèses de cours, des exercices d'entraînement et vérifiez vos acquis avant les examens.
                </p>
                <Link
                  to="/student/ai-tutor"
                  className="inline-flex items-center justify-center gap-2 w-full py-2.5 bg-[#DFA642] hover:bg-[#e8b454] text-[#0B1F3F] font-semibold text-xs rounded-lg transition-colors"
                >
                  Ouvrir le Tuteur Pédagogique →
                </Link>
              </div>
            </div>

            {/* Assiduité & Absences Detail Card */}
            <div className="bg-card erp-surface rounded-2xl p-6 border border-border space-y-5">
              <div className="flex items-center justify-between">
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">Assiduité & Absences</h3>
                <span className="text-xs font-semibold text-foreground">Semestre Actif</span>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-center">
                <div className="bg-muted/45 p-3 rounded-xl border border-border">
                  <span className="text-xl font-bold text-foreground tabular-nums">{stats.absences.total}</span>
                  <span className="text-[9.5px] font-semibold text-muted-foreground block mt-0.5 uppercase tracking-[0.05em]">Total</span>
                </div>
                <div className="bg-[#2A7B76]/8 p-3 rounded-xl border border-[#2A7B76]/25">
                  <span className="text-xl font-bold text-[#1F615D] dark:text-[#66C7C1] tabular-nums">{stats.absences.justified}</span>
                  <span className="text-[9.5px] font-semibold text-[#1F615D] dark:text-[#66C7C1] block mt-0.5 uppercase tracking-[0.05em]">Justifiées</span>
                </div>
                <div className="bg-[#A31F24]/8 p-3 rounded-xl border border-[#A31F24]/25">
                  <span className="text-xl font-bold text-[#A31F24] dark:text-[#E57376] tabular-nums">{stats.absences.unjustified}</span>
                  <span className="text-[9.5px] font-semibold text-[#A31F24] dark:text-[#E57376] block mt-0.5 uppercase tracking-[0.05em]">Non just.</span>
                </div>
              </div>

              {stats.absences.unjustified > 0 ? (
                <div className="bg-[#A31F24]/8 p-3 rounded-lg border border-[#A31F24]/25 text-[#A31F24] dark:text-[#E57376] text-xs font-medium flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  Vous avez des absences non justifiées à régulariser.
                </div>
              ) : (
                <div className="bg-[#2A7B76]/8 p-3 rounded-lg border border-[#2A7B76]/25 text-[#1F615D] dark:text-[#66C7C1] text-xs font-medium flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-[#2A7B76] shrink-0" />
                  Situation d'assiduité 100% en règle.
                </div>
              )}

              <Link
                to="/student/absences"
                className="block w-full text-center bg-primary hover:bg-secondary text-primary-foreground font-semibold text-xs py-3 rounded-lg transition-colors"
              >
                Déposer un Justificatif →
              </Link>
            </div>

            {/* Fast Access to Convocations */}
            <div className="bg-card erp-surface rounded-2xl p-6 border border-border border-s-[3px] border-s-[#C88A1B] space-y-3">
              <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-[0.06em] text-[#9A670E] dark:text-[#DFA642]">
                <MailCheck className="w-4 h-4" /> Convocations aux Examens
              </div>
              <p className="text-xs text-muted-foreground leading-relaxed">
                Téléchargez votre convocation officielle avec numéro de table et QR code d'émargement.
              </p>
              <Link
                to="/student/convocations"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary hover:underline"
              >
                Voir mes convocations PDF <ArrowRight className="w-3.5 h-3.5" />
              </Link>
            </div>

          </div>

        </div>
      )}

      {/* ── Pass Digital QR Fullscreen Modal ── */}
      {showPassModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#0B1F3F]/70 backdrop-blur-sm">
          <div className="bg-card border border-border rounded-2xl w-full max-w-sm overflow-hidden text-center shadow-lg">
            <ZelligeFrieze height={4} />
            <div className="p-5 bg-gradient-to-r from-[#0B1F3F] to-[#133A72] text-white flex items-center justify-between text-start">
              <div>
                <span className="text-[10px] font-semibold uppercase tracking-[0.08em] text-[#DFA642]">Pass Numérique Étudiant</span>
                <h2
                  className="text-base font-bold text-white"
                  style={{ fontFamily: 'var(--font-academic)' }}
                >
                  Carte de Contrôle Campus
                </h2>
              </div>
              <button
                onClick={() => setShowPassModal(false)}
                className="w-8 h-8 flex items-center justify-center rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div
                className="w-48 h-48 mx-auto p-3 rounded-xl border border-border flex flex-col items-center justify-center"
                style={{ backgroundColor: '#ffffff' }}
              >
                <QRCodeSVG
                  value={passVerifyUrl}
                  size={168}
                  level="M"
                  bgColor="#ffffff"
                  fgColor="#0B1F3F"
                />
              </div>

              <div className="space-y-1">
                <h3
                  className="text-base font-bold text-foreground"
                  style={{ fontFamily: 'var(--font-academic)' }}
                >
                  {user?.name || 'Étudiant ENCG'}
                </h3>
                <p className="text-xs font-mono font-semibold text-muted-foreground tabular-nums">CNE: {studentCne} • CIN: {studentCin}</p>
                <span className="inline-block mt-2 px-3 py-1 rounded-md bg-[#2A7B76]/10 text-[#1F615D] dark:text-[#66C7C1] text-[10px] font-semibold uppercase tracking-[0.06em] border border-[#2A7B76]/25">
                  Statut Certifié ENCG Fès
                </span>
              </div>
            </div>

            <div className="p-4 border-t border-border bg-muted/40 flex justify-between items-center">
              <Link
                to="/profile/card"
                className="text-xs font-semibold text-primary hover:underline"
              >
                Voir Carte Complète →
              </Link>
              <button
                onClick={() => setShowPassModal(false)}
                className="px-4 py-2 bg-primary hover:bg-secondary text-primary-foreground font-semibold rounded-lg text-xs transition-colors cursor-pointer"
              >
                Fermer
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
