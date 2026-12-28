import React, { useState, useRef, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/shared/lib/api';
import { downloadCalendarIcs } from '@shared/lib/documentAccess';
import { useAuthStore } from '@stores/authStore';
import { toast } from 'sonner';
import { Eye, CheckCircle2, Clock, MapPin, Users, ShieldCheck, Building2, CalendarDays, Download, Search, CheckCheck, Loader2, X, PenTool, Sparkles, RotateCcw, Stamp, Printer } from 'lucide-react';
import { cn } from '@/shared/lib/utils';
import { Spinner } from '@shared/components/ui/Spinner';
import { AnimatePresence, motion } from 'framer-motion';

interface SurveillanceItem {
  id: number | string;
  reference: string;
  module_name: string;
  session_name?: string;
  session_type: string;
  role: string;
  is_principal?: boolean;
  date_month: string;
  date_day: string;
  date_full?: string;
  time: string;
  room: string;
  group_name: string;
  is_confirmed: boolean;
  color_theme?: string;
}

export default function ProfessorProctoring() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const authUser = useAuthStore((s) => s.user);
  const teacherSlug = (
    authUser?.name 
    || ((authUser as any)?.first_name ? `${(authUser as any).first_name} ${(authUser as any).last_name || ''}`.trim() : '')
    || 'Enseignant'
  ).replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_-]/g, '');

  const [filter, setFilter] = useState<'all' | 'confirmed' | 'pending'>('all');
  const [confirmedMap, setConfirmedMap] = useState<Record<string, boolean>>({});
  const [confirmingRef, setConfirmingRef] = useState<string | null>(null);
  const [isDownloadingIcs, setIsDownloadingIcs] = useState(false);
  const [activeExamAttendance, setActiveExamAttendance] = useState<SurveillanceItem | null>(null);
  const [searchStudent, setSearchStudent] = useState('');
  const [studentStatuses, setStudentStatuses] = useState<Record<number, 'present' | 'absent'>>({});
  
  // Digital signature states
  // Digital signature states
const [signatureMode, setSignatureMode] = useState<'digital' | 'pad'>('digital');
  const [isSigned, setIsSigned] = useState(false);
  const [signatureStamp, setSignatureStamp] = useState<{
    signer: string;
    role: string;
    date: string;
    hash: string;
} | null>(null);
  const [isSavingSignature, setIsSavingSignature] = useState(false);

  // Canvas drawing pad
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isDrawing, setIsDrawing] = useState(false);
  const [hasDrawn, setHasDrawn] = useState(false);

  // 1. Fetch professor's surveillance sessions
  // 1. Fetch professor's surveillance sessions
const { data: serverSurveillances, isLoading, isError, refetch } = useQuery({
    queryKey: ['professor-surveillances'],
    queryFn: async () => {
        const res = await api.get('/professor/my-surveillances');
        return res?.data?.data || null;
    },
    staleTime: 60000,
});

  // 2. Fetch exam room students when attendance modal is open (All 24 students G1+G2)
  // 2. Fetch exam room students when attendance modal is open (All 24 students G1+G2)
const { data: examStudents = [], isLoading: isLoadingExamStudents } = useQuery({
    queryKey: ['exam-room-students', activeExamAttendance?.id],
    queryFn: async () => {
        const res = await api.get('/professor/attendance/students', {
            params: {
                exam_id: (activeExamAttendance as any)?.exam_id,
                room_id: (activeExamAttendance as any)?.room_id,
                group_label: activeExamAttendance?.group_name,
                is_exam: 1,
                context: 'exam',
            }
        });
        return res.data?.data || [];
    },
    enabled: !!activeExamAttendance,
});

  // Reset signature modal state when switching between surveillances
  useEffect(() => {
    setIsSigned(false);
    setSignatureStamp(null);
    setHasDrawn(false);
    setSearchStudent('');
  }, [activeExamAttendance?.id]);

  // Initialize all exam students as present by default
  useEffect(() => {
    if (examStudents.length > 0) {
      const initial: Record<number, 'present' | 'absent'> = {};
      examStudents.forEach((st: any) => {
        initial[st.id] = st.status === 'present' ? 'present' : 'absent';
      });
      setStudentStatuses(initial);
    }
  }, [examStudents]);

  // Canvas Pad Drawing Handlers
  const startDrawing = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    setIsDrawing(true);
    setHasDrawn(true);
    const rect = canvas.getBoundingClientRect();
    const x = ('touches' in e) ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = ('touches' in e) ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineWidth = 2.5;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#1a3673';
  };

  const draw = (e: React.MouseEvent<HTMLCanvasElement> | React.TouchEvent<HTMLCanvasElement>) => {
    if (!isDrawing) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const rect = canvas.getBoundingClientRect();
    const x = ('touches' in e) ? e.touches[0].clientX - rect.left : e.clientX - rect.left;
    const y = ('touches' in e) ? e.touches[0].clientY - rect.top : e.clientY - rect.top;

    ctx.lineTo(x, y);
    ctx.stroke();
  };

  const stopDrawing = () => {
    setIsDrawing(false);
  };

  const clearCanvas = () => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    setHasDrawn(false);
  };

  const items: SurveillanceItem[] = Array.isArray(serverSurveillances) ? serverSurveillances : [];
  const handleConfirm = async (item: SurveillanceItem) => {
    const surveillanceId = (item as any).surveillance_id;
    if (!surveillanceId) { toast.error('Affectation de surveillance introuvable.'); return; }
    setConfirmingRef(item.reference);
    try {
      await api.post(`/professor/surveillances/${surveillanceId}/confirm`);
      setConfirmedMap(previous => ({ ...previous, [item.reference]: true }));
      await queryClient.invalidateQueries({ queryKey: ['professor-surveillances'] });
      toast.success('Accusé de réception enregistré.');
    } catch {
      toast.error('La confirmation n’a pas été enregistrée.');
    } finally {
      setConfirmingRef(null);
    }
  };

  const handleConfirmAll = async () => {
    setConfirmingRef('all');
    try {
      const res = await api.post('/professor/surveillances/all/confirm');
      items.forEach(it => {
        setConfirmedMap(prev => ({ ...prev, [it.reference]: true }));
      });
      await queryClient.invalidateQueries({ queryKey: ['professor-surveillances'] });
      await queryClient.invalidateQueries({ queryKey: ['convocation-list'] });
      await queryClient.invalidateQueries({ queryKey: ['convocation-stats'] });
      toast.success("Toutes vos séances ont été confirmées avec succès !", {
        description: res.data?.message || "Le bureau des examens et le chef de centre ont été notifiés."
      });
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Erreur lors de la confirmation globale.");
    } finally {
      setConfirmingRef(null);
    }
  };

  const handleDownloadPdf = async (url: string, defaultFilename: string) => {
    try {
      toast.loading("Génération de l'ordre de mission officiel...", { id: 'pdf-dl' });
      const res = await api.get(url, {
        responseType: 'blob',
        headers: { Accept: 'application/pdf' },
      });

      // Extraire le nom de fichier personnalisé officiel renvoyé par le backend
      const disposition = res.headers['content-disposition'] || res.headers['Content-Disposition'];
      let serverFilename = '';
      if (disposition && typeof disposition === 'string' && disposition.includes('filename=')) {
        const matches = /filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/.exec(disposition);
        if (matches != null && matches[1]) {
          serverFilename = matches[1].replace(/['"]/g, '').trim();
        }
      }

      const filename = serverFilename || defaultFilename;
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const objectUrl = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(objectUrl), 60000);
      toast.success(`Document (${filename}) téléchargé avec succès !`, { id: 'pdf-dl' });
    } catch {
      toast.error("Impossible de télécharger l'ordre de mission PDF.", { id: 'pdf-dl' });
    }
  };

  const handleDownloadSingleConvocation = (item: SurveillanceItem) => {
    const surveillanceId = (item as any).surveillance_id || item.id;
    const ref = item.reference || `SURV-${surveillanceId}`;
    handleDownloadPdf(
      `/professor/surveillances/${surveillanceId}/pdf`, 
      `Ordre_Mission_Surveillance_Pr_${teacherSlug}_${ref}.pdf`
    );
  };

  const handleSignExamPv = async () => {
    if (signatureMode === 'pad' && !hasDrawn) {
      toast.error("Veuillez apposer votre signature manuelle dans le cadre avant de valider.");
      return;
    }

    setIsSavingSignature(true);
    let signatureBase64 = null;
    if (signatureMode === 'pad' && canvasRef.current) {
      signatureBase64 = canvasRef.current.toDataURL('image/png');
    }

    try {
      const survId = (activeExamAttendance as any)?.surveillance_id;
      if (!survId) throw new Error('Affectation introuvable.');
      const res = await api.post(`/professor/surveillances/${survId}/sign-pv`, {
        signature_data: signatureBase64,
        signature_type: signatureMode,
        records: Object.entries(studentStatuses).map(([student_id, status]) => ({ student_id: Number(student_id), status })),
        present_count: examPresentCount,
        absent_count: examAbsentCount,
      });

      const stampData = {
        signer: res.data?.signer_name || authUser?.name || '',
        role: activeExamAttendance?.role || 'Surveillant Secondaire (Salle)',
        date: res.data?.signed_at || new Date().toLocaleString('fr-FR'),
        hash: res.data?.signature_hash || '',
      };

      setSignatureStamp(stampData);
      setIsSigned(true);
      void queryClient.invalidateQueries({ queryKey: ['professor-surveillances'] });
      toast.success('Visa de surveillance enregistré.', {
        description: 'Votre visa a été enregistré avec l’empreinte des présences de la salle.'
      });
    } catch {
      toast.error('Le visa de surveillance n’a pas été enregistré.');
    } finally {
      setIsSavingSignature(false);
    }
  };

  const filteredItems = items.filter(item => {
    const isConfirmed = confirmedMap[item.reference] ?? item.is_confirmed;
    if (filter === 'confirmed') return isConfirmed;
    if (filter === 'pending') return !isConfirmed;
    return true;
  });

  const totalCount = items.length;
  const confirmedCount = items.filter(i => confirmedMap[i.reference] ?? i.is_confirmed).length;
  const pendingCount = totalCount - confirmedCount;

  // Filter students in exam attendance modal
  const filteredExamStudents = examStudents.filter((st: any) => {
    const q = searchStudent.toLowerCase();
    return (
      (st.name || '').toLowerCase().includes(q) ||
      (st.cne || '').toLowerCase().includes(q) ||
      (st.apogee || '').toString().includes(q)
    );
  });

  const examPresentCount = Object.values(studentStatuses).filter(s => s === 'present').length;
  const examAbsentCount = Object.values(studentStatuses).filter(s => s === 'absent').length;

  return (
    <div className="space-y-8 font-sans animate-in fade-in duration-500 text-foreground pb-28">
        {isError && <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-red-900">Les surveillances ne peuvent pas être chargées. <button className="underline" onClick={() => refetch()}>Réessayer</button></div>}
      
      {/* ── Executive Header Banner ── */}
      <div className="p-8 md:p-10 text-white border border-white/10 flex flex-col md:flex-row md:items-center justify-between gap-6 relative overflow-hidden erp-page-banner">

        <div className="flex items-center gap-5 relative z-10">
          <div className="w-16 h-16 bg-gradient-to-br from-amber-400 to-amber-600 rounded-2xl flex items-center justify-center shadow-sm shadow-amber-500/20 text-[#1a3673] shrink-0 font-bold">
            <Eye className="w-8 h-8" />
          </div>
          <div className="space-y-1">
            <span className="bg-amber-400/20 text-amber-300 border border-amber-400/30 px-3 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-widest inline-flex items-center gap-1">
              <ShieldCheck className="w-3.5 h-3.5" /> Charte des Examens & Surveillance Officielle
            </span>
            <h1 className="erp-page-title">Mes Convocations de Surveillance</h1>
            <p className="text-xs md:text-sm text-blue-200 font-medium">
              Planning des surveillances d'épreuves, accusé de réception et signature électronique du PV d'examen.
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 relative z-10">
          {pendingCount > 0 && (
            <button
              onClick={handleConfirmAll}
              disabled={confirmingRef === 'all'}
              className="px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-lg shadow-emerald-500/20 transition-all cursor-pointer disabled:opacity-50"
            >
              {confirmingRef === 'all' ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <CheckCheck className="w-4 h-4" />
              )}
              Confirmer Toutes mes Présences ({pendingCount})
            </button>
          )}

          <Link
            to="/professor/availability"
            className="px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white border border-white/20 font-bold text-xs uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer"
          >
            <Clock className="w-4 h-4 text-emerald-300" />
            Mes Disponibilités
          </Link>

          <button
            type="button"
            onClick={async () => {
              setIsDownloadingIcs(true);
              try {
                await downloadCalendarIcs('/professor/surveillances/export-ics', 'Mes_Surveillances_ENCG.ics');
              } finally {
                setIsDownloadingIcs(false);
              }
            }}
            disabled={isDownloadingIcs}
            title="Exporter vos surveillances dans Google/Apple/Outlook Calendar (rappel 1h)"
            className="px-4 py-3 rounded-2xl bg-white/10 hover:bg-white/20 text-white border border-white/20 font-bold text-xs uppercase tracking-wider flex items-center gap-2 transition-all cursor-pointer disabled:opacity-50"
          >
            {isDownloadingIcs ? <Loader2 className="w-4 h-4 animate-spin text-amber-300" /> : <CalendarDays className="w-4 h-4 text-amber-300" />}
            Agenda (.ics)
          </button>

          <button
            onClick={() => handleDownloadPdf(
              '/professor/surveillances/all-pdf', 
              `Ordre_Mission_Surveillance_Global_Pr_${teacherSlug}_2026-2027.pdf`
            )}
            className="px-5 py-3 rounded-2xl bg-amber-400 hover:bg-amber-300 text-[#1a3673] font-bold text-xs uppercase tracking-wider flex items-center gap-2 shadow-lg transition-all cursor-pointer"
          >
            <Download className="w-4 h-4" /> Ordre de Surveillance Global (PDF A4)
          </button>
        </div>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
        <div className="bg-card rounded-2xl p-6 shadow-sm border border-border flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-primary/5 dark:bg-blue-950 text-primary dark:text-blue-400 flex items-center justify-center font-bold shrink-0">
            <CalendarDays className="w-7 h-7" />
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase text-slate-400 tracking-widest">Total Surveillances</div>
            <div className="text-2xl font-bold text-foreground dark:text-white">{totalCount} Séances</div>
            <div className="text-[11px] font-bold text-muted-foreground">{items[0]?.session_name || 'Session en cours'}</div>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-6 shadow-sm border border-border flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-emerald-50 dark:bg-emerald-950 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold shrink-0">
            <CheckCircle2 className="w-7 h-7" />
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase text-slate-400 tracking-widest">Surveillances Confirmées</div>
            <div className="text-2xl font-bold text-emerald-600 dark:text-emerald-400">{confirmedCount} Validées</div>
            <div className="text-[11px] font-bold text-muted-foreground">Accusé de réception transmis</div>
          </div>
        </div>

        <div className="bg-card rounded-2xl p-6 shadow-sm border border-border flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl bg-amber-50 dark:bg-amber-950 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold shrink-0">
            <Clock className="w-7 h-7" />
          </div>
          <div>
            <div className="text-[10px] font-bold uppercase text-slate-400 tracking-widest">En Attente de Confirmation</div>
            <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">{pendingCount} Séances</div>
            <div className="text-[11px] font-bold text-muted-foreground">Confirmation obligatoire avant l'épreuve</div>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 bg-card p-2 rounded-2xl border border-border w-fit">
        <button
          onClick={() => setFilter('all')}
          className={cn(
            "px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer",
            filter === 'all' ? "bg-[#1a3673] text-white shadow-sm" : "text-muted-foreground dark:text-foreground hover:bg-muted dark:hover:bg-slate-800"
          )}
        >
          Toutes ({totalCount})
        </button>
        <button
          onClick={() => setFilter('confirmed')}
          className={cn(
            "px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer",
            filter === 'confirmed' ? "bg-[#1a3673] text-white shadow-sm" : "text-muted-foreground dark:text-foreground hover:bg-muted dark:hover:bg-slate-800"
          )}
        >
          Confirmées ({confirmedCount})
        </button>
        <button
          onClick={() => setFilter('pending')}
          className={cn(
            "px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer",
            filter === 'pending' ? "bg-[#1a3673] text-white shadow-sm" : "text-muted-foreground dark:text-foreground hover:bg-muted dark:hover:bg-slate-800"
          )}
        >
          En Attente ({pendingCount})
        </button>
      </div>

      {/* Surveillance Cards List */}
      <div className="space-y-4">
        {isLoading ? (
          <div className="py-20 text-center text-slate-400 font-bold animate-pulse">Chargement de votre planning de surveillance...</div>
        ) : filteredItems.length === 0 ? (
          <div className="p-12 text-center bg-card rounded-2xl border border-border text-slate-400 font-bold">
            Aucune séance de surveillance trouvée pour ce filtre.
          </div>
        ) : (
          filteredItems.map(item => {
            const isConfirmed = confirmedMap[item.reference] ?? item.is_confirmed;

            return (
              <div
                key={item.id}
                className={cn(
                  "p-6 rounded-2xl border transition-all flex flex-col xl:flex-row xl:items-center justify-between gap-6",
                  isConfirmed 
                    ? "bg-card border-border shadow-sm"
                    : "bg-amber-50/50 dark:bg-amber-950/20 border-amber-200 dark:border-amber-800 shadow-sm"
                )}
              >
                <div className="flex items-start gap-5">
                  {/* Date Badge */}
                  <div className="w-16 h-16 rounded-2xl bg-[#1a3673] text-white flex flex-col items-center justify-center shrink-0 shadow-md">
                    <span className="text-[10px] font-bold text-amber-300 uppercase tracking-widest">{item.date_month}</span>
                    <span className="text-xl font-bold">{item.date_day}</span>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-primary dark:text-indigo-300 bg-primary/5 dark:bg-indigo-950 px-2.5 py-0.5 rounded-lg border border-primary/20 dark:border-primary">
                        {item.reference}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-muted dark:bg-card text-slate-700 dark:text-foreground">
                        {item.session_type}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-purple-50 dark:bg-purple-950 text-purple-700 dark:text-purple-300 border border-purple-200 dark:border-purple-800">
                        {item.role}
                      </span>
                    </div>

                    <h3 className="font-bold text-base text-foreground dark:text-white leading-snug">{item.module_name}</h3>
                    
                    <div className="flex flex-wrap items-center gap-4 text-xs text-muted-foreground font-bold pt-1">
                      <span className="flex items-center gap-1.5"><Clock className="w-4 h-4 text-primary" /> {item.time}</span>
                      <span className="flex items-center gap-1.5"><MapPin className="w-4 h-4 text-rose-500" /> {item.room}</span>
                      <span className="flex items-center gap-1.5"><Users className="w-4 h-4 text-emerald-600" /> {item.group_name}</span>
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-3 shrink-0 self-end xl:self-center">
                  {/* Saisie des Absences & PV d'Examen */}
                  <button
                    onClick={() => {
                      const examId = (item as any).exam_id;
                      navigate(`/professor/exams/${examId}/surveillance`);
                    }}
                    className="px-4 py-2.5 bg-[#1a3673] hover:bg-[#082663] text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-2 shadow-sm cursor-pointer"
                  >
                    <Building2 className="w-4 h-4 text-amber-300" /> Saisie Absences Examen (PV)
                  </button>

                  {/* Télécharger la Convocation Individuelle */}
                  <button
                    onClick={() => handleDownloadSingleConvocation(item)}
                    className="px-3.5 py-2.5 bg-muted dark:bg-card hover:bg-slate-200 text-foreground rounded-xl text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer"
                  >
                    <Download className="w-4 h-4 text-muted-foreground" /> Convocation PDF
                  </button>

                  {isConfirmed ? (
                    <span className="px-4 py-2.5 bg-emerald-50 dark:bg-emerald-950 text-emerald-700 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5">
                      <CheckCircle2 className="w-4 h-4" /> Présence Confirmée ✓
                    </span>
                  ) : (
                    <button
                      onClick={() => handleConfirm(item)}
                      disabled={confirmingRef === item.reference}
                      className="px-5 py-2.5 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-md transition-all flex items-center gap-2 cursor-pointer disabled:opacity-60"
                    >
                      {confirmingRef === item.reference ? (
                        <>
                          <Loader2 className="w-4 h-4 animate-spin" /> Confirmation...
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="w-4 h-4" /> Confirmer ma Présence
                        </>
                      )}
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* ── EXAM ABSENCE & ATTENDANCE TAKING MODAL WITH DIGITAL SIGNATURE ── */}
      <AnimatePresence>
        {activeExamAttendance && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-3 sm:p-4 overflow-y-auto">
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-[#1a3673] rounded-2xl w-full max-w-4xl overflow-hidden shadow-sm border border-white/10 flex flex-col text-white max-h-[92vh]"
            >
              {/* Modal Header */}
              <div className="p-6 pb-4 border-b border-white/10 flex items-start justify-between bg-white/5">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-400 text-[#1a3673] text-[10px] font-bold uppercase tracking-wider">
                      PV d'Examen & Émargement Numérique
                    </span>
                    <span className="text-xs font-bold text-blue-200 font-mono">{activeExamAttendance.reference}</span>
                  </div>
                  <h2 className="text-lg sm:text-xl font-bold text-white mt-1">
                    {activeExamAttendance.module_name}
                  </h2>
                  <div className="flex flex-wrap items-center gap-4 text-xs text-blue-200/80 mt-1">
                    <span>📍 {activeExamAttendance.room}</span>
                    <span>⏰ {activeExamAttendance.time}</span>
                    <span>👥 {activeExamAttendance.group_name}</span>
                    <span className="text-amber-300 font-bold">👤 {activeExamAttendance.role}</span>
                  </div>
                </div>

                <button
                  onClick={() => setActiveExamAttendance(null)}
                  className="text-white/60 hover:text-white bg-white/10 p-2 rounded-full transition-colors cursor-pointer shrink-0"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Modal Body */}
              <div className="p-6 flex-1 flex flex-col min-h-0 space-y-4 overflow-y-auto">
                {/* Metrics */}
                <div className="grid grid-cols-3 gap-3">
                  <div className="bg-emerald-500/15 border border-emerald-400/30 rounded-2xl p-3 text-center">
                    <div className="text-xl font-bold text-emerald-400">{examPresentCount}</div>
                    <div className="text-[10px] font-bold uppercase text-emerald-300">Présents (Ayant Émargé)</div>
                  </div>
                  <div className="bg-rose-500/15 border border-rose-400/30 rounded-2xl p-3 text-center">
                    <div className="text-xl font-bold text-rose-400">{examAbsentCount}</div>
                    <div className="text-[10px] font-bold uppercase text-rose-300">Absents (Note: ABS)</div>
                  </div>
                </div>

                {/* Search Bar */}
                <div className="relative">
                  <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    placeholder="Rechercher étudiant par Nom, CNE ou N° de Table..."
                    value={searchStudent}
                    onChange={(e) => setSearchStudent(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 pl-10 pr-4 py-2.5 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-amber-400 transition-colors rounded-[var(--control-radius)]"
                  />
                </div>

                {/* Student Attendance List */}
                <div className="border border-white/10 rounded-2xl p-2 bg-black/20 max-h-[220px] overflow-y-auto space-y-2">
                  {isLoadingExamStudents ? (
                    <div className="py-12 flex flex-col items-center justify-center gap-2 text-blue-200">
                      <Spinner className="w-6 h-6 text-amber-400" />
                      <span className="text-xs font-bold">Chargement des étudiants de la salle...</span>
                    </div>
                  ) : filteredExamStudents.length === 0 ? (
                    <div className="py-12 text-center text-white/50 text-xs">
                      Aucun étudiant trouvé.
                    </div>
                  ) : (
                    filteredExamStudents.map((st: any, idx: number) => {
                      const status = studentStatuses[st.id] || 'absent';
                      return (
                        <div
                          key={st.id}
                          className="p-3 rounded-xl bg-white/5 border border-white/10 hover:border-white/20 transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div className="flex items-center gap-3">
                            <div className="w-8 h-8 rounded-lg bg-amber-400 text-[#1a3673] font-bold text-xs flex items-center justify-center shrink-0">
                              #{idx + 1}
                            </div>
                            <div>
                              <div className="text-xs font-bold text-white">{st.name}</div>
                              <div className="text-[10px] text-blue-200/70 font-mono">
                                CNE: {st.cne} · Apogée: {st.apogee}
                              </div>
                            </div>
                          </div>

                          {/* Action Status Pills */}
                          <div className="flex items-center gap-1.5 bg-black/30 p-1 rounded-xl shrink-0">
                            <button
                              onClick={() => setStudentStatuses(prev => ({ ...prev, [st.id]: 'present' }))}
                              className={cn(
                                "px-3 py-1 rounded-lg text-[10px] font-bold uppercase transition-all cursor-pointer",
                                status === 'present' ? "bg-emerald-500 text-white shadow-xs" : "text-white/40 hover:text-white"
                              )}
                            >
                              ✓ Présent
                            </button>
                            <button
                              onClick={() => setStudentStatuses(prev => ({ ...prev, [st.id]: 'absent' }))}
                              className={cn(
                                "px-3 py-1 rounded-lg text-[10px] font-bold uppercase transition-all cursor-pointer",
                                status === 'absent' ? "bg-rose-500 text-white shadow-xs" : "text-white/40 hover:text-white"
                              )}
                            >
                              ✗ Absent
                            </button>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {/* ── DIGITAL SIGNATURE SECTION ── */}
                <div className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <PenTool className="w-4 h-4 text-amber-300" />
                      <span className="text-xs font-bold text-white uppercase tracking-wider">
                        Signature Électronique du Surveillant
                      </span>
                    </div>

                    {!isSigned && (
                      <div className="flex items-center gap-1.5 bg-black/30 p-1 rounded-xl">
                        <button
                          onClick={() => setSignatureMode('digital')}
                          className={cn(
                            "px-3 py-1 rounded-lg text-[10px] font-bold uppercase transition-all cursor-pointer",
                            signatureMode === 'digital' ? "bg-amber-400 text-[#1a3673]" : "text-white/60 hover:text-white"
                          )}
                        >
                          <Sparkles className="w-3 h-3 inline mr-1" /> Visa du surveillant
                        </button>
                        <button
                          onClick={() => setSignatureMode('pad')}
                          className={cn(
                            "px-3 py-1 rounded-lg text-[10px] font-bold uppercase transition-all cursor-pointer",
                            signatureMode === 'pad' ? "bg-amber-400 text-[#1a3673]" : "text-white/60 hover:text-white"
                          )}
                        >
                          <PenTool className="w-3 h-3 inline mr-1" /> Pad Interactif (Stylet / Souris)
                        </button>
                      </div>
                    )}
                  </div>

                  {isSigned && signatureStamp ? (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-400/30 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-2xl bg-emerald-500 text-white flex items-center justify-center shrink-0 shadow-lg shadow-emerald-500/20">
                          <Stamp className="w-6 h-6" />
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-bold text-emerald-300">{signatureStamp.signer}</span>
                            <span className="px-2 py-0.5 rounded-full bg-emerald-400/20 text-emerald-300 text-[9px] font-bold uppercase">
                              ✓ {signatureStamp.role}
                            </span>
                          </div>
                          <div className="text-[10px] text-blue-200/80 font-mono mt-0.5">
                            Horodatage : {signatureStamp.date} • Empreinte : {signatureStamp.hash}
                          </div>
                          <div className="text-[10px] text-emerald-400 font-bold mt-0.5">
                            Visa du PV enregistré dans la base de données.
                          </div>
                        </div>
                      </div>

                      <button
                        onClick={() => window.open('/api/exams/1/pv-pdf', '_blank')}
                        className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-white rounded-xl text-xs font-bold uppercase tracking-wider shadow-md transition-all flex items-center gap-2 cursor-pointer shrink-0"
                      >
                        <Printer className="w-4 h-4" /> Voir PV Signé (PDF)
                      </button>
                    </motion.div>
                  ) : (
                    <div>
                      {signatureMode === 'digital' ? (
                        <div className="p-3.5 rounded-xl bg-black/20 border border-white/5 flex items-center justify-between">
                          <div className="text-xs text-blue-200">
                            Visa enregistré au nom de : <strong className="text-white">{signatureStamp?.signer || authUser?.name}</strong> (Qualité : <span className="text-amber-300">{activeExamAttendance.role}</span>)
                          </div>
                          <span className="text-[10px] font-mono text-emerald-400 font-bold bg-emerald-500/10 px-2.5 py-1 rounded-lg border border-emerald-500/20">
                            Horodatage SHA-256 Prêt
                          </span>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="relative bg-card rounded-xl p-2">
                            <canvas
                              ref={canvasRef}
                              width={550}
                              height={110}
                              onMouseDown={startDrawing}
                              onMouseMove={draw}
                              onMouseUp={stopDrawing}
                              onMouseLeave={stopDrawing}
                              onTouchStart={startDrawing}
                              onTouchMove={draw}
                              onTouchEnd={stopDrawing}
                              className="w-full h-[110px] bg-card cursor-crosshair rounded-lg touch-none"
                            />
                            {!hasDrawn && (
                              <div className="absolute inset-0 flex items-center justify-center pointer-events-none text-slate-400 text-xs font-bold">
                                Signez ici à l'aide de votre souris, doigt ou stylet...
                              </div>
                            )}
                          </div>
                          <div className="flex justify-end">
                            <button
                              type="button"
                              onClick={clearCanvas}
                              className="text-[10px] text-white/60 hover:text-white flex items-center gap-1 cursor-pointer"
                            >
                              <RotateCcw className="w-3 h-3" /> Effacer et recommencer
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {/* Footer Validation */}
                <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <div className="text-xs text-blue-200">
                    Total étudiants en salle : <strong className="text-white">{examStudents.length}</strong> (Présents: <span className="text-emerald-400 font-bold">{examPresentCount}</span> · Absents: <span className="text-rose-400 font-bold">{examAbsentCount}</span>)
                  </div>

                  <div className="flex items-center gap-2">
                    {!isSigned ? (
                      <button
                        onClick={handleSignExamPv}
                        disabled={isSavingSignature}
                        className="px-6 py-3 bg-amber-400 hover:bg-amber-300 text-[#1a3673] rounded-xl text-xs font-bold uppercase tracking-wider shadow-lg transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                      >
                        {isSavingSignature ? <Spinner className="w-4 h-4" /> : <Stamp className="w-4 h-4" />}
                        Valider & Signer Électroniquement le PV
                      </button>
                    ) : (
                      <button
                        onClick={() => setActiveExamAttendance(null)}
                        className="px-6 py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-bold uppercase tracking-wider transition-all cursor-pointer"
                      >
                        Fermer la Session
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
