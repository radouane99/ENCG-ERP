import { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { useQuery } from '@tanstack/react-query';
import {
Calendar,
Download,
QrCode,
MapPin,
Clock,
CheckCircle2,
ShieldCheck,
AlertCircle,
FileWarning,
Loader2,
Ticket,
FileCheck2,
X,
Eye,
ExternalLink
} from 'lucide-react';
import { QRCodeSVG } from 'qrcode.react';
import { cn } from '@shared/lib/utils';
import { useAuthStore } from '@stores/authStore';
import api from '@shared/lib/api';
import { downloadCalendarIcs } from '@shared/lib/documentAccess';
import { toast } from 'sonner';

export default function StudentConvocationsPage() {
  const { i18n } = useTranslation(['student', 'common']);
  const isRtl = i18n.language === 'ar';
  const { user } = useAuthStore();

  const [activeSession, setActiveSession] = useState<'ORDINAIRE' | 'RATTRAPAGE'>('ORDINAIRE');
  const [showQrModal, setShowQrModal] = useState<boolean>(false);
  const [selectedExam, setSelectedExam] = useState<any | null>(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [downloadingExamId, setDownloadingExamId] = useState<number | null>(null);
  const [downloadingCertId, setDownloadingCertId] = useState<number | null>(null);
  const [isDownloadingIcs, setIsDownloadingIcs] = useState(false);
  const [absenceModalExam, setAbsenceModalExam] = useState<any | null>(null);
  const [absenceReason, setAbsenceReason] = useState('');
  const [absenceFile, setAbsenceFile] = useState<File | null>(null);
  const [isSubmittingAbsence, setIsSubmittingAbsence] = useState(false);
  const [isPreviewModalOpen, setIsPreviewModalOpen] = useState(false);
  const [isPreviewLoading, setIsPreviewLoading] = useState(false);
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null);

  useEffect(() => { setPreviewPdfUrl(null); setIsPreviewModalOpen(false) }, [activeSession])
  useEffect(() => () => { if (previewPdfUrl) URL.revokeObjectURL(previewPdfUrl) }, [previewPdfUrl])

  // Query real student exam seatings & convocations
  const { data: convData, isLoading } = useQuery({
    queryKey: ['studentConvocations', user?.institution_id, user?.id, activeSession],
    queryFn: async () => {
      const res = await api.get(`/v1/student-portal/convocations?session_type=${activeSession}`);
      return res.data;
    }
  });

  const convocations = convData?.convocations || [];

  const handlePreviewPdf = async () => {
    if (previewPdfUrl) {
      setIsPreviewModalOpen(true);
      return;
    }

    try {
      setIsPreviewLoading(true);
      toast.info(isRtl ? 'جاري تجهيز معاينة الاستدعاء الرسمي...' : "Chargement de l'Aperçu officiel (PDF A4)...");
      const studentId = 'me';
      const url = `/students/${studentId}/convocation-pdf?session_type=${activeSession}`;

      const res = await api.get(url, {
        responseType: 'blob',
        headers: { Accept: 'application/pdf' },
      });

      const blob = new Blob([res.data], { type: 'application/pdf' });
      const objectUrl = window.URL.createObjectURL(blob);
      setPreviewPdfUrl(objectUrl);
      setIsPreviewModalOpen(true);
    } catch (err: any) {
      console.error('Erreur aperçu convocation:', err);
      let errorMsg = isRtl ? 'فشل تحميل ملف الاستدعاء.' : 'Erreur lors du chargement de la convocation PDF.';
      if (err?.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text();
          const json = JSON.parse(text);
          if (json.message) errorMsg = json.message;
        } catch {}
      } else if (err?.response?.data?.message) {
        errorMsg = err.response.data.message;
      }
      toast.error(errorMsg);
    } finally {
      setIsPreviewLoading(false);
    }
  };

  const handleDownloadIcs = async () => {
    try {
      setIsDownloadingIcs(true);
      await downloadCalendarIcs('/v1/student-portal/convocations/export-ics', 'Mes_Examens_ENCG.ics');
    } finally {
      setIsDownloadingIcs(false);
    }
  };

  const handleDownloadAttendanceCertificate = async (exam: any) => {
    try {
      setDownloadingCertId(Number(exam.id));
      toast.info(isRtl ? 'جاري تحميل شهادة الحضور...' : 'Téléchargement de votre Attestation de Présence PDF...');
      const res = await api.get(`/v1/student-portal/convocations/${exam.id}/attendance-certificate`, {
        responseType: 'blob',
        headers: { Accept: 'application/pdf' },
      });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Attestation_Presence_Examens_${exam.code || exam.id}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);
      toast.success(isRtl ? 'تم تحميل شهادة الحضور بنجاح.' : 'Attestation de présence téléchargée !');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || (isRtl ? 'تعذر تحميل الشهادة.' : 'Attestation indisponible pour le moment.'));
    } finally {
      setDownloadingCertId(null);
    }
  };

  const handleDownloadSingleExamPdf = async (exam: any) => {
    try {
      setDownloadingExamId(Number(exam.id));
      toast.info(isRtl ? 'جاري تحميل استدعاء المادة...' : `Téléchargement de la convocation (${exam.code || exam.id})...`);
      const res = await api.get(`/v1/student-portal/convocations/${exam.id}/download`, {
        responseType: 'blob',
        headers: { Accept: 'application/pdf' },
      });
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `Convocation_${String(exam.code || exam.id).replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 60_000);
      toast.success(isRtl ? 'تم تحميل الاستدعاء بنجاح.' : 'Convocation téléchargée avec succès.');
    } catch {
      toast.error(isRtl ? 'فشل تحميل ملف الاستدعاء.' : 'Impossible de télécharger cette convocation PDF.');
    } finally {
      setDownloadingExamId(null);
    }
  };

  const handleSubmitAbsence = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!absenceModalExam || !absenceReason.trim()) return;
    setIsSubmittingAbsence(true);
    try {
      const formData = new FormData();
      formData.append('reason', absenceReason.trim());
      if (absenceFile) {
        formData.append('certificate', absenceFile);
      }
      const res = await api.post(`/v1/student-portal/convocations/${absenceModalExam.id}/declare-absence`, formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(
        res.data?.message || (isRtl ? 'تم تسجيل تصريح الغياب بنجاح.' : 'Absence déclarée pour vérification par la scolarité.')
      );
      setAbsenceModalExam(null);
      setAbsenceReason('');
      setAbsenceFile(null);
    } catch (err: any) {
      toast.error(
        err?.response?.data?.message || (isRtl ? 'تعذر إرسال تصريح الغياب.' : "Erreur lors de l'envoi du justificatif d'absence.")
      );
    } finally {
      setIsSubmittingAbsence(false);
    }
  };

  const handleDownloadPdf = async () => {
    try {
      setIsDownloadingPdf(true);
      toast.info(isRtl ? 'جاري استخراج استدعاء الامتحان الرسمي...' : 'Génération de la Convocation officielle aux Examens (PDF)...');

      const studentId = 'me';
      const url = `/students/${studentId}/convocation-pdf?session_type=${activeSession}`;

      const res = await api.get(url, {
        responseType: 'blob',
        headers: { Accept: 'application/pdf' },
      });

      const blob = new Blob([res.data], { type: 'application/pdf' });
      const downloadUrl = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = downloadUrl;
      link.setAttribute('download', `Convocation_Examens_${user?.name?.replace(/\s+/g, '_') || 'Etudiant'}_${activeSession}.pdf`);
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => window.URL.revokeObjectURL(downloadUrl), 60000);

      toast.success(isRtl ? 'تم تحميل استدعاء الامتحان بنجاح !' : 'Convocation officielle téléchargée avec succès !');
    } catch (err: any) {
      console.error('Erreur téléchargement convocation:', err);
      let errorMsg = isRtl ? 'فشل تحميل ملف الاستدعاء.' : 'Erreur lors du téléchargement de la convocation PDF.';
      if (err?.response?.data instanceof Blob) {
        try {
          const text = await err.response.data.text();
          const json = JSON.parse(text);
          if (json.message) errorMsg = json.message;
        } catch {}
      } else if (err?.response?.data?.message) {
        errorMsg = err.response.data.message;
      }
      toast.error(errorMsg);
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <div className={cn("max-w-7xl mx-auto space-y-6 sm:space-y-8 pb-20", isRtl && "rtl")}>
      {/* Top Banner Header */}
      <div className="text-white p-6 sm:p-8 relative overflow-hidden border border-blue-950/40 erp-page-banner">

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 bg-white/10 backdrop-blur-md rounded-full text-xs font-semibold border border-white/15">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{isRtl ? 'وثيقة رسمية مؤمنة — المدرسة الوطنية للتجارة والتسيير بفاس' : 'Document Officiel Sécurisé — ENCG Fès'}</span>
            </div>

            <h1 className="erp-page-title">
              {isRtl ? 'استدعاءات الامتحانات الرسمية' : 'Mes Convocations aux Examens'}
            </h1>

            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed">
              {isRtl 
                ? 'تحميل الاستدعاءات الرسمية للاختبارات النهائية والدورات الاستدراكية المزودة برمز QR الرقمي لمرور القاعات والتحقق من رقم المقعد.'
                : 'Consultez votre planning d\'épreuves, vos places réservées en amphi/salle et téléchargez votre convocation certifiée conforme avec Pass QR d\'accès.'}
            </p>

            <div className="flex flex-wrap items-center gap-2 sm:gap-3 pt-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/10 text-white text-xs font-semibold">
                <Calendar className="w-3.5 h-3.5 text-amber-300 shrink-0" />
                <span>{activeSession === 'ORDINAIRE' ? 'Session ordinaire' : 'Session de Rattrapage'}</span>
              </span>
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-white/10 text-white text-xs font-semibold">
                <FileCheck2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>{convocations.length} {isRtl ? 'اختبارات مبرمجة' : 'épreuve(s) assignée(s)'}</span>
              </span>
            </div>
          </div>

          {/* Action Buttons: Preview & Download */}
          <div className="flex flex-wrap sm:flex-nowrap items-center gap-2.5 shrink-0">
            <button
              onClick={handlePreviewPdf}
              disabled={isPreviewLoading || isDownloadingPdf}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 active:scale-95 text-white border border-white/20 h-12 px-5 rounded-2xl font-bold text-xs sm:text-sm backdrop-blur-md transition-all cursor-pointer disabled:opacity-50"
            >
              <Eye className={cn("w-4 h-4 text-blue-200", isPreviewLoading && "animate-pulse")} />
              <span>{isPreviewLoading ? (isRtl ? 'جاري التحميل...' : 'Chargement...') : (isRtl ? 'معاينة مباشرة' : 'Aperçu Direct')}</span>
            </button>

            <button
              onClick={handleDownloadPdf}
              disabled={isDownloadingPdf || isPreviewLoading}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2.5 bg-emerald-600 hover:bg-emerald-500 active:scale-95 text-white h-12 px-6 rounded-2xl font-bold text-xs sm:text-sm shadow-sm shadow-emerald-900/30 transition-all cursor-pointer disabled:opacity-75 disabled:cursor-not-allowed shrink-0"
            >
              {isDownloadingPdf ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>{isRtl ? 'جاري إنشاء الـ PDF...' : 'Génération...'}</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>{isRtl ? 'تحميل الاستدعاء (PDF)' : 'Télécharger la Convocation (PDF)'}</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => void handleDownloadIcs()}
              disabled={isDownloadingIcs}
              title={isRtl ? 'تصدير الامتحانات إلى التقويم مع تذكير قبل ساعة' : 'Exporter vos examens vers Google/Apple/Outlook Calendar (rappel 1h)'}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 bg-white/10 hover:bg-white/20 active:scale-95 text-white border border-white/20 h-12 px-4 rounded-2xl font-bold text-xs sm:text-sm backdrop-blur-md transition-all cursor-pointer disabled:opacity-50 shrink-0"
            >
              {isDownloadingIcs ? <Loader2 className="w-4 h-4 animate-spin text-amber-300" /> : <Calendar className="w-4 h-4 text-amber-300" />}
              <span>{isRtl ? 'تصدير للتقويم (.ics)' : 'Agenda (.ics)'}</span>
            </button>
          </div>
        </div>
      </div>

      {/* Session Selector Tabs */}
      <div className="flex items-center gap-3 border-b border-border pb-3">
        <button
          onClick={() => {
            setActiveSession('ORDINAIRE');
            setPreviewPdfUrl(null);
          }}
          className={cn(
            "flex items-center gap-2.5 px-6 py-3 rounded-2xl font-bold text-sm transition-all cursor-pointer",
            activeSession === 'ORDINAIRE'
              ? "bg-[#002e5b] text-white shadow-lg shadow-[#002e5b]/25"
              : "bg-muted text-muted-foreground hover:bg-slate-200"
          )}
        >
          <Calendar className="w-4 h-4" />
          <span>{isRtl ? 'الدورة العادية (Session Normale)' : 'Session Ordinaire (Normale)'}</span>
        </button>

        <button
          onClick={() => {
            setActiveSession('RATTRAPAGE');
            setPreviewPdfUrl(null);
          }}
          className={cn(
            "flex items-center gap-2.5 px-6 py-3 rounded-2xl font-bold text-sm transition-all cursor-pointer",
            activeSession === 'RATTRAPAGE'
              ? "bg-[#002e5b] text-white shadow-lg shadow-[#002e5b]/25"
              : "bg-muted text-muted-foreground hover:bg-slate-200"
          )}
        >
          <Calendar className="w-4 h-4" />
          <span>{isRtl ? 'الدورة الاستدراكية (Rattrapage)' : 'Session de Rattrapage'}</span>
        </button>
      </div>

      {/* Exam Schedule Cards List */}
      {isLoading ? (
        <div className="flex flex-col justify-center items-center py-20 space-y-3">
          <Loader2 className="w-10 h-10 animate-spin text-[#002e5b]" />
          <p className="text-xs font-semibold text-muted-foreground">
            {isRtl ? 'جاري تحميل جدول الاختبارات الرسمية...' : 'Chargement des convocations officielles...'}
          </p>
        </div>
      ) : convocations.length === 0 ? (
        <div className="bg-card p-12 text-center rounded-2xl border border-border shadow-sm space-y-3">
          <Calendar className="w-12 h-12 text-slate-300 mx-auto" />
          <h3 className="text-base font-bold text-slate-700">
            {isRtl ? 'لا توجد امتحانات مبرمجة في هذه الدورة' : 'Aucune convocation disponible pour cette session.'}
          </h3>
          <p className="text-xs text-slate-400">
            {isRtl ? 'سيتم نشر جدول الامتحانات فور اعتماده من قبل الإدارة.' : 'Le planning d\'examen sera affiché dès publication officielle par la scolarité.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {convocations.map((exam: any) => (
            <div 
              key={exam.id}
              className="bg-card p-6 rounded-2xl border border-slate-200/90 shadow-sm hover:shadow-md hover:border-primary/20 transition-all flex flex-col md:flex-row md:items-center justify-between gap-6 group border-l-4 border-l-[#002e5b]"
            >
              <div className="space-y-2.5">
                <div className="flex items-center gap-3">
                  <span className="px-3 py-1 bg-primary/5 text-[#002e5b] font-bold text-xs rounded-lg border border-primary/20 font-mono">
                    {exam.code}
                  </span>
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                    <span>{exam.status || 'Programmée'}</span>
                  </span>
                  {exam.absence_justification_status && (
                    <span
                      className={cn(
                        'inline-flex items-center gap-1 text-[11px] font-bold px-2.5 py-0.5 rounded-full border',
                        exam.absence_justification_status === 'approved'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-300'
                          : exam.absence_justification_status === 'rejected'
                            ? 'bg-rose-50 text-rose-800 border-rose-300'
                            : 'bg-amber-50 text-amber-800 border-amber-300'
                      )}
                    >
                      {exam.absence_justification_status === 'approved'
                        ? (isRtl ? 'غياب مبرر → استدراك' : 'Absence validée → Rattrapage')
                        : exam.absence_justification_status === 'rejected'
                          ? (isRtl ? 'تبرير مرفوض' : 'Justificatif refusé')
                          : (isRtl ? 'قيد الدراسة (48س)' : 'Justificatif en attente')}
                    </span>
                  )}
                </div>

                <h3 className="text-lg font-bold text-foreground group-hover:text-[#002e5b] transition-colors">
                  {exam.module}
                </h3>

                <div className="flex flex-wrap items-center gap-5 text-sm text-muted-foreground pt-1">
                  <div className="flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-primary" />
                    <span className="font-bold text-foreground">{exam.date}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-600" />
                    <span className="font-semibold text-slate-700">{exam.time} ({exam.duration})</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-rose-600" />
                    <span className="font-bold text-[#002e5b] bg-muted px-2.5 py-0.5 rounded-md border border-border">
                      {exam.room}
                    </span>
                  </div>
                </div>
              </div>

              {/* Seat & Digital QR Ticket Actions */}
              <div className="flex flex-wrap items-center gap-3 bg-muted/50 p-4 rounded-2xl border border-border md:self-center">
                <div className="text-center px-4 border-r border-border">
                  <div className="text-[10px] font-bold text-muted-foreground uppercase tracking-wider">{isRtl ? 'المقعد' : 'Place'}</div>
                  <div className="text-xl font-bold text-[#002e5b]">{exam.seat}</div>
                </div>

                {exam.can_download_attendance_certificate && (
                  <button
                    type="button"
                    onClick={() => void handleDownloadAttendanceCertificate(exam)}
                    disabled={downloadingCertId === Number(exam.id)}
                    title={isRtl ? 'تحميل شهادة الحضور في الامتحان PDF' : 'Télécharger mon Attestation Officielle de Présence (PDF)'}
                    className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3.5 py-2.5 rounded-xl font-bold text-xs shadow-xs transition-all cursor-pointer disabled:opacity-50"
                  >
                    {downloadingCertId === Number(exam.id) ? <Loader2 className="w-4 h-4 animate-spin" /> : <FileCheck2 className="w-4 h-4" />}
                    <span>{isRtl ? 'شهادة الحضور' : 'Attestation Présence'}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => void handleDownloadSingleExamPdf(exam)}
                  disabled={downloadingExamId === Number(exam.id)}
                  title={isRtl ? 'تحميل استدعاء هذه المادة PDF' : 'Télécharger la convocation PDF pour cette épreuve'}
                  className="flex items-center gap-1.5 bg-card hover:bg-muted border border-border text-foreground px-3.5 py-2.5 rounded-xl font-bold text-xs shadow-xs transition-all cursor-pointer disabled:opacity-50"
                >
                  {downloadingExamId === Number(exam.id) ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4 text-emerald-600" />}
                  <span>PDF</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setAbsenceModalExam(exam);
                    setAbsenceReason('');
                    setAbsenceFile(null);
                  }}
                  title={isRtl ? 'تصريح وتبرير غياب عن الامتحان' : 'Déclarer ou justifier une absence pour cette épreuve'}
                  className="flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 px-3.5 py-2.5 rounded-xl font-bold text-xs shadow-xs transition-all cursor-pointer"
                >
                  <FileWarning className="w-4 h-4 text-amber-600" />
                  <span>{isRtl ? 'تبرير الغياب' : 'Justifier absence'}</span>
                </button>

                <button
                  onClick={() => {
                    setSelectedExam(exam);
                    setShowQrModal(true);
                  }}
                  className="flex items-center gap-2 bg-[#002e5b] hover:bg-[#0f2863] active:scale-95 text-white px-4 py-2.5 rounded-xl font-bold text-xs shadow-sm transition-all cursor-pointer"
                >
                  <QrCode className="w-4 h-4" />
                  <span>{isRtl ? 'عرض Pass QR' : 'Pass QR Entrée'}</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Rules Banner */}
      <div className="bg-amber-50 border border-amber-200/90 p-5 rounded-2xl flex items-start gap-4 text-amber-900 shadow-sm">
        <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
        <div className="text-xs space-y-1.5">
          <p className="font-bold text-amber-950 uppercase tracking-wide">
            {isRtl ? 'تنبيه مهم للطلبة أثناء الاختبارات :' : 'Consignes Officielles & Discipline des Épreuves :'}
          </p>
          <ul className="list-disc list-inside space-y-1 text-amber-900 font-medium">
            <li>{isRtl ? 'حضور الطالب 15 دقيقة قبل بداية الامتحان إجباري.' : 'Présence obligatoire devant la salle 15 minutes avant le début de l\'épreuve.'}</li>
            <li>{isRtl ? 'إظهار بطاقة الطالب أو الاستدعاء عند باب القاعة.' : 'Présentation obligatoire de la carte d\'étudiant ou de la CIN avec la convocation imprimée.'}</li>
            <li>{isRtl ? 'يمنع منعا كليا إدخال الهواتف والساعات الذكية.' : 'Téléphones portables et montres connectées strictement interdits sous peine de Conseil de Discipline immédiat.'}</li>
            <li>{isRtl ? 'التوقيع في لائحة الحضور إلزامي قبل الخروج من القاعة.' : 'Signature obligatoire de la feuille d\'émargement avant de quitter la salle d\'examen.'}</li>
          </ul>
        </div>
      </div>

      {/* QR Code Digital Entrance Pass Modal */}
      {showQrModal && selectedExam && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-card rounded-2xl p-8 max-w-sm w-full text-center space-y-6 shadow-sm animate-in zoom-in-95 border border-border relative">
            <button
              onClick={() => setShowQrModal(false)}
              className="absolute top-4 right-4 text-slate-400 hover:text-muted-foreground p-1.5 rounded-full hover:bg-muted transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="w-14 h-14 bg-primary/5 text-[#002e5b] rounded-2xl flex items-center justify-center mx-auto border border-primary/20 shadow-sm">
              <Ticket className="w-7 h-7" />
            </div>

            <div>
              <span className="text-[10px] font-bold uppercase tracking-wider text-primary bg-primary/5 px-2.5 py-0.5 rounded-full border border-primary/20">
                ENCG Fès — Pass Numérique
              </span>
              <h3 className="font-bold text-foreground text-base mt-2">{selectedExam.module}</h3>
              <p className="text-xs font-bold text-muted-foreground mt-1">
                {selectedExam.room} &bull; <span className="text-emerald-700 font-bold">{selectedExam.seat}</span>
              </p>
              <p className="text-[11px] text-muted-foreground">{selectedExam.date} à {selectedExam.time}</p>
            </div>

            <div className="p-4 bg-muted/50 border border-border rounded-2xl inline-block mx-auto shadow-inner">
              <QRCodeSVG
                value={selectedExam.qrToken || `CONV-${selectedExam.id}`}
                size={176}
                level="M"
                includeMargin
                className="mx-auto rounded-lg bg-white p-2"
              />
              <p className="text-[10px] font-mono font-bold text-muted-foreground mt-2">{selectedExam.qrToken || `CONV-${selectedExam.id}`}</p>
            </div>

            <p className="text-xs text-muted-foreground leading-relaxed">
              {isRtl ? 'امسح هذا الرمز عند باب القاعة لتسجيل الحضور وتأكيد مكان الجلوس.' : 'Scannez ce Pass QR à la porte de la salle pour contrôle d\'identité et émargement biométrique.'}
            </p>

            <button
              onClick={() => setShowQrModal(false)}
              className="w-full bg-muted hover:bg-slate-200 text-foreground font-bold py-3 rounded-xl text-xs transition-colors cursor-pointer"
            >
              {isRtl ? 'إغلاق' : 'Fermer'}
            </button>
          </div>
        </div>
      )}

      {/* Absence Declaration / Justification Modal */}
      {absenceModalExam && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div role="dialog" aria-modal="true" aria-labelledby="absence-modal-title" className="bg-card rounded-2xl p-6 sm:p-7 max-w-md w-full space-y-5 shadow-lg border border-border relative">
            <button
              type="button"
              onClick={() => setAbsenceModalExam(null)}
              className="absolute top-4 right-4 text-slate-400 hover:text-muted-foreground p-1.5 rounded-full hover:bg-muted transition-colors cursor-pointer"
              aria-label={isRtl ? 'إغلاق' : 'Fermer'}
            >
              <X className="w-5 h-5" />
            </button>

            <div className="space-y-1 pr-6">
              <h3 id="absence-modal-title" className="text-base font-bold text-foreground flex items-center gap-2">
                <FileWarning className="w-5 h-5 text-amber-600 shrink-0" />
                <span>{isRtl ? 'تصريح وتبرير غياب عن الامتحان' : "Déclarer / Justifier une absence d'examen"}</span>
              </h3>
              <p className="text-xs text-muted-foreground">
                {absenceModalExam.module} · {absenceModalExam.date} à {absenceModalExam.time}
              </p>
              <p className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-3 py-1.5 mt-2">
                {isRtl
                  ? 'الأجل القانوني: يجب إيداع الشهادة الطبية داخل 48 ساعة بعد انتهاء الامتحان للتأهل التلقائي للاستدراك بعد موافقة الإدارة.'
                  : 'Délai légal : déposez votre certificat médical dans les 48h suivant l’épreuve. Après validation par la Scolarité, le droit au rattrapage est accordé automatiquement.'}
              </p>
            </div>

            <form onSubmit={(e) => void handleSubmitAbsence(e)} className="space-y-4">
              <div>
                <label htmlFor="absence-reason" className="block text-xs font-bold text-foreground mb-1.5">
                  {isRtl ? 'سبب الغياب' : "Motif de l'absence"} <span className="text-rose-500">*</span>
                </label>
                <textarea
                  id="absence-reason"
                  required
                  rows={3}
                  value={absenceReason}
                  onChange={(e) => setAbsenceReason(e.target.value)}
                  placeholder={isRtl ? 'اذكر سبب الغياب بدقة...' : "Expliquez brièvement le motif de votre absence..."}
                  className="w-full px-3.5 py-2.5 bg-background border border-input rounded-xl text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
                />
              </div>

              <div>
                <label htmlFor="absence-certificate" className="block text-xs font-bold text-foreground mb-1.5">
                  {isRtl ? 'شهادة طبية أو مبرر (PDF/JPG/PNG، حد أقصى 2MB)' : 'Certificat médical ou justificatif (PDF/JPG/PNG, max 2 Mo)'}
                </label>
                <input
                  id="absence-certificate"
                  type="file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  onChange={(e) => setAbsenceFile(e.target.files?.[0] || null)}
                  className="w-full text-xs text-muted-foreground file:mr-3 file:py-2 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-bold file:bg-muted file:text-foreground hover:file:bg-slate-200 cursor-pointer"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setAbsenceModalExam(null)}
                  className="px-4 py-2.5 rounded-xl bg-muted hover:bg-slate-200 text-foreground font-bold text-xs cursor-pointer"
                >
                  {isRtl ? 'إلغاء' : 'Annuler'}
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingAbsence || !absenceReason.trim()}
                  className="px-5 py-2.5 rounded-xl bg-[#002e5b] hover:bg-[#0f2863] text-white font-bold text-xs flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {isSubmittingAbsence && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{isRtl ? 'إرسال التصريح' : 'Envoyer la déclaration'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── Modal Aperçu Convocation PDF ── */}
      {isPreviewModalOpen && previewPdfUrl && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-2 sm:p-4 lg:p-6 animate-in fade-in duration-200">
          <div className="bg-card border border-border rounded-2xl sm:rounded-3xl w-full max-w-5xl max-h-[96vh] flex flex-col shadow-sm overflow-hidden">
            {/* Modal Header */}
            <div className="flex items-center justify-between px-4 sm:px-6 py-3.5 border-b border-border bg-slate-50/80 dark:bg-slate-900/80">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold shrink-0">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-xs sm:text-base font-bold text-foreground dark:text-white flex items-center gap-2 truncate">
                    <span>{isRtl ? 'معاينة استدعاء الامتحان الرسمي' : 'Aperçu Convocation Officielle aux Examens'}</span>
                    <span className="hidden sm:inline-block px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                      {activeSession === 'ORDINAIRE' ? 'Session Normale' : 'Session Rattrapage'}
                    </span>
                  </h3>
                  <p className="text-[10px] sm:text-[11px] text-muted-foreground font-medium truncate">
                    {user?.name || 'Étudiant'} • {convocations.length} {isRtl ? 'اختبارات مبرمجة' : 'épreuves assignées'}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => window.open(previewPdfUrl, '_blank', 'noopener,noreferrer')}
                  className="flex items-center gap-1.5 h-9 px-3 rounded-xl bg-muted hover:bg-slate-200 dark:bg-card dark:hover:bg-slate-700 text-slate-700 dark:text-foreground text-xs font-bold transition-all cursor-pointer"
                  title="Ouvrir en plein écran dans un nouvel onglet"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isRtl ? 'نافذة جديدة' : 'Nouvel Onglet'}</span>
                </button>

                <button
                  onClick={handleDownloadPdf}
                  disabled={isDownloadingPdf}
                  className="flex items-center gap-1.5 h-9 px-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold shadow-sm transition-all cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5 text-white" />
                  <span>{isRtl ? 'تحميل' : 'Télécharger'}</span>
                </button>

                <button
                  onClick={() => setIsPreviewModalOpen(false)}
                  className="w-9 h-9 rounded-xl bg-muted hover:bg-slate-200 dark:bg-card dark:hover:bg-slate-700 text-muted-foreground hover:text-foreground dark:hover:text-white flex items-center justify-center transition-all cursor-pointer"
                  aria-label="Fermer l'aperçu"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="flex-1 p-2 sm:p-4 bg-slate-100/50 dark:bg-slate-950/50 overflow-hidden flex flex-col items-center justify-center">
              <iframe
                src={`${previewPdfUrl}#toolbar=0&navpanes=0`}
                className="w-full h-[65vh] sm:h-[75vh] rounded-xl sm:rounded-2xl border border-border bg-card shadow-inner"
                title="Aperçu Convocation PDF"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
