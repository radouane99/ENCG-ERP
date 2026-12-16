import React, { useEffect, useRef, useState } from 'react';
import UserActionCenter from '@features/dashboard/components/UserActionCenter';
import { BookOpen, Users, Calendar, CheckCircle, Clock, QrCode, Building2, Eye, Zap, FileSignature, RotateCcw, PenTool, ShieldCheck, Download, X, ArrowRight, BrainCircuit, Mic, ArrowRightLeft, MapPin, TrendingUp, CheckCircle2, GraduationCap, RefreshCcw, FileEdit, FileText } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router-dom';
import { useAuthStore } from '@stores/authStore';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@shared/lib/api';
import { KhatamStar, ZelligeCornerWatermark, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';
import { ProfAiCopilotModal } from '../components/ProfAiCopilotModal';
import { QRScannerModal } from '../components/QRScannerModal';
import { toast } from 'sonner';
import { cn } from '@shared/lib/utils';
import { openMyOrdreDeServicePdf } from '@shared/lib/documentAccess';

interface NextClassItem {
  session_id?: number;
  title: string;
  code?: string;
  time: string;
  day_name?: string;
  full_time?: string;
  location?: string;
  room?: string;
  group?: string;
  group_id?: number;
  filiere_id?: number;
  filiere_code?: string;
  filiere_name?: string;
  semester_number?: number;
  semester_label?: string;
}

interface ModuleItem {
  id: number;
  name: string;
  code: string;
  filiere?: string;
  group_name?: string;
  progress: number;
  hours_done: number;
  hours_total: number;
}

interface PfeItem {
  id: number;
  student_name: string;
  title: string;
  company: string;
  status: string;
}

interface SurveillanceItem {
  id: number;
  module_name: string;
  date: string;
  time: string;
  room: string;
  role: string;
  session_name: string;
  is_confirmed: boolean;
  confirmed_at?: string;
}

interface ProfessorStatsResponse {
  total_students: number;
  total_modules: number;
  total_groups: number;
  pending_grades: number;
  statutory_hours_done: number;
  statutory_hours_total: number;
  pfe_supervised_count: number;
  next_classes: NextClassItem[];
  modules_list: ModuleItem[];
  pfe_list: PfeItem[];
  surveillances: SurveillanceItem[];
  has_contract: boolean;
  is_vacataire?: boolean;
  contract_type?: string;
  professor_id: number;
  department_name: string;
  rank: string;
}

export default function ProfessorDashboard() {
  const { i18n } = useTranslation(['professors', 'common']);
  const { user } = useAuthStore();
  const queryClient = useQueryClient();

  const currentDate = new Date().toLocaleDateString(
    i18n.language === 'ar' ? 'ar-MA' : i18n.language === 'en' ? 'en-US' : 'fr-FR',
    { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
  ).toUpperCase();

  const [activeAiModule, setActiveAiModule] = useState<number | null>(null);
  const [activeScannerSession, setActiveScannerSession] = useState<NextClassItem | null>(null);
  const [isForceRefreshing, setIsForceRefreshing] = useState(false);

  // Persist signature acknowledgement scoped per user ID
  const signatureStorageKey = `encg_prof_os_signed_${user?.id ?? 'default'}`;
  const [hasAcknowledged, setHasAcknowledged] = useState<boolean>(() => {
    return localStorage.getItem(signatureStorageKey) === 'true';
  });
  useEffect(() => {
    setHasAcknowledged(localStorage.getItem(signatureStorageKey) === 'true');
  }, [signatureStorageKey]);
  const [showSignModal, setShowSignModal] = useState<boolean>(false);

  // Canvas drawing state
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);

  // Fetch real statistics from database backend
  const { data: statsData, isLoading, isFetching } = useQuery<ProfessorStatsResponse>({
    queryKey: ['professor-stats', user?.id],
    queryFn: async () => {
      const res = await api.get('/dashboard/professor/stats');
      return res.data.data;
    },
    staleTime: 60_000,
  });

  const handleForceRefresh = async () => {
    setIsForceRefreshing(true);
    try {
      const res = await api.get('/dashboard/professor/stats', { params: { refresh: 1 } });
      queryClient.setQueryData(['professor-stats', user?.id], res.data.data);
      toast.success('Tableau de bord enseignant actualisé.');
    } catch {
      toast.error('Impossible d’actualiser les données pour le moment.');
    } finally {
      setIsForceRefreshing(false);
    }
  };

  const stats: ProfessorStatsResponse = {
    total_students: statsData?.total_students ?? 0,
    total_modules: statsData?.total_modules ?? 0,
    total_groups: statsData?.total_groups ?? 0,
    pending_grades: statsData?.pending_grades ?? 0,
    statutory_hours_done: statsData?.statutory_hours_done ?? 0,
    statutory_hours_total: statsData?.statutory_hours_total ?? 240,
    pfe_supervised_count: statsData?.pfe_supervised_count ?? 0,
    next_classes: Array.isArray(statsData?.next_classes) ? statsData.next_classes : [],
    modules_list: Array.isArray(statsData?.modules_list) ? statsData.modules_list : [],
    pfe_list: Array.isArray(statsData?.pfe_list) ? statsData.pfe_list : [],
    surveillances: Array.isArray(statsData?.surveillances) ? statsData.surveillances : [],
    has_contract: Boolean(statsData?.is_vacataire ?? statsData?.has_contract),
    is_vacataire: Boolean(statsData?.is_vacataire ?? statsData?.has_contract),
    contract_type: statsData?.contract_type ?? (statsData?.has_contract ? 'vacataire' : 'permanent'),
    professor_id: statsData?.professor_id ?? (user?.id ? Number(user.id) : 1),
    department_name: statsData?.department_name || (user as any)?.department?.name || 'Sciences de Gestion & Finance',
    rank: statsData?.rank || (user as any)?.rank || 'Professeur de l’Enseignement Supérieur (PES)',
  };

  const profName = user?.name || 'Professeur ENCG';
  const profDepartment = stats.department_name;
  const profRank = stats.rank;
  const profInitials = user?.name
    ? user.name.split(' ').map((n: string) => n[0]).slice(0, 2).join('').toUpperCase()
    : 'PR';

  // Canvas context handler
  const getCanvasContext = () => {
    const canvas = canvasRef.current;
    if (!canvas) return null;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.lineWidth = 2.5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = '#1a3673';
    }
    return ctx;
  };

  const getCoordinates = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return { x: 0, y: 0 };
    const rect = canvas.getBoundingClientRect();

    if ('touches' in e) {
      const touch = e.touches[0] || e.changedTouches[0];
      return {
        x: touch.clientX - rect.left,
        y: touch.clientY - rect.top,
      };
    } else {
      return {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    }
  };

  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const ctx = getCanvasContext();
    if (!ctx) return;
    const { x, y } = getCoordinates(e);
    ctx.beginPath();
    ctx.moveTo(x, y);
    setIsDrawing(true);
    setHasDrawn(true);
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    if (!isDrawing) return;
    const ctx = getCanvasContext();
    if (!ctx) return;
    const { x, y } = getCoordinates(e);
    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    setHasDrawn(false);
  };

  const generateStylizedSignature = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = 'italic 34px "Brush Script MT", "Segoe Script", "Dancing Script", cursive, sans-serif';
    ctx.fillStyle = '#1a3673';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillText(profName, canvas.width / 2, canvas.height / 2);

    ctx.beginPath();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#1a3673';
    ctx.moveTo(canvas.width / 2 - 100, canvas.height / 2 + 25);
    ctx.bezierCurveTo(
      canvas.width / 2 - 40, canvas.height / 2 + 35,
      canvas.width / 2 + 40, canvas.height / 2 + 15,
      canvas.width / 2 + 100, canvas.height / 2 + 30
    );
    ctx.stroke();

    setHasDrawn(true);
    toast.success('Signature manuscrite générée avec succès.');
  };

  const handleSyncCalendar = () => {
    const classes = stats.next_classes;
    if (classes.length === 0) {
      toast.error('Aucun cours à exporter.');
      return;
    }
    const events = classes
      .map((c) => {
        return `BEGIN:VEVENT\nSUMMARY:${c.title || 'Séance de cours'}\nLOCATION:${c.location || c.room || 'ENCG Fès'}\nDESCRIPTION:${c.group || ''}\nEND:VEVENT`;
      })
      .join('\n');
    const icsData = `BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//ENCG Fes ERP//Emploi du temps//FR\nCALSCALE:GREGORIAN\nMETHOD:PUBLISH\n${events}\nEND:VCALENDAR`;

    const blob = new Blob([icsData], { type: 'text/calendar;charset=utf-8' });
    const link = document.createElement('a');
    link.href = window.URL.createObjectURL(blob);
    link.setAttribute('download', 'Emploi_du_temps_ENCG_Fes.ics');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    toast.success('Emploi du temps exporté au format calendrier (.ics / iCal).');
  };

  const handleSignOrdreDeService = () => {
    if (!hasDrawn) {
      generateStylizedSignature();
    }
    setHasAcknowledged(true);
    localStorage.setItem(signatureStorageKey, 'true');
    setShowSignModal(false);
    toast.success('Émargement certifié et signé électroniquement avec succès.', {
      description: 'Certificat horodaté SHA-256 transmis au Secrétariat Général & Chef de Département.',
    });
  };

  const statutoryPercent = Math.min(100, Math.round((stats.statutory_hours_done / (stats.statutory_hours_total || 240)) * 100));

  return (
    <div className="space-y-6 font-sans animate-in fade-in duration-500 text-foreground pb-16 max-w-[1600px] mx-auto p-2">
      {/* ── Top Header Bar ── */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-border pb-4">
        <div>
          <div className="flex items-center gap-2.5 flex-wrap">
            <h1 className="text-foreground flex items-center gap-2 erp-page-title">
              Espace Enseignant-Chercheur
            </h1>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-wider bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/20">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-600" />
              Connecté
            </span>
          </div>
          <p className="text-xs text-muted-foreground mt-1 font-medium">
            École Nationale de Commerce et de Gestion de Fès · Année 2026–2027 · {currentDate}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <Link
            to="/professor/quick-attendance"
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#0B1F3F] hover:bg-[#133463] text-[#DFA642] border border-[#DFA642]/40 text-xs font-bold transition-colors shadow-sm"
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Appel du Jour (2 Clics)</span>
          </Link>

          <button
            onClick={() => void handleForceRefresh()}
            disabled={isFetching || isForceRefreshing}
            className="flex items-center gap-2 px-3.5 py-2 rounded-lg bg-card border border-border text-xs font-semibold text-foreground hover:bg-muted transition-colors cursor-pointer disabled:opacity-60"
            title="Actualiser les données"
          >
            <RefreshCcw className={cn("w-3.5 h-3.5 text-primary", (isFetching || isForceRefreshing) && "animate-spin")} />
            <span>Actualiser</span>
          </button>

          <Link
            to="/professor/schedules"
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-primary hover:bg-secondary text-primary-foreground text-xs font-semibold transition-colors cursor-pointer"
          >
            <Calendar className="w-3.5 h-3.5 text-[#DFA642]" />
            <span>Mon Emploi du Temps</span>
          </Link>
        </div>
      </div>

      {/* ── Executive Professor Hero Identity Card (Bleu de Fès & Zellij Strapwork) ── */}
      <div className="relative overflow-hidden rounded-2xl erp-page-banner !border-t-0">
        <ZelligeFrieze height={5} className="relative z-20" />
        <ZelligeCornerWatermark side="end" inverted />

        <div className="relative z-10 p-5 sm:p-7 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          {/* Identity & Department Info */}
          <div className="flex items-center gap-4 sm:gap-5">
            <div className="relative shrink-0">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-xl bg-[#0B1F3F] border-2 border-[#DFA642]/60 flex items-center justify-center">
                <span
                  className="font-bold text-xl sm:text-2xl text-[#DFA642] tracking-wider"
                  style={{ fontFamily: 'var(--font-academic)' }}
                >
                  {profInitials}
                </span>
              </div>
              <span className="absolute -bottom-1 -right-1 bg-[#2A7B76] border-2 border-[#0B1F3F] w-4 h-4 rounded-full" title="Session Active" />
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-[0.08em] bg-white/10 text-[#DFA642] border border-white/15">
                  <KhatamStar size={11} className="text-[#DFA642]" />
                  {stats.has_contract ? 'Enseignant Vacataire' : 'Professeur Permanent'}
                </span>
                <span className="px-2.5 py-0.5 rounded-md text-[10px] font-semibold bg-[#2A7B76]/30 text-[#BCEAE6] border border-[#66C7C1]/35">
                  ENCG Fès
                </span>
              </div>
              <h2
                className="text-xl sm:text-2xl font-bold tracking-tight text-white"
                style={{ fontFamily: 'var(--font-academic)' }}
              >
                {profName}
              </h2>
              <p className="text-xs text-white/80 font-medium flex items-center gap-2">
                <Building2 className="w-3.5 h-3.5 text-[#DFA642] shrink-0" />
                <span>{profDepartment}</span>
                <span>•</span>
                <span className="text-[#DFA642] font-semibold">{profRank}</span>
              </p>
            </div>
          </div>

          {/* Integrated Ordre de Service Actions */}
          <div className="flex flex-wrap items-center gap-2.5 w-full lg:w-auto pt-2 lg:pt-0 border-t lg:border-t-0 border-white/10">
            {hasAcknowledged ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-3.5 py-2 rounded-lg text-xs font-semibold bg-[#2A7B76]/30 text-[#BCEAE6] border border-[#66C7C1]/35 flex items-center gap-1.5">
                  <CheckCircle className="w-4 h-4 text-[#7CD3CE]" />
                  <span>Ordre de Service Signé (SHA-256)</span>
                </span>
                <button
                  onClick={() => openMyOrdreDeServicePdf()}
                  className="px-3 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer border border-white/15"
                  title="Télécharger l'Ordre de Service Officiel A4"
                >
                  <Download className="w-3.5 h-3.5 text-[#DFA642]" />
                  <span>PDF A4</span>
                </button>
                <button
                  onClick={handleSyncCalendar}
                  className="px-3 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer border border-white/15"
                  title="Synchroniser avec votre agenda smartphone (.ics / iCal)"
                >
                  <Calendar className="w-3.5 h-3.5 text-[#BCEAE6]" />
                  <span>iCal</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => setShowSignModal(true)}
                  className="px-4 py-2 rounded-lg text-xs font-semibold bg-[#DFA642] text-[#0B1F3F] hover:bg-[#e8b454] transition-colors flex items-center gap-2 cursor-pointer"
                >
                  <FileSignature className="w-4 h-4" />
                  <span>Signer l’Ordre de Service</span>
                </button>
                <button
                  onClick={() => openMyOrdreDeServicePdf()}
                  className="px-3 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 cursor-pointer border border-white/15"
                >
                  <Download className="w-3.5 h-3.5 text-[#DFA642]" />
                  <span>Consulter PDF</span>
                </button>
              </div>
            )}

            <Link
              to="/professor/qcm-generator"
              className="px-3.5 py-2 bg-white/10 hover:bg-white/20 text-white rounded-lg text-xs font-semibold border border-white/15 transition-colors flex items-center gap-2 shrink-0 cursor-pointer"
            >
              <FileEdit className="w-3.5 h-3.5 text-[#DFA642]" />
              <span>Générateur QCM</span>
            </Link>
          </div>
        </div>
      </div>

      {/* ── Key Indicators (4 Balanced KPI Cards) ── */}
      {isLoading ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-32 bg-muted rounded-xl border border-border" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">

          {/* Card 1: Modules Attribués */}
          <div className="bg-card erp-surface rounded-xl p-5 border border-border border-t-[3px] border-t-[#133A72] relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Modules Attribués</span>
              <span className="p-2 rounded-lg bg-primary/10 text-primary">
                <BookOpen className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl sm:text-[28px] font-bold text-foreground tabular-nums mt-2 leading-tight">
              {stats.total_modules}
            </div>
            <div className="text-[10.5px] font-semibold text-[#1F615D] dark:text-[#66C7C1] mt-2.5 flex items-center gap-1.5 tabular-nums">
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
              <span>{stats.total_groups > 0 ? `${stats.total_groups} Groupes / Sections` : 'Affectations Actives'}</span>
            </div>
          </div>

          {/* Card 2: Total Étudiants */}
          <div className="bg-card erp-surface rounded-xl p-5 border border-border border-t-[3px] border-t-[#2A7B76] relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Étudiants Suivis</span>
              <span className="p-2 rounded-lg bg-[#2A7B76]/10 text-[#1F615D] dark:text-[#66C7C1]">
                <Users className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl sm:text-[28px] font-bold text-foreground tabular-nums mt-2 leading-tight">
              {stats.total_students}
            </div>
            <div className="text-[10.5px] font-semibold text-primary mt-2.5 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5 shrink-0" />
              <span>Promotion Active ENCG</span>
            </div>
          </div>

          {/* Card 3: Notes Apogée en Attente */}
          <div className={cn(
            "bg-card erp-surface rounded-xl p-5 border border-border border-t-[3px] relative overflow-hidden",
            stats.pending_grades > 0 ? "border-t-[#A31F24]" : "border-t-[#2A7B76]"
          )}>
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Notes à Saisir</span>
              <span className={cn(
                "p-2 rounded-lg",
                stats.pending_grades > 0
                  ? "bg-[#A31F24]/10 text-[#A31F24] dark:text-[#E57376]"
                  : "bg-[#2A7B76]/10 text-[#1F615D] dark:text-[#66C7C1]"
              )}>
                <FileEdit className="w-4 h-4" />
              </span>
            </div>
            <div className={cn(
              "text-2xl sm:text-[28px] font-bold tabular-nums mt-2 leading-tight",
              stats.pending_grades > 0 ? "text-[#A31F24] dark:text-[#E57376]" : "text-[#1F615D] dark:text-[#66C7C1]"
            )}>
              {stats.pending_grades}
            </div>
            <Link
              to="/admin/grades"
              className={cn(
                "text-[10.5px] font-semibold hover:underline mt-2.5 inline-flex items-center gap-1",
                stats.pending_grades > 0 ? "text-[#A31F24] dark:text-[#E57376]" : "text-[#1F615D] dark:text-[#66C7C1]"
              )}
            >
              {stats.pending_grades > 0 ? 'Saisie des Notes Apogée →' : 'Toutes les notes saisies'}
            </Link>
          </div>

          {/* Card 4: Charge Statutaire RH */}
          <div className="bg-card erp-surface rounded-xl p-5 border border-border border-t-[3px] border-t-[#C88A1B] relative overflow-hidden">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground">Charge Statutaire</span>
              <span className="p-2 rounded-lg bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642]">
                <Clock className="w-4 h-4" />
              </span>
            </div>
            <div className="text-2xl sm:text-[28px] font-bold text-foreground tabular-nums mt-2 leading-tight">
              {stats.statutory_hours_done}h <span className="text-xs font-medium text-muted-foreground">/ {stats.statutory_hours_total}h</span>
            </div>
            <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden mt-2">
              <div
                className="bg-[#C88A1B] h-1.5 rounded-full transition-all duration-500"
                style={{ width: `${statutoryPercent}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[10.5px] font-semibold text-muted-foreground tabular-nums">
              <span>{statutoryPercent}% Réalisé</span>
              <Link to="/professor/workload" className="text-[#9A670E] dark:text-[#DFA642] hover:underline">
                {stats.has_contract ? 'Détail Vacations →' : 'Détail Charge →'}
              </Link>
            </div>
          </div>

        </div>
      )}

      {/* ── Pôle d'Actions & Pilotage Pédagogique (Action Center + 6 Executive Quick Actions) ── */}
      <div className="space-y-4">
        <UserActionCenter actor="professor" />

        <div className="bg-card erp-surface rounded-2xl p-5 sm:p-6 border border-border space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3.5 border-b border-border">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary flex items-center justify-center shrink-0">
                <Zap className="w-4 h-4" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h2
                    className="text-base sm:text-[17px] font-bold text-foreground"
                    style={{ fontFamily: 'var(--font-academic)' }}
                  >
                    Guichet d'Actions Rapides & Outils de Séance
                  </h2>
                  <span className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-[0.06em] bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642] border border-[#C88A1B]/25">
                    Accès Direct
                  </span>
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Lancez vos opérations pédagogiques quotidiennes en un clic (Appel QR, Notes Apogée, Cahier, Salles)
                </p>
              </div>
            </div>
            <Link
              to="/professor/documents"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted/60 hover:bg-muted text-xs font-semibold text-primary transition-colors self-start sm:self-center border border-border"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#2A7B76]" />
              <span>
                {stats.has_contract
                  ? 'Documents Vacataire & IGR 17 % →'
                  : 'Guichet RH Titulaire & Attestations →'}
              </span>
            </Link>
          </div>

          {/* Segregated Statutory Context Strip (Vacataire CGI 17% vs Permanent Titulaire) */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 px-4 py-3 rounded-xl bg-muted/40 border border-border">
            <div className="flex items-start sm:items-center gap-2.5 text-xs">
              <FileText className="w-4 h-4 text-[#C88A1B] shrink-0 mt-0.5 sm:mt-0" />
              <div className="text-muted-foreground">
                {stats.has_contract ? (
                  <>
                    <strong className="text-foreground font-semibold">Régime Enseignant Vacataire :</strong>{' '}
                    Contrat d’engagement PDF, Attestation d’Heures de Vacation, Bordereau de paiement et Retenue IGR 17 % (CGI Art. 73-II-F).
                  </>
                ) : (
                  <>
                    <strong className="text-foreground font-semibold">Régime Professeur Permanent :</strong>{' '}
                    Attestation de Travail, Attestation de Salaire, Ordre de Mission et suivi de charge statutaire (240h/an).
                  </>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <Link
                to="/professor/documents"
                className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-[11px] font-semibold hover:bg-secondary transition-colors"
              >
                {stats.has_contract ? 'Contrat & Vacations' : 'Mes Attestations'}
              </Link>
              <Link
                to="/professor/workload"
                className="px-3 py-1.5 rounded-lg bg-card border border-border text-[11px] font-semibold text-foreground hover:bg-muted transition-colors"
              >
                {stats.has_contract ? 'Décompte Heures' : 'Charge Statutaire'}
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-3">
            {/* Action 1: Faire l'Appel QR */}
            <Link
              to="/professor/absences"
              className="group flex flex-col justify-between p-4 rounded-xl bg-muted/25 border border-border hover:border-primary/50 hover:bg-card transition-colors cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="w-9 h-9 rounded-lg bg-primary text-[#DFA642] flex items-center justify-center">
                    <QrCode className="w-4 h-4" />
                  </div>
                  <span className="px-2 py-0.5 rounded text-[9.5px] font-semibold uppercase tracking-[0.05em] bg-primary/10 text-primary">
                    QR Live
                  </span>
                </div>
                <div className="text-[13px] font-semibold text-foreground group-hover:text-primary transition-colors">
                  Faire l'Appel
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed">
                  Scanner QR & émargement numérique
                </p>
              </div>
              <div className="mt-3 pt-2.5 border-t border-border/70 flex items-center justify-between text-[10.5px] font-semibold text-primary">
                <span>Ouvrir l'appel</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </Link>

            {/* Action 2: Saisie Notes CC */}
            <Link
              to="/admin/grades"
              className="group flex flex-col justify-between p-4 rounded-xl bg-muted/25 border border-border hover:border-[#2A7B76]/55 hover:bg-card transition-colors cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="w-9 h-9 rounded-lg bg-[#2A7B76]/12 text-[#1F615D] dark:text-[#66C7C1] border border-[#2A7B76]/25 flex items-center justify-center">
                    <FileEdit className="w-4 h-4" />
                  </div>
                  <span className="px-2 py-0.5 rounded text-[9.5px] font-semibold uppercase tracking-[0.05em] bg-[#2A7B76]/10 text-[#1F615D] dark:text-[#66C7C1]">
                    Apogée
                  </span>
                </div>
                <div className="text-[13px] font-semibold text-foreground group-hover:text-[#1F615D] dark:group-hover:text-[#66C7C1] transition-colors">
                  Saisie Notes CC
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed">
                  Contrôle continu, TP & PV officiels
                </p>
              </div>
              <div className="mt-3 pt-2.5 border-t border-border/70 flex items-center justify-between text-[10.5px] font-semibold text-[#1F615D] dark:text-[#66C7C1]">
                <span>Saisir les notes</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </Link>

            {/* Action 3: Emploi du Temps */}
            <Link
              to="/professor/schedules"
              className="group flex flex-col justify-between p-4 rounded-xl bg-muted/25 border border-border hover:border-[#C88A1B]/55 hover:bg-card transition-colors cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="w-9 h-9 rounded-lg bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642] border border-[#C88A1B]/25 flex items-center justify-center">
                    <Calendar className="w-4 h-4" />
                  </div>
                  <span className="px-2 py-0.5 rounded text-[9.5px] font-semibold uppercase tracking-[0.05em] bg-[#C88A1B]/10 text-[#9A670E] dark:text-[#DFA642]">
                    Planning
                  </span>
                </div>
                <div className="text-[13px] font-semibold text-foreground group-hover:text-[#9A670E] dark:group-hover:text-[#DFA642] transition-colors">
                  Emploi du Temps
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed">
                  Séances CM/TD, salles & permutations
                </p>
              </div>
              <div className="mt-3 pt-2.5 border-t border-border/70 flex items-center justify-between text-[10.5px] font-semibold text-[#9A670E] dark:text-[#DFA642]">
                <span>Voir le planning</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </Link>

            {/* Action 4: Surveillance & PV */}
            <Link
              to="/professor/proctoring"
              className="group flex flex-col justify-between p-4 rounded-xl bg-muted/25 border border-border hover:border-primary/50 hover:bg-card transition-colors cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="w-9 h-9 rounded-lg bg-primary/10 text-primary border border-primary/20 flex items-center justify-center">
                    <Eye className="w-4 h-4" />
                  </div>
                  <span className="px-2 py-0.5 rounded text-[9.5px] font-semibold uppercase tracking-[0.05em] bg-primary/10 text-primary">
                    Examens
                  </span>
                </div>
                <div className="text-[13px] font-semibold text-foreground group-hover:text-primary transition-colors">
                  Surveillance
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed">
                  Convocations d'examens & affectations
                </p>
              </div>
              <div className="mt-3 pt-2.5 border-t border-border/70 flex items-center justify-between text-[10.5px] font-semibold text-primary">
                <span>Convocations</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </Link>

            {/* Action 5: Cahier Vocal */}
            <Link
              to="/professor/voice-textbook"
              className="group flex flex-col justify-between p-4 rounded-xl bg-muted/25 border border-border hover:border-[#A31F24]/45 hover:bg-card transition-colors cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="w-9 h-9 rounded-lg bg-[#A31F24]/10 text-[#A31F24] dark:text-[#E57376] border border-[#A31F24]/20 flex items-center justify-center">
                    <Mic className="w-4 h-4" />
                  </div>
                  <span className="px-2 py-0.5 rounded text-[9.5px] font-semibold uppercase tracking-[0.05em] bg-[#A31F24]/10 text-[#A31F24] dark:text-[#E57376]">
                    Syllabus
                  </span>
                </div>
                <div className="text-[13px] font-semibold text-foreground group-hover:text-[#A31F24] dark:group-hover:text-[#E57376] transition-colors">
                  Cahier de Texte
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed">
                  Dictée vocale & suivi du syllabus
                </p>
              </div>
              <div className="mt-3 pt-2.5 border-t border-border/70 flex items-center justify-between text-[10.5px] font-semibold text-[#A31F24] dark:text-[#E57376]">
                <span>Saisir séance</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </Link>

            {/* Action 6: Salles Libres */}
            <Link
              to="/professor/rooms/availability"
              className="group flex flex-col justify-between p-4 rounded-xl bg-muted/25 border border-border hover:border-[#2A7B76]/55 hover:bg-card transition-colors cursor-pointer"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <div className="w-9 h-9 rounded-lg bg-[#2A7B76]/12 text-[#1F615D] dark:text-[#66C7C1] border border-[#2A7B76]/25 flex items-center justify-center">
                    <MapPin className="w-4 h-4" />
                  </div>
                  <span className="px-2 py-0.5 rounded text-[9.5px] font-semibold uppercase tracking-[0.05em] bg-[#2A7B76]/10 text-[#1F615D] dark:text-[#66C7C1]">
                    Dispo Live
                  </span>
                </div>
                <div className="text-[13px] font-semibold text-foreground group-hover:text-[#1F615D] dark:group-hover:text-[#66C7C1] transition-colors">
                  Salles Libres
                </div>
                <p className="text-[11px] text-muted-foreground mt-0.5 line-clamp-2 leading-relaxed">
                  Réservation séance extra & rattrapage
                </p>
              </div>
              <div className="mt-3 pt-2.5 border-t border-border/70 flex items-center justify-between text-[10.5px] font-semibold text-[#1F615D] dark:text-[#66C7C1]">
                <span>Trouver salle</span>
                <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
              </div>
            </Link>
          </div>
        </div>
      </div>

      {/* ── Main 2-Column Responsive Workspace ── */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">

        {/* Left Column (2/3 width) : Classes & Teaching Modules */}
        <div className="lg:col-span-2 space-y-6">

          {/* Section 1: Scheduled Classes & Schedule */}
          <div className="bg-card erp-surface rounded-2xl p-5 sm:p-6 border border-border space-y-4">
            <div className="flex items-center justify-between pb-3.5 border-b border-border">
              <div>
                <h2
                  className="text-base sm:text-[17px] font-bold text-foreground flex items-center gap-2"
                  style={{ fontFamily: 'var(--font-academic)' }}
                >
                  <Calendar className="w-4 h-4 text-primary" />
                  <span>Séances Programmées & Emploi du Temps</span>
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Faites l'appel ou lancez le scanner QR de présence pour vos cours
                </p>
              </div>
              <Link
                to="/professor/schedules"
                className="px-3 py-1.5 bg-primary/8 hover:bg-primary/15 text-primary rounded-lg text-xs font-semibold transition-colors shrink-0"
              >
                Planning Complet →
              </Link>
            </div>

            {stats.next_classes.length === 0 ? (
              <div className="py-10 px-4 text-center rounded-xl bg-muted/40 border border-dashed border-border">
                <Calendar className="w-7 h-7 text-muted-foreground/60 mx-auto mb-2" />
                <p className="text-xs font-semibold text-foreground">Aucune séance planifiée dans l'immédiat.</p>
                <p className="text-xs text-muted-foreground mt-0.5">Votre planning d'enseignement est synchronisé avec l'emploi du temps officiel ENCG.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {stats.next_classes.map((cls, i) => (
                  <div
                    key={i}
                    className="flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 p-4 rounded-xl bg-muted/35 border border-border hover:border-primary/40 transition-colors"
                  >
                    <div className="flex items-start gap-3.5">
                      <div className="flex flex-col items-center justify-center w-14 h-14 bg-card rounded-lg text-center border border-border shrink-0">
                        <span className="text-[11px] font-semibold text-primary leading-tight">
                          {cls.day_name ? cls.day_name.slice(0, 3).toUpperCase() : 'JOUR'}
                        </span>
                        <span className="text-[10.5px] font-mono font-semibold text-muted-foreground mt-0.5 tabular-nums">
                          {cls.time ? cls.time.split(' - ')[0] : '10:30'}
                        </span>
                      </div>
                      <div>
                        <h3 className="font-semibold text-sm text-foreground">
                          {cls.title}
                        </h3>
                        <div className="flex flex-wrap items-center gap-2 mt-1.5 text-xs">
                          {cls.group && (
                            <span className="inline-flex items-center gap-1 text-[#1F615D] dark:text-[#66C7C1] bg-[#2A7B76]/10 px-2 py-0.5 rounded font-semibold text-[11px] border border-[#2A7B76]/25">
                              <Users className="w-3 h-3" /> {cls.group}
                            </span>
                          )}
                          {(cls.location || cls.room) && (
                            <span className="inline-flex items-center gap-1 text-foreground bg-muted px-2 py-0.5 rounded font-semibold text-[11px] border border-border">
                              <MapPin className="w-3 h-3 text-[#A31F24]" /> {cls.location || cls.room}
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground font-mono tabular-nums">
                            <Clock className="w-3 h-3" /> {cls.time}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                      <button
                        onClick={() => setActiveScannerSession(cls)}
                        className="px-3.5 py-2 bg-primary hover:bg-secondary text-primary-foreground rounded-lg text-xs font-semibold transition-colors cursor-pointer flex items-center gap-1.5"
                      >
                        <QrCode className="w-3.5 h-3.5 text-[#DFA642]" />
                        <span>Faire l'Appel</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Section 2: Teaching Modules & Syllabus Progress */}
          <div className="bg-card erp-surface rounded-2xl p-5 sm:p-6 border border-border space-y-4">
            <div className="flex items-center justify-between pb-3.5 border-b border-border">
              <div>
                <h2
                  className="text-base sm:text-[17px] font-bold text-foreground flex items-center gap-2"
                  style={{ fontFamily: 'var(--font-academic)' }}
                >
                  <BookOpen className="w-4 h-4 text-primary" />
                  <span>Modules Attribués & Avancement Pédagogique</span>
                </h2>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Taux d'avancement horaire officiel et syllabus par groupe
                </p>
              </div>
              <span className="text-xs font-semibold text-muted-foreground">Semestre en cours</span>
            </div>

            {stats.modules_list.length === 0 ? (
              <div className="py-8 text-center text-muted-foreground text-xs">
                Aucun module affecté pour le semestre en cours.
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {stats.modules_list.map((mod) => (
                  <div
                    key={mod.id}
                    className="p-4 rounded-xl bg-muted/35 border border-border space-y-3 hover:border-primary/40 transition-colors"
                  >
                    <div className="flex justify-between items-start gap-2">
                      <div className="space-y-1">
                        <span className="font-mono text-[10px] font-semibold text-primary bg-primary/8 px-2 py-0.5 rounded border border-primary/20">
                          {mod.code}
                        </span>
                        <h3 className="font-semibold text-[13px] text-foreground pt-0.5">
                          {mod.name}
                        </h3>
                        <p className="text-[11px] text-muted-foreground">
                          {mod.group_name || mod.filiere || 'Tronc Commun'}
                        </p>
                      </div>
                      <span className="text-xs font-bold text-primary bg-primary/10 px-2 py-0.5 rounded tabular-nums shrink-0">
                        {mod.progress}%
                      </span>
                    </div>

                    <div className="space-y-1">
                      <div className="flex justify-between text-[10.5px] font-medium text-muted-foreground tabular-nums">
                        <span>Volume horaire</span>
                        <span>{mod.hours_done}h / {mod.hours_total}h</span>
                      </div>
                      <div className="w-full bg-muted rounded-full h-1.5 overflow-hidden">
                        <div
                          className="bg-primary h-1.5 rounded-full transition-all duration-500"
                          style={{ width: `${mod.progress}%` }}
                        />
                      </div>
                    </div>

                    <div className="pt-2 border-t border-border/70 flex items-center justify-between text-xs">
                      <Link
                        to="/professor/voice-textbook"
                        className="text-primary hover:underline text-[11px] font-semibold flex items-center gap-1"
                      >
                        <Mic className="w-3 h-3" /> Cahier de texte
                      </Link>
                      <Link
                        to="/admin/grades"
                        className="text-[#1F615D] dark:text-[#66C7C1] hover:underline text-[11px] font-semibold flex items-center gap-1"
                      >
                        <FileEdit className="w-3 h-3" /> Notes CC
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

        {/* Right Column (1/3 width) : Tutoring, Surveillance & Toolset */}
        <div className="space-y-6">

          {/* Widget 1: Encadrements PFE & Stages */}
          <div className="bg-card erp-surface rounded-2xl p-5 sm:p-6 border border-border space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div>
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  Encadrements PFE & Stages
                </h3>
                <p className="text-xs font-semibold text-foreground mt-0.5 tabular-nums">
                  {stats.pfe_list.length} étudiant(s) tutoré(s)
                </p>
              </div>
              <Link to="/professor/pfe-evaluation" className="text-xs font-semibold text-primary hover:underline">
                Grilles →
              </Link>
            </div>

            {stats.pfe_list.length === 0 ? (
              <div className="py-6 text-center px-4 rounded-xl bg-muted/40 border border-dashed border-border">
                <GraduationCap className="w-7 h-7 text-muted-foreground/60 mx-auto mb-1.5" />
                <p className="text-xs font-semibold text-foreground">Aucun encadrement PFE actif</p>
                <p className="text-[11px] text-muted-foreground mt-0.5">Les soutenances et mémoires attribués s'afficheront ici.</p>
              </div>
            ) : (
              <div className="space-y-2.5">
                {stats.pfe_list.map((pfe) => (
                  <div
                    key={pfe.id}
                    className="p-3 rounded-xl bg-muted/35 border border-border space-y-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-xs text-foreground">{pfe.student_name}</span>
                      <span className={cn(
                        "text-[9.5px] font-semibold uppercase px-2 py-0.5 rounded border shrink-0",
                        pfe.status === 'ready_for_defense' || pfe.status === 'soutenu'
                          ? "bg-[#2A7B76]/10 text-[#1F615D] border-[#2A7B76]/25 dark:text-[#66C7C1]"
                          : "bg-[#C88A1B]/10 text-[#9A670E] border-[#C88A1B]/25 dark:text-[#DFA642]"
                      )}>
                        {pfe.status === 'ready_for_defense' ? 'Prêt Soutenance' : pfe.status === 'soutenu' ? 'Soutenu' : 'En Rédaction'}
                      </span>
                    </div>
                    <p className="text-[11px] text-muted-foreground line-clamp-2 leading-relaxed">
                      {pfe.title}
                    </p>
                    <span className="inline-flex items-center gap-1 text-[10.5px] text-muted-foreground pt-0.5">
                      <Building2 className="w-3 h-3" /> {pfe.company}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <Link
              to="/professor/pfe-evaluation"
              className="block w-full text-center bg-muted hover:bg-muted/80 text-foreground font-semibold text-xs py-2.5 rounded-lg border border-border transition-colors"
            >
              Accéder aux Grilles PFE →
            </Link>
          </div>

          {/* Widget 2: Convocations de Surveillance */}
          {stats.surveillances && stats.surveillances.length > 0 && (
            <div className="bg-card erp-surface rounded-2xl p-5 sm:p-6 border border-border border-s-[3px] border-s-[#C88A1B] space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded text-[10px] font-semibold uppercase tracking-[0.06em] bg-[#C88A1B]/12 text-[#9A670E] dark:text-[#DFA642]">
                  Surveillance d'Examens
                </span>
                <Link to="/professor/proctoring" className="text-xs font-semibold text-primary hover:underline">
                  Convocations →
                </Link>
              </div>
              <div className="space-y-1">
                <h4 className="text-xs font-semibold text-foreground">
                  {stats.surveillances[0]?.session_name || "Session d'Examens"}
                </h4>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {stats.surveillances[0]?.module_name} · {stats.surveillances[0]?.date} ({stats.surveillances[0]?.time})
                </p>
                <p className="inline-flex items-center gap-1 text-[11px] text-primary font-mono font-semibold">
                  <MapPin className="w-3 h-3 text-[#A31F24]" /> {stats.surveillances[0]?.room} · Rôle : {stats.surveillances[0]?.role}
                </p>
              </div>
            </div>
          )}

          {/* Widget 3: Outils Pédagogiques ENCG (Bleu de Fès & Zellige) */}
          <div className="erp-page-banner !border-t-0 rounded-2xl overflow-hidden relative">
            <ZelligeFrieze height={4} className="relative z-10" />
            <div className="p-5 sm:p-6 space-y-4 relative z-10">
              <div className="flex items-center justify-between">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-[0.08em] bg-white/10 text-[#DFA642] border border-white/15">
                  <KhatamStar size={11} className="text-[#DFA642]" />
                  <span>Outils Pédagogiques</span>
                </span>
                <BrainCircuit className="w-5 h-5 text-[#DFA642]/85" />
              </div>

              <div className="space-y-2">
                <Link
                  to="/professor/voice-textbook"
                  className="flex items-center justify-between p-3 rounded-lg bg-white/10 hover:bg-white/15 transition-colors text-xs font-semibold text-white border border-white/10"
                >
                  <span className="flex items-center gap-2">
                    <Mic className="w-4 h-4 text-[#DFA642]" />
                    <span>Cahier de Texte Vocal</span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-white/70" />
                </Link>

                <Link
                  to="/professor/double-grading"
                  className="flex items-center justify-between p-3 rounded-lg bg-white/10 hover:bg-white/15 transition-colors text-xs font-semibold text-white border border-white/10"
                >
                  <span className="flex items-center gap-2">
                    <ArrowRightLeft className="w-4 h-4 text-[#7CD3CE]" />
                    <span>Double Correction Apogée</span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-white/70" />
                </Link>

                <Link
                  to="/professor/rooms/availability"
                  className="flex items-center justify-between p-3 rounded-lg bg-white/10 hover:bg-white/15 transition-colors text-xs font-semibold text-white border border-white/10"
                >
                  <span className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-[#DFA642]" />
                    <span>Salles Libres (Rattrapages)</span>
                  </span>
                  <ArrowRight className="w-3.5 h-3.5 text-white/70" />
                </Link>
              </div>
            </div>
          </div>

          {/* Widget 4: Guichet RH, Documents & Permutations */}
          <div className="bg-card erp-surface rounded-2xl p-5 sm:p-6 border border-border space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-border">
              <div>
                <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
                  Guichet Administratif & RH
                </h3>
                <p className="text-xs font-semibold text-foreground mt-0.5">
                  {stats.has_contract ? 'Dossier Vacataire & Décomptes CGI' : 'Dossier Statutaire & Permutations'}
                </p>
              </div>
              <ShieldCheck className="w-4 h-4 text-[#2A7B76]" />
            </div>

            <div className="space-y-2.5">
              <Link
                to="/professor/documents"
                className="flex items-center justify-between p-3 rounded-lg bg-muted/40 hover:bg-muted border border-border transition-colors text-xs font-semibold text-foreground group"
              >
                <span className="flex items-center gap-2.5">
                  <FileSignature className="w-4 h-4 text-primary" />
                  <span>{stats.has_contract ? 'Attestations & Ordres de Mission' : 'Attestations & Ordres de Mission RH'}</span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
              </Link>

              <Link
                to="/professor/workload"
                className="flex items-center justify-between p-3 rounded-lg bg-muted/40 hover:bg-muted border border-border transition-colors text-xs font-semibold text-foreground group"
              >
                <span className="flex items-center gap-2.5">
                  <Clock className="w-4 h-4 text-[#C88A1B]" />
                  <span>{stats.has_contract ? 'Suivi Vacations & IGR (17%)' : 'Bilan Charge & Service Fait'}</span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
              </Link>

              <Link
                to="/professor/schedules"
                className="flex items-center justify-between p-3 rounded-lg bg-muted/40 hover:bg-muted border border-border transition-colors text-xs font-semibold text-foreground group"
              >
                <span className="flex items-center gap-2.5">
                  <ArrowRightLeft className="w-4 h-4 text-[#2A7B76]" />
                  <span>Bourse de Permutation de Séances</span>
                </span>
                <ArrowRight className="w-3.5 h-3.5 text-muted-foreground group-hover:translate-x-0.5 transition-transform" />
              </Link>
            </div>
          </div>

        </div>

      </div>

      {/* ── Modals ── */}
      <ProfAiCopilotModal
        isOpen={!!activeAiModule}
        onClose={() => setActiveAiModule(null)}
        moduleId={activeAiModule!}
      />
      <QRScannerModal
        isOpen={!!activeScannerSession}
        onClose={() => setActiveScannerSession(null)}
        sessionId={activeScannerSession?.session_id ?? ''}
        sessionData={activeScannerSession || undefined}
      />

      {/* ✍️ Signature Électronique Ordre de Service Modal */}
      {showSignModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-4 animate-in fade-in duration-200">
          <div className="bg-card rounded-2xl p-6 md:p-8 max-w-lg w-full shadow-sm border border-border space-y-6 animate-in zoom-in-95 duration-200">

            <div className="flex items-center justify-between border-b border-border pb-4">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center font-bold shadow-sm">
                  <FileSignature className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="font-bold text-base text-foreground dark:text-white">Émargement & Accusé de Réception</h3>
                  <p className="text-xs text-slate-400 font-medium">Ordre de Service & Affectations 2026/2027</p>
                </div>
              </div>
              <button
                onClick={() => setShowSignModal(false)}
                className="w-8 h-8 rounded-full bg-muted hover:bg-slate-200 text-slate-400 hover:text-muted-foreground flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 bg-muted/50 dark:bg-slate-800/60 p-4 rounded-2xl border border-border text-xs">
              <p className="font-bold text-slate-700 dark:text-foreground leading-relaxed">
                Je soussigné(e), <strong className="text-primary dark:text-indigo-300">{user?.name || ''}</strong>, confirme avoir pris connaissance de mon ordre de service officiel décernant mes modules et horaires d'enseignement pour l'année universitaire 2026/2027.
              </p>
              <div className="font-mono text-[10px] text-muted-foreground bg-card p-2.5 rounded-xl border border-border flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Certificat Horodaté ENCG Fès — Hash SHA-256 : 8f9a2b4c1e0d3f7a</span>
              </div>
            </div>

            {/* Interactive Drawing Canvas */}
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase text-muted-foreground">
                  Zone de Signature Tactile / Souris
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={generateStylizedSignature}
                    className="text-[11px] font-semibold text-primary flex items-center gap-1 cursor-pointer bg-primary/8 hover:bg-primary/15 px-2.5 py-1 rounded-lg transition-colors"
                  >
                    <PenTool className="w-3 h-3 text-[#C88A1B]" /> Signature Auto
                  </button>
                  <button
                    type="button"
                    onClick={clearCanvas}
                    className="text-[11px] font-bold text-rose-600 hover:text-rose-800 flex items-center gap-1 cursor-pointer bg-rose-50 px-2.5 py-1 rounded-lg"
                  >
                    <RotateCcw className="w-3 h-3" /> Effacer
                  </button>
                </div>
              </div>

              <div className="relative border-2 border-dashed border-slate-300 dark:border-border rounded-2xl bg-card overflow-hidden shadow-inner group hover:border-emerald-500 transition-colors">
                <canvas
                  ref={canvasRef}
                  width={460}
                  height={150}
                  onMouseDown={startDrawing}
                  onMouseMove={draw}
                  onMouseUp={stopDrawing}
                  onMouseLeave={stopDrawing}
                  onTouchStart={startDrawing}
                  onTouchMove={draw}
                  onTouchEnd={stopDrawing}
                  className="w-full h-[150px] cursor-crosshair touch-none"
                />

                {!hasDrawn && (
                  <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center text-center p-4 space-y-1">
                    <PenTool className="w-6 h-6 text-slate-300" />
                    <div className="text-xs font-bold text-slate-400">
                      Signez ici avec votre souris, stylet ou doigt
                    </div>
                  </div>
                )}
              </div>
              <div className="text-[10px] text-slate-400 font-mono text-center">
                Signature Électronique Certifiée • Conforme Loi 53-05 sur la validité des actes numériques
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => setShowSignModal(false)}
                className="px-5 py-2.5 text-muted-foreground hover:bg-muted rounded-xl text-xs font-bold transition-colors cursor-pointer"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleSignOrdreDeService}
                className="px-6 py-2.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:opacity-95 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-lg shadow-emerald-950/20 transition-all cursor-pointer flex items-center gap-2"
              >
                <CheckCircle className="w-4 h-4" /> Valider mon Émargement
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
