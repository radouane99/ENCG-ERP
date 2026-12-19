import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award, Camera, CheckCircle2, ChevronDown, ClipboardList, Copy, DollarSign, Download,
  ExternalLink, FileText, Image as ImageIcon, Lock, Mail, Maximize2, Plus, Printer, QrCode, Share2, ShieldCheck,
  Sparkles, Ticket, Trash2, Upload, UserPlus, Users, X, XCircle,
} from 'lucide-react';
import api from '@shared/lib/api';
import { toast } from 'sonner';
import { ClubActivity, ClubLogistics, ExternalGuest, Phase2Checklist, Phase3Bilan } from './ClubTypes';
import { openPdfBlobSafe } from './openPdfBlobSafe';
import { QrCameraScannerModal } from './QrCameraScannerModal';

interface Props {
  activity: ClubActivity;
  mode?: 'agent' | 'club';
  onClose: () => void;
  onRefresh: () => Promise<void>;
}

type ModalTab = 'bilan' | 'logistics' | 'poster' | 'qr' | 'cloture' | 'finance';

export const ClubActivityDetailModal: React.FC<Props> = ({ activity, mode = 'agent', onClose, onRefresh }) => {
  const isAgent = mode === 'agent';
  const apiPrefix = isAgent ? '/clubs/communication/activities' : '/student/clubs/my-club/activities';
  const [tab, setTab] = useState<ModalTab>('bilan');
  const [saving, setSaving] = useState(false);

  // Phase 1 extended fields (Google Form & Cahier des Charges)
  const [theme, setTheme] = useState(activity.theme || '');
  const [description, setDescription] = useState(activity.description || '');
  const [sponsors, setSponsors] = useState(activity.sponsors || '');
  const [objectives, setObjectives] = useState(activity.objectives || '');
  const [supervisorName, setSupervisorName] = useState(activity.supervisor_name || '');
  const [targetAudience, setTargetAudience] = useState(activity.target_audience || '');
  const [durationLabel, setDurationLabel] = useState(activity.duration_label || '');
  const [expectedImpact, setExpectedImpact] = useState(activity.expected_impact || '');
  const [maxCapacity, setMaxCapacity] = useState<string>(activity.max_capacity ? String(activity.max_capacity) : '');
  const [registrationDeadline, setRegistrationDeadline] = useState(activity.registration_deadline || '');
  const [programSchedule, setProgramSchedule] = useState<{ time: string; title: string; speaker?: string }[]>(
    activity.program_schedule || []
  );
  const [newSeq, setNewSeq] = useState({ time: '09:00', title: '', speaker: '' });

  // Phase 2 live operational checklist & incidents
  const [phase2Checklist, setPhase2Checklist] = useState<Phase2Checklist>({
    accueil: Boolean(activity.phase2_checklist?.accueil),
    ouverture: Boolean(activity.phase2_checklist?.ouverture),
    interventions: Boolean(activity.phase2_checklist?.interventions),
    ateliers: Boolean(activity.phase2_checklist?.ateliers),
    qa: Boolean(activity.phase2_checklist?.qa),
    cloture: Boolean(activity.phase2_checklist?.cloture),
  });
  const [phase2Incidents, setPhase2Incidents] = useState(activity.phase2_incidents || '');

  // Phase 3 post-event closure & archiving
  const [phase3Bilan, setPhase3Bilan] = useState<Phase3Bilan>({
    actual_date: activity.phase3_bilan?.actual_date || activity.event_date || '',
    actual_participants: activity.phase3_bilan?.actual_participants || activity.participants_count || activity.checked_in_count || 0,
    results_obtained: activity.phase3_bilan?.results_obtained || '',
    difficulties: activity.phase3_bilan?.difficulties || '',
    recommendations: activity.phase3_bilan?.recommendations || '',
    evaluation_score: activity.phase3_bilan?.evaluation_score || 0,
    archived_at: activity.phase3_bilan?.archived_at || null,
  });
  const [isArchived, setIsArchived] = useState(Boolean(activity.is_archived));

  // Bilan state
  const [status, setStatus] = useState(activity.status);
  const [participantsCount, setParticipantsCount] = useState(activity.participants_count);
  const [externalGuestsCount, setExternalGuestsCount] = useState(activity.external_guests_count);
  const [adminNote, setAdminNote] = useState(activity.admin_note || '');
  const [speakers, setSpeakers] = useState(activity.speakers || []);
  const [newSpeaker, setNewSpeaker] = useState({ name: '', role: '', organization: '', email: '', talk_title: '', bio: '' });

  // Double QR ticket scanner (§4.2.B) & AI Communication Assistant (§7.5)
  const [ticketScanCode, setTicketScanCode] = useState('');
  const [scanningTicket, setScanningTicket] = useState(false);
  const [showCameraScanner, setShowCameraScanner] = useState(false);
  const [sendingSurvey, setSendingSurvey] = useState(false);
  const [aiMode, setAiMode] = useState<'press_release' | 'report_summary' | 'feedback_synthesis' | 'social_post'>('press_release');
  const [aiLoading, setAiLoading] = useState(false);
  const [aiOutput, setAiOutput] = useState('');

  // Manual attendee & CSV import state
  const [manualAtt, setManualAtt] = useState({
    full_name: '',
    cne_or_cin: '',
    filiere_or_org: '',
    email: '',
    attendee_type: 'student' as 'student' | 'guest',
  });
  const [addingManual, setAddingManual] = useState(false);
  const [importingCsv, setImportingCsv] = useState(false);
  const [sendingEmailScope, setSendingEmailScope] = useState<string | null>(null);

  // Logistics & Security state
  const [logistics, setLogistics] = useState<ClubLogistics>(activity.logistics);
  const [externalGuests, setExternalGuests] = useState<ExternalGuest[]>(activity.external_guests || []);
  const [newGuest, setNewGuest] = useState<ExternalGuest>({ full_name: '', cin: '', organization: '', vehicle_plate: '' });

  // Poster review state
  const [posterFeedback, setPosterFeedback] = useState(activity.poster_feedback || '');
  const [uploadingPoster, setUploadingPoster] = useState(false);

  // Expenses & Photos state
  const [newExp, setNewExp] = useState({ category: 'Logistique', label: '', amount_dh: '', receipt_ref: '' });
  const [expReceiptFile, setExpReceiptFile] = useState<File | null>(null);
  const [photoCaption, setPhotoCaption] = useState('');
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [downloadingBatch, setDownloadingBatch] = useState<string | null>(null);
  const [kioskMode, setKioskMode] = useState(false);
  const [duplicating, setDuplicating] = useState(false);
  const [showDocsMenu, setShowDocsMenu] = useState(false);
  const [agentEditingFiche, setAgentEditingFiche] = useState(false);

  // Auto-refresh live attendance counters every 5s in Phase 2 (QR & Direct) or Fullscreen Kiosk Mode
  useEffect(() => {
    if (!kioskMode && tab !== 'qr') return;
    const t = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void onRefresh();
      }
    }, 5000);
    return () => window.clearInterval(t);
  }, [kioskMode, tab, onRefresh]);

  const handleDuplicateActivity = async () => {
    setDuplicating(true);
    try {
      const res = await api.post(`${apiPrefix}/${activity.id}/duplicate`);
      toast.success(res.data?.message || 'Activité dupliquée pour une nouvelle édition !');
      await onRefresh();
      onClose();
    } catch {
      toast.error('Impossible de dupliquer cette activité.');
    } finally {
      setDuplicating(false);
    }
  };

  const handleDownloadWordReport = async () => {
    try {
      const res = await api.get(`${apiPrefix}/${activity.id}/post-report-word`, { responseType: 'blob' });
      const blob = new Blob([res.data], { type: 'application/msword' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `Rapport_Post_Evenement_${activity.id}.doc`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Rapport Post-Événement Word (.doc) téléchargé !');
    } catch {
      toast.error('Impossible de télécharger le rapport Word.');
    }
  };

  const handleScanTicketCode = async (code: string) => {
    try {
      const res = await api.post(`${apiPrefix}/${activity.id}/scan-ticket`, { ticket_code: code });
      const dup = Boolean(res.data?.duplicate);
      const msg = res.data?.message || (dup ? 'Doublon détecté : billet déjà scanné.' : 'Billet QR validé !');
      if (dup) toast.warning(msg);
      else toast.success(msg);
      await onRefresh();
      return { ok: true, duplicate: dup, message: msg };
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message || 'Billet introuvable ou invalide.';
      toast.error(msg);
      return { ok: false, message: msg };
    }
  };

  const handleScanTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ticketScanCode.trim()) return;
    setScanningTicket(true);
    try {
      await handleScanTicketCode(ticketScanCode.trim());
      setTicketScanCode('');
    } finally {
      setScanningTicket(false);
    }
  };

  const handleSendSatisfactionSurvey = async () => {
    setSendingSurvey(true);
    try {
      const res = await api.post(`${apiPrefix}/${activity.id}/send-survey-email`);
      toast.success(res.data?.message || 'Questionnaire de satisfaction envoyé !');
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || 'Impossible d’envoyer le questionnaire.');
    } finally {
      setSendingSurvey(false);
    }
  };

  const handleAiGenerate = async (selectedMode?: typeof aiMode) => {
    const m = selectedMode || aiMode;
    setAiMode(m);
    setAiLoading(true);
    try {
      const res = await api.post(`${apiPrefix}/${activity.id}/ai-generate`, { mode: m });
      setAiOutput(res.data?.data?.content || '');
      toast.success('Contenu généré par l’Assistant IA !');
    } catch {
      toast.error('Impossible de générer le contenu IA.');
    } finally {
      setAiLoading(false);
    }
  };

  const handleDownloadQrPng = async () => {
    try {
      const hdUrl = `https://api.qrserver.com/v1/create-qr-code/?size=600x600&format=png&data=${encodeURIComponent(checkinUrl)}`;
      const res = await fetch(hdUrl);
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = `QR_${activity.title.replace(/[^a-zA-Z0-9_-]+/g, '_')}.png`;
      a.click();
      URL.revokeObjectURL(objUrl);
      toast.success('QR Code HD (PNG) téléchargé !');
    } catch {
      window.open(`https://api.qrserver.com/v1/create-qr-code/?size=600x600&format=png&data=${encodeURIComponent(checkinUrl)}`, '_blank');
    }
  };

  // Media docs (PDF / PPT / Video links — Cahier des Charges §4.4 & §5.3)
  const [docKind, setDocKind] = useState<'document' | 'video_link'>('document');
  const [docTitle, setDocTitle] = useState('');
  const [docVideoUrl, setDocVideoUrl] = useState('');
  const [docFile, setDocFile] = useState<File | null>(null);
  const [uploadingDoc, setUploadingDoc] = useState(false);

  const handleAddMediaDoc = async () => {
    if (!docTitle.trim()) {
      toast.error('Veuillez indiquer le titre du support.');
      return;
    }
    setUploadingDoc(true);
    try {
      const fd = new FormData();
      fd.append('title', docTitle.trim());
      fd.append('kind', docKind);
      if (docKind === 'video_link') {
        fd.append('video_url', docVideoUrl.trim());
      } else if (docFile) {
        fd.append('file', docFile);
      }
      await api.post(`${apiPrefix}/${activity.id}/media-docs`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Support ajouté au dossier !');
      setDocTitle('');
      setDocVideoUrl('');
      setDocFile(null);
      await onRefresh();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erreur lors de l’ajout du support.');
    } finally {
      setUploadingDoc(false);
    }
  };

  const handleDeleteMediaDoc = async (docId: string) => {
    try {
      await api.delete(`${apiPrefix}/${activity.id}/media-docs/${docId}`);
      toast.success('Support supprimé.');
      await onRefresh();
    } catch {
      toast.error('Impossible de supprimer ce support.');
    }
  };

  const openAuthPdf = async (endpoint: string, fallbackName: string, batchKey?: string) => {
    if (batchKey) setDownloadingBatch(batchKey);
    try {
      await openPdfBlobSafe(endpoint, fallbackName);
    } finally {
      if (batchKey) setDownloadingBatch(null);
    }
  };

  const handleSaveBilan = async () => {
    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        theme,
        description,
        sponsors,
        has_sponsors: Boolean(sponsors.trim()),
        objectives,
        supervisor_name: supervisorName,
        target_audience: targetAudience,
        duration_label: durationLabel,
        expected_impact: expectedImpact,
        max_capacity: maxCapacity ? Number(maxCapacity) : null,
        registration_deadline: registrationDeadline || null,
        program_schedule: programSchedule,
        participants_count: participantsCount,
        external_guests_count: externalGuestsCount,
        speakers,
      };
      if (isAgent) {
        payload.status = status;
        payload.admin_note = adminNote;
      }
      const res = await api.patch(`${apiPrefix}/${activity.id}`, payload);
      toast.success(res.data?.message || 'Fiche Phase 1 (Avant) et intervenants mis à jour.');
      await onRefresh();
    } catch {
      toast.error('Erreur lors de la sauvegarde.');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePhase2 = async () => {
    setSaving(true);
    try {
      await api.patch(`${apiPrefix}/${activity.id}`, {
        phase2_checklist: phase2Checklist,
        phase2_incidents: phase2Incidents,
      });
      toast.success('Suivi opérationnel Phase 2 (Pendant) enregistré.');
      await onRefresh();
    } catch {
      toast.error('Erreur lors de la sauvegarde du suivi opérationnel.');
    } finally {
      setSaving(false);
    }
  };

  const handleSavePhase3 = async (archiveNow = false) => {
    setSaving(true);
    try {
      const nextArchived = archiveNow ? true : isArchived;
      const payload: Record<string, unknown> = {
        phase3_bilan: phase3Bilan,
        participants_count: phase3Bilan.actual_participants || participantsCount,
        is_archived: nextArchived,
      };
      if (archiveNow && isAgent) {
        payload.status = 'completed';
      }
      await api.patch(`${apiPrefix}/${activity.id}`, payload);
      if (archiveNow) setIsArchived(true);
      toast.success(archiveNow ? 'Événement clôturé et archivé officiellement !' : 'Fiche de clôture Phase 3 enregistrée.');
      await onRefresh();
    } catch {
      toast.error('Erreur lors de la sauvegarde de la clôture.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveLogistics = async () => {
    setSaving(true);
    try {
      await api.patch(`${apiPrefix}/${activity.id}`, {
        logistics,
        external_guests: externalGuests,
      });
      toast.success('Fiche logistique & liste sécurité enregistrées.');
      await onRefresh();
    } catch {
      toast.error('Erreur lors de la sauvegarde logistique.');
    } finally {
      setSaving(false);
    }
  };

  const handlePosterUpload = async (file: File) => {
    setUploadingPoster(true);
    try {
      const fd = new FormData();
      fd.append('poster', file);
      await api.post(`${apiPrefix}/${activity.id}/poster`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Affiche transmise pour validation.');
      await onRefresh();
    } catch {
      toast.error('Échec upload affiche (JPG/PNG/WEBP max 6 Mo).');
    } finally {
      setUploadingPoster(false);
    }
  };

  const handlePosterReview = async (decision: 'approved' | 'changes_requested') => {
    setSaving(true);
    try {
      await api.patch(`${apiPrefix}/${activity.id}/poster-review`, {
        poster_status: decision,
        poster_feedback: posterFeedback,
      });
      toast.success(decision === 'approved' ? 'Affiche validée !' : 'Demande de correction envoyée.');
      await onRefresh();
    } catch {
      toast.error('Erreur lors de la validation de l’affiche.');
    } finally {
      setSaving(false);
    }
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExp.label || !newExp.amount_dh) return;
    if (!isAgent && !expReceiptFile) {
      toast.error('Veuillez joindre la facture ou le reçu justificatif (PDF ou Photo).');
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('category', newExp.category);
      fd.append('label', newExp.label);
      fd.append('amount_dh', String(Number(newExp.amount_dh)));
      if (newExp.receipt_ref.trim()) fd.append('receipt_ref', newExp.receipt_ref.trim());
      if (expReceiptFile) fd.append('receipt_file', expReceiptFile);
      const res = await api.post(`${apiPrefix}/${activity.id}/expenses`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setNewExp({ category: 'Logistique', label: '', amount_dh: '', receipt_ref: '' });
      setExpReceiptFile(null);
      toast.success(expReceiptFile ? 'Dépense et facture justificative enregistrées !' : 'Dépense ajoutée.');
      if (res.data?.budget_warning) {
        toast.warning(String(res.data.budget_warning));
      }
      await onRefresh();
    } catch (err: unknown) {
      const apiMsg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(apiMsg || 'Erreur ajout dépense (vérifiez la facture PDF/JPG/PNG max 6 Mo).');
    } finally {
      setSaving(false);
    }
  };

  const handleReviewReceipt = async (expenseId: string, decision: 'verified' | 'rejected') => {
    let feedback = '';
    if (decision === 'rejected') {
      const reason = window.prompt('Motif du rejet de la facture (ex: illisible, montant différent, sans cachet) :');
      if (reason === null) return;
      feedback = reason.trim();
    }
    try {
      const res = await api.patch(`${apiPrefix}/${activity.id}/expenses/${expenseId}/receipt-review`, {
        receipt_status: decision,
        receipt_feedback: feedback,
      });
      toast.success(res.data?.message || (decision === 'verified' ? 'Facture validée !' : 'Facture rejetée.'));
      await onRefresh();
    } catch {
      toast.error('Impossible de mettre à jour le statut de la facture.');
    }
  };

  const handleDownloadActivityReceiptsZip = async () => {
    try {
      const res = await api.get(`/clubs/communication/receipts-zip?activity_id=${encodeURIComponent(activity.id)}`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/zip' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `Factures_${activity.id}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Archive ZIP des factures téléchargée !');
    } catch {
      toast.error('Aucune facture disponible pour cet export ZIP.');
    }
  };

  const handleDeleteExpense = async (expenseId: string) => {
    try {
      await api.delete(`${apiPrefix}/${activity.id}/expenses/${expenseId}`);
      toast.success('Dépense supprimée.');
      await onRefresh();
    } catch {
      toast.error('Suppression impossible.');
    }
  };

  const handleUploadPhoto = async (file: File) => {
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append('photo', file);
      if (photoCaption.trim()) fd.append('caption', photoCaption.trim());
      await api.post(`${apiPrefix}/${activity.id}/photos`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      setPhotoCaption('');
      toast.success('Photo ajoutée à la galerie.');
      await onRefresh();
    } catch {
      toast.error('Échec upload photo (max 5 Mo).');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDeletePhoto = async (photoId: string) => {
    try {
      await api.delete(`${apiPrefix}/${activity.id}/photos/${photoId}`);
      toast.success('Photo supprimée.');
      await onRefresh();
    } catch {
      toast.error('Impossible de supprimer la photo.');
    }
  };

  const handleAddManualAttendee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualAtt.full_name.trim()) return;
    setAddingManual(true);
    try {
      await api.post(`${apiPrefix}/${activity.id}/attendees`, manualAtt);
      setManualAtt({ full_name: '', cne_or_cin: '', filiere_or_org: '', email: '', attendee_type: 'student' });
      toast.success('Participant ajouté à la liste officielle !');
      await onRefresh();
    } catch {
      toast.error('Erreur lors de l’ajout du participant.');
    } finally {
      setAddingManual(false);
    }
  };

  const handleImportCsv = async (file: File) => {
    setImportingCsv(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const res = await api.post(`${apiPrefix}/${activity.id}/attendees/import-csv`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(res.data?.message || 'Import CSV terminé !');
      await onRefresh();
    } catch {
      toast.error('Échec import CSV (vérifiez le format du fichier).');
    } finally {
      setImportingCsv(false);
    }
  };

  const handleSendEmails = async (scope: 'speakers' | 'participants' | 'all') => {
    setSendingEmailScope(scope);
    try {
      const res = await api.post(`${apiPrefix}/${activity.id}/send-certificates-email`, { scope });
      toast.success(res.data?.message || 'Envoi par email terminé.');
    } catch {
      toast.error('Erreur lors de l’envoi des certificats par email.');
    } finally {
      setSendingEmailScope(null);
    }
  };

  const isApprovedOrCompleted = activity.status === 'approved' || activity.status === 'completed';

  const handleQuickDecision = async (nextStatus: 'approved' | 'changes_requested' | 'rejected') => {
    setSaving(true);
    try {
      await api.patch(`${apiPrefix}/${activity.id}`, {
        status: nextStatus,
        admin_note: adminNote,
      });
      setStatus(nextStatus);
      toast.success(
        nextStatus === 'approved'
          ? 'Activité approuvée ✓ — Les Phases 2 (Pendant) et 3 (Après) sont maintenant débloquées !'
          : nextStatus === 'changes_requested'
            ? 'Demande de complément envoyée au Président du club.'
            : 'Activité refusée.'
      );
      await onRefresh();
    } catch {
      toast.error('Impossible de mettre à jour la décision.');
    } finally {
      setSaving(false);
    }
  };

  const tryOpenTab = (target: ModalTab) => {
    const requiresApproval = ['qr', 'cloture', 'finance'].includes(target);
    if (requiresApproval && !isApprovedOrCompleted) {
      toast.error(
        activity.status === 'rejected'
          ? 'Cette activité a été refusée : les phases Pendant et Après sont verrouillées.'
          : 'L’activité doit d’abord être approuvée par l’Agent Communication avant de passer à la phase Pendant / Après.'
      );
      return;
    }
    setTab(target);
  };

  const checkinUrl = activity.checkin_url || `${window.location.origin}/evenement/presence/${activity.checkin_token}`;
  const qrImageSrc = `https://api.qrserver.com/v1/create-qr-code/?size=220x220&data=${encodeURIComponent(checkinUrl)}`;

  const modalContent = (
    <div
      className="fixed inset-0 z-[9999] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-4xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-5 py-4 bg-[#0c2340] text-white border-b-2 border-amber-400 flex items-center justify-between gap-3 shrink-0">
          <div>
            <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
              {activity.club_name} · {activity.event_date} ({activity.start_time}–{activity.end_time}) · {activity.location}
            </div>
            <h3 className="text-lg font-bold leading-snug mt-0.5">{activity.title}</h3>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {isApprovedOrCompleted ? (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowDocsMenu((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0c2340] text-xs font-extrabold shadow-sm transition cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>Documents &amp; Exports</span>
                  <ChevronDown className="w-3.5 h-3.5" />
                </button>
                {showDocsMenu && (
                  <div
                    className="absolute right-0 mt-2 w-64 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-2xl py-1.5 z-50 text-slate-800 dark:text-slate-100"
                    onMouseLeave={() => setShowDocsMenu(false)}
                  >
                    <button
                      type="button"
                      onClick={() => { setShowDocsMenu(false); void openAuthPdf(`${apiPrefix}/${activity.id}/authorization-pdf`, 'Autorisation'); }}
                      className="w-full px-3.5 py-2 text-left text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <FileText className="w-4 h-4 text-amber-500 shrink-0" /> Autorisation Officielle (PDF)
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowDocsMenu(false); void openAuthPdf(`${apiPrefix}/${activity.id}/technical-sheet-pdf`, 'Fiche Technique & Logistique'); }}
                      className="w-full px-3.5 py-2 text-left text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <ClipboardList className="w-4 h-4 text-indigo-500 shrink-0" /> Fiche Logistique &amp; Programme (PDF)
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowDocsMenu(false); void openAuthPdf(`${apiPrefix}/${activity.id}/qr-poster-pdf`, 'Affiche QR Porte Amphi'); }}
                      className="w-full px-3.5 py-2 text-left text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <QrCode className="w-4 h-4 text-emerald-600 shrink-0" /> Affiche QR Porte Amphi (A4 PDF)
                    </button>
                    <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                    <button
                      type="button"
                      onClick={() => { setShowDocsMenu(false); void openAuthPdf(`${apiPrefix}/${activity.id}/post-report-pdf`, 'Rapport Post-Evenement'); }}
                      className="w-full px-3.5 py-2 text-left text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <Award className="w-4 h-4 text-sky-500 shrink-0" /> Rapport Post-Événement (PDF)
                    </button>
                    <button
                      type="button"
                      onClick={() => { setShowDocsMenu(false); void handleDownloadWordReport(); }}
                      className="w-full px-3.5 py-2 text-left text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                    >
                      <Download className="w-4 h-4 text-blue-600 shrink-0" /> Rapport Post-Événement (Word .doc)
                    </button>
                    {(speakers.length + activity.attendees.length) > 0 && (
                      <button
                        type="button"
                        disabled={downloadingBatch !== null}
                        onClick={() => { setShowDocsMenu(false); void openAuthPdf(`${apiPrefix}/${activity.id}/certificates-batch-pdf?scope=all`, 'Lot Certificats PDF', 'all'); }}
                        className="w-full px-3.5 py-2 text-left text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 disabled:opacity-50"
                      >
                        <Printer className="w-4 h-4 text-emerald-500 shrink-0" /> Lot Certificats PDF ({speakers.length + activity.attendees.length})
                      </button>
                    )}
                    <div className="my-1 border-t border-slate-100 dark:border-slate-800" />
                    <button
                      type="button"
                      disabled={duplicating}
                      onClick={() => { setShowDocsMenu(false); void handleDuplicateActivity(); }}
                      className="w-full px-3.5 py-2 text-left text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5 disabled:opacity-50"
                    >
                      <Copy className="w-4 h-4 text-slate-500 shrink-0" /> Dupliquer pour nouvelle édition
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <span className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-extrabold ${
                activity.status === 'rejected'
                  ? 'bg-rose-500/20 text-rose-200 border border-rose-400/40'
                  : 'bg-amber-400/20 text-amber-200 border border-amber-400/40'
              }`}>
                <Lock className="w-3.5 h-3.5" />
                {activity.status === 'rejected'
                  ? 'Activité Refusée'
                  : activity.status === 'changes_requested'
                    ? 'Complément Demandé'
                    : 'En attente de validation'}
              </span>
            )}
            <button type="button" onClick={onClose} className="p-1.5 rounded-lg hover:bg-white/15">
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 3-Phase Lifecycle Progress Strip */}
        <div className="grid grid-cols-3 gap-1.5 px-4 py-2 bg-slate-100/80 dark:bg-slate-950 border-b border-slate-200 dark:border-slate-800 text-[11px] font-bold">
          <button
            type="button"
            onClick={() => tryOpenTab('bilan')}
            className={`px-2.5 py-1.5 rounded-xl text-left transition flex items-center gap-2 ${
              ['bilan', 'logistics', 'poster'].includes(tab)
                ? 'bg-[#0c2340] text-amber-300 shadow-xs'
                : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
            }`}
          >
            <span className="w-5 h-5 rounded-full bg-amber-400 text-[#0c2340] flex items-center justify-center text-[10px] font-black shrink-0">1</span>
            <span className="truncate">AVANT : Planification</span>
          </button>
          <button
            type="button"
            onClick={() => tryOpenTab('qr')}
            className={`px-2.5 py-1.5 rounded-xl text-left transition flex items-center justify-between gap-1.5 ${
              !isApprovedOrCompleted
                ? 'bg-slate-200/70 dark:bg-slate-900/60 text-slate-400 cursor-not-allowed'
                : tab === 'qr'
                  ? 'bg-[#0c2340] text-amber-300 shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
            }`}
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${isApprovedOrCompleted ? 'bg-sky-500 text-white' : 'bg-slate-300 dark:bg-slate-700 text-slate-500'}`}>2</span>
              <span className="truncate">PENDANT : QR &amp; Direct</span>
            </span>
            {!isApprovedOrCompleted && <Lock className="w-3.5 h-3.5 shrink-0" />}
          </button>
          <button
            type="button"
            onClick={() => tryOpenTab('cloture')}
            className={`px-2.5 py-1.5 rounded-xl text-left transition flex items-center justify-between gap-1.5 ${
              !isApprovedOrCompleted
                ? 'bg-slate-200/70 dark:bg-slate-900/60 text-slate-400 cursor-not-allowed'
                : ['cloture', 'finance'].includes(tab)
                  ? 'bg-[#0c2340] text-amber-300 shadow-xs'
                  : 'bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50'
            }`}
          >
            <span className="inline-flex items-center gap-2 min-w-0">
              <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-black shrink-0 ${isApprovedOrCompleted ? 'bg-emerald-500 text-white' : 'bg-slate-300 dark:bg-slate-700 text-slate-500'}`}>3</span>
              <span className="truncate">APRÈS : Bilan &amp; Archive</span>
            </span>
            {!isApprovedOrCompleted && <Lock className="w-3.5 h-3.5 shrink-0" />}
          </button>
        </div>

        {/* Phase-Filtered Sub-tabs (clean & guided: only shows active phase's tabs) */}
        <div className="flex items-center justify-between overflow-x-auto border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 px-4 pt-2 gap-2">
          <div className="flex items-center gap-1">
            {([
              { id: 'bilan' as ModalTab, phase: 1, label: 'Fiche & Intervenants', icon: Users, locked: false },
              { id: 'logistics' as ModalTab, phase: 1, label: 'Logistique & Com', icon: ClipboardList, locked: false },
              { id: 'poster' as ModalTab, phase: 1, label: 'Affiche & Charte', icon: ImageIcon, locked: false },
              { id: 'qr' as ModalTab, phase: 2, label: `QR, Pré-inscriptions & Direct (${activity.checked_in_count})`, icon: QrCode, locked: !isApprovedOrCompleted },
              { id: 'cloture' as ModalTab, phase: 3, label: isArchived ? 'Clôture, Rapport & IA (Archivé ✓)' : 'Clôture, Rapport & IA', icon: Award, locked: !isApprovedOrCompleted },
              { id: 'finance' as ModalTab, phase: 3, label: `Dépenses & Photos (${activity.photos_count})`, icon: DollarSign, locked: !isApprovedOrCompleted },
            ]).filter((t) => {
              const activePhase = ['bilan', 'logistics', 'poster'].includes(tab) ? 1 : tab === 'qr' ? 2 : 3;
              return t.phase === activePhase;
            }).map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => tryOpenTab(t.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-bold rounded-t-xl border-b-2 whitespace-nowrap transition ${
                    t.locked
                      ? 'border-transparent text-slate-400 opacity-60 cursor-not-allowed'
                      : tab === t.id
                        ? 'border-[#0c2340] dark:border-amber-400 bg-white dark:bg-slate-900 text-[#0c2340] dark:text-amber-300'
                        : 'border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200'
                  }`}
                >
                  {t.locked ? <Lock className="w-3 h-3" /> : <Icon className="w-3.5 h-3.5" />} {t.label}
                </button>
              );
            })}
          </div>
          {tab === 'qr' && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 mb-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold shrink-0">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" /> Sync live 5s
            </span>
          )}
        </div>

        {/* Content */}
        <div className="p-5 overflow-y-auto flex-1 space-y-5">
          {/* Validation Gate Banner when not yet approved */}
          {!isApprovedOrCompleted && (
            <div className={`rounded-2xl border-2 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              activity.status === 'rejected'
                ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800'
                : activity.status === 'changes_requested'
                  ? 'bg-orange-50 dark:bg-orange-950/30 border-orange-400 dark:border-orange-700'
                  : 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700'
            }`}>
              <div className="space-y-1">
                <div className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 text-slate-900 dark:text-white">
                  <Lock className={`w-4 h-4 shrink-0 ${activity.status === 'changes_requested' ? 'text-orange-600' : 'text-amber-600'}`} />
                  {activity.status === 'rejected'
                    ? 'Demande d’activité refusée — Phases 2 & 3 verrouillées'
                    : activity.status === 'changes_requested'
                      ? 'Complément demandé par l’Agent Communication — Action requise'
                      : 'Étape 1 (Avant) : En attente de validation de l’Agent Communication'}
                </div>
                {activity.admin_note && (
                  <div className="rounded-xl bg-white/90 dark:bg-slate-900/80 border border-orange-300 dark:border-orange-700 px-3 py-2 text-xs text-slate-900 dark:text-white">
                    <span className="font-extrabold text-orange-700 dark:text-orange-300">Message de l’Agent Communication : </span>
                    « {activity.admin_note} »
                  </div>
                )}
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {activity.status === 'rejected'
                    ? 'Cet événement n’a pas été autorisé. Aucun QR de pointage ni document officiel ne peut être généré.'
                    : activity.status === 'changes_requested'
                      ? 'Complétez les éléments manquants ci-dessous (indiqués en ambre) puis cliquez sur « Enregistrer les compléments ».'
                      : 'Les étapes Pendant (QR Code, Autorisation PDF, Déroulement) et Après (Clôture, Certificats, Rapport PDF) se débloqueront automatiquement dès l’approbation.'}
                </p>
              </div>
              {isAgent && (
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleQuickDecision('approved')}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-4 h-4" /> Approuver &amp; Débloquer
                  </button>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleQuickDecision('changes_requested')}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-amber-200 hover:bg-amber-300 text-amber-950 text-xs font-bold disabled:opacity-50"
                  >
                    Complément
                  </button>
                  {activity.status !== 'rejected' && (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleQuickDecision('rejected')}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-50"
                    >
                      <XCircle className="w-4 h-4" /> Refuser
                    </button>
                  )}
                </div>
              )}
            </div>
          )}
          {/* TAB 1: BILAN & INTERVENANTS */}
          {tab === 'bilan' && (
            <div className="space-y-4">
              {isAgent && !agentEditingFiche ? (
                <>
                  {/* READ-ONLY DOSSIER VIEW FOR AGENT COMMUNICATION */}
                  <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 dark:border-slate-700 pb-2.5">
                      <div>
                        <div className="text-xs font-extrabold uppercase tracking-wider text-[#0c2340] dark:text-amber-300">
                          Dossier soumis par le Club — Consultation Agent Communication
                        </div>
                        <div className="text-[11px] text-slate-500 mt-0.5">
                          Soumis par <strong>{activity.submitted_by || 'Bureau du Club'}</strong> · Club : <strong>{activity.club_name}</strong>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => setAgentEditingFiche(true)}
                        className="px-3 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 text-[11px] font-bold text-slate-700 dark:text-slate-200 transition"
                      >
                        ✏️ Corriger la fiche
                      </button>
                    </div>

                    {/* Key Metadata Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5">
                        <div className="text-[10px] font-bold uppercase text-slate-400">Type d’activité</div>
                        <div className="font-extrabold text-slate-900 dark:text-white mt-0.5">{activity.type || '—'}</div>
                      </div>
                      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5">
                        <div className="text-[10px] font-bold uppercase text-slate-400">Date &amp; Durée</div>
                        <div className="font-extrabold text-slate-900 dark:text-white mt-0.5">
                          {activity.event_date} {durationLabel ? `· ${durationLabel}` : `(${activity.start_time}–${activity.end_time})`}
                        </div>
                      </div>
                      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5">
                        <div className="text-[10px] font-bold uppercase text-slate-400">Lieu / Salle</div>
                        <div className="font-extrabold text-slate-900 dark:text-white mt-0.5">{activity.location || '—'}</div>
                      </div>
                      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5">
                        <div className="text-[10px] font-bold uppercase text-slate-400">Budget &amp; Prévision</div>
                        <div className="font-extrabold text-slate-900 dark:text-white mt-0.5">
                          {(activity.estimated_budget_dh || 0).toLocaleString('fr-FR')} DH · {activity.expected_participants || 0} pers.
                        </div>
                      </div>
                      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5">
                        <div className="text-[10px] font-bold uppercase text-slate-400">Encadrant</div>
                        <div className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">{supervisorName || 'Non renseigné'}</div>
                      </div>
                      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5">
                        <div className="text-[10px] font-bold uppercase text-slate-400">Public Cible</div>
                        <div className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">{targetAudience || 'Non renseigné'}</div>
                      </div>
                      <div className="sm:col-span-2 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-2.5">
                        <div className="text-[10px] font-bold uppercase text-slate-400">Sponsors / Partenaires</div>
                        <div className="font-bold text-slate-800 dark:text-slate-200 mt-0.5">
                          {activity.has_sponsors || activity.sponsors
                            ? `Oui — ${activity.sponsors || 'Précisés au dossier'}`
                            : 'Non (Aucun sponsor déclaré)'}
                        </div>
                      </div>
                    </div>

                    {/* Textual Details */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3">
                        <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Thème de l’activité</div>
                        <div className="text-slate-800 dark:text-slate-200 font-semibold">{theme || 'Non renseigné par le club'}</div>
                      </div>
                      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3">
                        <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Objectifs de l’activité</div>
                        <div className="text-slate-800 dark:text-slate-200">{objectives || 'Non renseigné par le club'}</div>
                      </div>
                      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3">
                        <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Description de l’activité</div>
                        <div className="text-slate-800 dark:text-slate-200 whitespace-pre-line">{activity.description || 'Non renseignée par le club'}</div>
                      </div>
                      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3">
                        <div className="text-[10px] font-bold uppercase text-slate-400 mb-1">Résultats &amp; Impact attendus</div>
                        <div className="text-slate-800 dark:text-slate-200">{expectedImpact || 'Non renseigné par le club'}</div>
                      </div>
                    </div>

                    {/* Attached Poster & Program Documents (read-only quick access for Agent) */}
                    {(activity.poster_url || (activity.media_docs && activity.media_docs.length > 0)) && (
                      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3 space-y-2">
                        <div className="text-[10px] font-bold uppercase text-slate-400">
                          Pièces jointes déposées par le club (Affiche &amp; Programme)
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {activity.poster_url && (
                            <button
                              type="button"
                              onClick={() => setTab('poster')}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200 text-xs font-bold hover:bg-amber-100"
                            >
                              <ImageIcon className="w-3.5 h-3.5" /> Voir &amp; Valider l’Affiche
                            </button>
                          )}
                          {(activity.media_docs || []).map((doc) => (
                            <a
                              key={doc.id}
                              href={doc.url}
                              target="_blank"
                              rel="noreferrer"
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/30 border border-sky-200 dark:border-sky-800 text-sky-800 dark:text-sky-200 text-xs font-bold hover:bg-sky-100"
                            >
                              <FileText className="w-3.5 h-3.5" /> {doc.title} <ExternalLink className="w-3 h-3" />
                            </a>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Program Schedule (read-only) */}
                    {programSchedule.length > 0 && (
                      <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3 space-y-1.5">
                        <div className="text-[10px] font-bold uppercase text-slate-400">Programme Prévisionnel ({programSchedule.length} séquences)</div>
                        {programSchedule.map((seq, i) => (
                          <div key={i} className="text-xs flex items-center gap-2">
                            <span className="font-mono font-bold text-[#0c2340] dark:text-amber-300">{seq.time}</span>
                            <span className="font-semibold text-slate-800 dark:text-slate-200">{seq.title}</span>
                            {seq.speaker && <span className="text-slate-500">· {seq.speaker}</span>}
                          </div>
                        ))}
                      </div>
                    )}

                    {/* Speakers (read-only + Certificat PDF) */}
                    <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="text-[10px] font-bold uppercase text-slate-400">
                          Intervenants déclarés par le club ({speakers.length})
                        </div>
                        {isApprovedOrCompleted && speakers.length > 0 && (
                          <div className="flex flex-wrap gap-1.5">
                            <button
                              type="button"
                              disabled={sendingEmailScope !== null}
                              onClick={() => void handleSendEmails('speakers')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold disabled:opacity-50"
                            >
                              <Mail className="w-3 h-3" /> Email PDF
                            </button>
                            <button
                              type="button"
                              disabled={downloadingBatch !== null}
                              onClick={() => void openAuthPdf(`${apiPrefix}/${activity.id}/certificates-batch-pdf?scope=speakers`, 'Lot Certificats Intervenants', 'speakers')}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0c2340] text-amber-300 text-[11px] font-bold disabled:opacity-50"
                            >
                              <Printer className="w-3 h-3" /> Lot PDF ({speakers.length})
                            </button>
                          </div>
                        )}
                      </div>
                      {speakers.length === 0 ? (
                        <div className="text-xs text-slate-400 italic">Aucun intervenant déclaré dans la demande.</div>
                      ) : (
                        <div className="space-y-1.5">
                          {speakers.map((sp, i) => (
                            <div key={i} className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 rounded-xl text-xs">
                              <div>
                                <span className="font-bold text-slate-900 dark:text-white">{sp.name}</span>
                                {sp.role && <span className="text-slate-500"> · {sp.role}</span>}
                                {sp.organization && <span className="text-slate-500"> ({sp.organization})</span>}
                                {sp.country && <span className="text-slate-500"> · {sp.country}</span>}
                                {sp.talk_title && <div className="text-[11px] text-indigo-700 dark:text-indigo-300 font-semibold mt-0.5">🎤 {sp.talk_title}</div>}
                              </div>
                              {isApprovedOrCompleted && (
                                <button
                                  type="button"
                                  onClick={() => void openAuthPdf(
                                    `${apiPrefix}/${activity.id}/certificate-pdf?type=speaker&name=${encodeURIComponent(sp.name)}&role=${encodeURIComponent(sp.role || 'Intervenant(e)')}&org=${encodeURIComponent(sp.organization || 'ENCG Fès')}`,
                                    'Certificat Intervenant'
                                  )}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold"
                                >
                                  <Award className="w-3.5 h-3.5" /> Certificat PDF
                                </button>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Agent Decision & Note Box */}
                  <div className="rounded-2xl border border-[#0c2340]/20 dark:border-slate-700 bg-white dark:bg-slate-900 p-4 space-y-3">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-[#0c2340] dark:text-amber-300">
                      Décision &amp; Observation — Service Communication
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Statut</label>
                        <select
                          value={status}
                          onChange={(e) => setStatus(e.target.value as ClubActivity['status'])}
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-bold"
                        >
                          <option value="draft">Brouillon</option>
                          <option value="pending">Soumis / En attente validation</option>
                          <option value="under_review">En cours d’examen</option>
                          <option value="changes_requested">En attente de complément</option>
                          <option value="approved">Validé / Autorisé</option>
                          <option value="completed">Réalisé (Clôturé)</option>
                          <option value="rejected">Refusé</option>
                          <option value="cancelled">Annulé</option>
                        </select>
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Remarque / Motif (envoyé au Président)</label>
                        <input
                          value={adminNote}
                          onChange={(e) => setAdminNote(e.target.value)}
                          placeholder="Ex: Dossier complet, autorisation accordée / Merci de préciser les intervenants..."
                          className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                        />
                      </div>
                    </div>
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => void handleSaveBilan()}
                        className="px-5 py-2 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-amber-300 text-xs font-extrabold shadow disabled:opacity-50"
                      >
                        {saving ? 'Enregistrement...' : 'Enregistrer la Décision'}
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <>
              {isAgent && (
                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => setAgentEditingFiche(false)}
                    className="px-3 py-1 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-600 dark:text-slate-300"
                  >
                    ← Retour à la vue Consultation
                  </button>
                </div>
              )}
              {!isAgent && (
                /* Checklist de Complétude pour le Président (ce qui est déjà rempli vs ce qui manque) */
                <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-[#0c2340] dark:text-amber-300">
                      État de votre dossier (Déjà saisi vs À compléter)
                    </div>
                    <span className="text-[11px] font-bold text-slate-500">
                      Type : <strong>{activity.type}</strong> · Budget prévu : <strong>{(activity.estimated_budget_dh || 0).toLocaleString('fr-FR')} DH</strong> · Prévus : <strong>{activity.expected_participants || 0} pers.</strong>
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                    {[
                      { label: 'Thème', ok: Boolean(theme.trim()) },
                      { label: 'Objectifs', ok: Boolean(objectives.trim()) },
                      { label: 'Description', ok: Boolean(description.trim()) },
                      { label: 'Impact attendu', ok: Boolean(expectedImpact.trim()) },
                      { label: 'Encadrant', ok: Boolean(supervisorName.trim()) },
                      { label: 'Public cible', ok: Boolean(targetAudience.trim()) },
                      { label: 'Durée', ok: Boolean(durationLabel.trim()) },
                      { label: `Intervenants (${speakers.length})`, ok: speakers.length > 0 },
                      { label: 'Affiche', ok: Boolean(activity.poster_url) },
                    ].map((item) => (
                      <span
                        key={item.label}
                        className={`px-2.5 py-1 rounded-full border ${
                          item.ok
                            ? 'bg-emerald-50 dark:bg-emerald-950/30 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                            : 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700 text-amber-800 dark:text-amber-200'
                        }`}
                      >
                        {item.ok ? '✓' : '⚠ À compléter :'} {item.label}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {isApprovedOrCompleted && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Statut de l’activité</label>
                  <select
                    disabled={!isAgent}
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ClubActivity['status'])}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-semibold disabled:opacity-60"
                  >
                    <option value="draft">Brouillon</option>
                    <option value="pending">Soumis / En attente validation</option>
                    <option value="under_review">En cours d’examen</option>
                    <option value="changes_requested">En attente de complément</option>
                    <option value="approved">Validé / Autorisé</option>
                    <option value="completed">Réalisé (Clôturé)</option>
                    <option value="rejected">Refusé</option>
                    <option value="cancelled">Annulé</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Participants Étudiants (réel)</label>
                  <input
                    type="number"
                    min={0}
                    value={participantsCount}
                    onChange={(e) => setParticipantsCount(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Invités Externes (réel)</label>
                  <input
                    type="number"
                    min={0}
                    value={externalGuestsCount}
                    onChange={(e) => setExternalGuestsCount(Number(e.target.value))}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              )}

              {/* Phase 1 Fiche détaillée (Google Form + Cahier des Charges) */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-[#0c2340] dark:text-amber-300">
                    Phase 1 — Fiche Descriptive &amp; Pédagogique ({activity.type})
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
                    <span className={`px-2 py-0.5 rounded-full ${activity.has_sponsors || activity.sponsors ? 'bg-emerald-100 text-emerald-800' : 'bg-slate-200 text-slate-600'}`}>
                      Sponsors : {activity.has_sponsors || activity.sponsors ? `Oui (${activity.sponsors || 'précisés'})` : 'Non'}
                    </span>
                    {activity.submitted_by && (
                      <span className="px-2 py-0.5 rounded-full bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                        Soumis par : {activity.submitted_by}
                      </span>
                    )}
                  </div>
                </div>
                {activity.description && (
                  <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs text-slate-700 dark:text-slate-200">
                    <span className="font-bold text-slate-500 uppercase text-[10px] block mb-0.5">Description de l’activité</span>
                    {activity.description}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Thème de l’activité</label>
                    <input
                      value={theme}
                      onChange={(e) => setTheme(e.target.value)}
                      placeholder="Ex: Transformation digitale & entrepreneuriat"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Enseignant Encadrant / Responsable</label>
                    <input
                      value={supervisorName}
                      onChange={(e) => setSupervisorName(e.target.value)}
                      placeholder="Ex: Pr. Nom Prénom"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Public Cible</label>
                    <input
                      value={targetAudience}
                      onChange={(e) => setTargetAudience(e.target.value)}
                      placeholder="Ex: Étudiants ENCG S1-S10, Lauréats, Entreprises"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Durée de l’activité</label>
                    <input
                      value={durationLabel}
                      onChange={(e) => setDurationLabel(e.target.value)}
                      placeholder="Ex: Demi-journée (4h) / 2 jours"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Objectifs de l’activité</label>
                    <textarea
                      rows={2}
                      value={objectives}
                      onChange={(e) => setObjectives(e.target.value)}
                      placeholder="Objectifs pédagogiques, professionnels ou sociaux..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Impact &amp; Résultats attendus</label>
                    <textarea
                      rows={2}
                      value={expectedImpact}
                      onChange={(e) => setExpectedImpact(e.target.value)}
                      placeholder="Impact social, soft-skills, rayonnement ENCG..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Description de l’activité</label>
                    <textarea
                      rows={2}
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      placeholder="Déroulement général, ateliers/panels prévus..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Sponsors / Partenaires (laisser vide si aucun)</label>
                    <input
                      value={sponsors}
                      onChange={(e) => setSponsors(e.target.value)}
                      placeholder="Ex: OCP, Attijariwafa Bank, CDG..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Capacité maximale d’inscriptions (optionnel)</label>
                    <input
                      type="number"
                      min={1}
                      value={maxCapacity}
                      onChange={(e) => setMaxCapacity(e.target.value)}
                      placeholder="Ex: 150 places (vide = illimité)"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Date de clôture auto des pré-inscriptions</label>
                    <input
                      type="date"
                      value={registrationDeadline}
                      onChange={(e) => setRegistrationDeadline(e.target.value)}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                {/* Programme Prévisionnel (Cahier des Charges §3.2) */}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700/70 space-y-2">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Programme Prévisionnel ({programSchedule.length} séquence{programSchedule.length > 1 ? 's' : ''})
                  </div>
                  {programSchedule.length > 0 && (
                    <div className="space-y-1.5">
                      {programSchedule.map((seq, i) => (
                        <div key={i} className="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
                          <div className="truncate">
                            <span className="font-mono font-bold text-[#0c2340] dark:text-amber-300 mr-2">{seq.time}</span>
                            <span className="font-semibold">{seq.title}</span>
                            {seq.speaker && <span className="text-slate-500"> · {seq.speaker}</span>}
                          </div>
                          <button
                            type="button"
                            onClick={() => setProgramSchedule(programSchedule.filter((_, idx) => idx !== i))}
                            className="text-rose-500 hover:bg-rose-50 p-1 rounded"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="grid grid-cols-1 sm:grid-cols-6 gap-2">
                    <input
                      value={newSeq.time}
                      onChange={(e) => setNewSeq({ ...newSeq, time: e.target.value })}
                      placeholder="09:00"
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs font-mono"
                    />
                    <input
                      value={newSeq.title}
                      onChange={(e) => setNewSeq({ ...newSeq, title: e.target.value })}
                      placeholder="Séquence (ex: Allocution d’ouverture, Panel 1...)"
                      className="sm:col-span-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      value={newSeq.speaker}
                      onChange={(e) => setNewSeq({ ...newSeq, speaker: e.target.value })}
                      placeholder="Intervenant / Modérateur"
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newSeq.title.trim()) return;
                        setProgramSchedule([...programSchedule, { ...newSeq, title: newSeq.title.trim(), speaker: newSeq.speaker.trim() }]);
                        setNewSeq({ time: '10:30', title: '', speaker: '' });
                      }}
                      className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-amber-300 text-xs font-bold py-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" /> Ajouter
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Remarque Agent Communication</label>
                <input
                  value={adminNote}
                  onChange={(e) => setAdminNote(e.target.value)}
                  placeholder="Observations sur l’organisation, impact, sponsors..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>

              {/* Speakers + Certificate PDF */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-xs uppercase text-slate-600 dark:text-slate-300">
                    Intervenants &amp; Certificats de Remerciement PDF ({speakers.length})
                  </div>
                  {speakers.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        disabled={sendingEmailScope !== null}
                        onClick={() => void handleSendEmails('speakers')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold transition disabled:opacity-50"
                        title="Envoyer par email le Certificat PDF à chaque intervenant ayant une adresse email"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        {sendingEmailScope === 'speakers' ? 'Envoi...' : 'Envoyer par Email'}
                      </button>
                      <button
                        type="button"
                        disabled={downloadingBatch !== null}
                        onClick={() => void openAuthPdf(`${apiPrefix}/${activity.id}/certificates-batch-pdf?scope=speakers`, 'Lot Certificats Intervenants', 'speakers')}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-amber-300 text-xs font-bold transition disabled:opacity-50"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        {downloadingBatch === 'speakers' ? 'Génération...' : `Tout imprimer — Lot PDF (${speakers.length})`}
                      </button>
                    </div>
                  )}
                </div>
                <div className="space-y-2">
                  {speakers.map((sp, i) => (
                    <div key={i} className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 rounded-xl text-xs">
                      <div>
                        <span className="font-bold text-slate-900 dark:text-white">{sp.name}</span>
                        {sp.role && <span className="text-slate-500"> · {sp.role}</span>}
                        {sp.organization && <span className="text-slate-500"> ({sp.organization})</span>}
                        {sp.country && <span className="text-slate-500"> · {sp.country}</span>}
                        {sp.email && <span className="text-sky-600 dark:text-sky-400"> · {sp.email}</span>}
                        {sp.talk_title && <div className="text-[11px] text-indigo-700 dark:text-indigo-300 font-semibold mt-0.5">🎤 {sp.talk_title}</div>}
                        {sp.bio && <div className="text-[10px] text-slate-500 mt-0.5 line-clamp-2">{sp.bio}</div>}
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void openAuthPdf(
                            `${apiPrefix}/${activity.id}/certificate-pdf?type=speaker&name=${encodeURIComponent(sp.name)}&role=${encodeURIComponent(sp.role || 'Intervenant(e)')}&org=${encodeURIComponent(sp.organization || 'ENCG Fès')}`,
                            'Certificat Intervenant'
                          )}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 font-bold"
                        >
                          <Award className="w-3.5 h-3.5" /> Certificat PDF
                        </button>
                        <button
                          type="button"
                          onClick={() => setSpeakers(speakers.filter((_, idx) => idx !== i))}
                          className="p-1 text-rose-500 hover:bg-rose-50 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  <input
                    value={newSpeaker.name}
                    onChange={(e) => setNewSpeaker({ ...newSpeaker, name: e.target.value })}
                    placeholder="Nom intervenant *"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs"
                  />
                  <input
                    value={newSpeaker.role}
                    onChange={(e) => setNewSpeaker({ ...newSpeaker, role: e.target.value })}
                    placeholder="Fonction (DG, DRH...)"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs"
                  />
                  <input
                    value={newSpeaker.organization}
                    onChange={(e) => setNewSpeaker({ ...newSpeaker, organization: e.target.value })}
                    placeholder="Entreprise / Organisme"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs"
                  />
                  <input
                    type="email"
                    value={newSpeaker.email}
                    onChange={(e) => setNewSpeaker({ ...newSpeaker, email: e.target.value })}
                    placeholder="Email (envoi PDF)"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newSpeaker.name.trim()) return;
                      setSpeakers([...speakers, newSpeaker]);
                      setNewSpeaker({ name: '', role: '', organization: '', email: '', talk_title: '', bio: '' });
                    }}
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold px-3 py-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" /> Ajouter
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    value={newSpeaker.talk_title}
                    onChange={(e) => setNewSpeaker({ ...newSpeaker, talk_title: e.target.value })}
                    placeholder="Titre de l’intervention (optionnel)"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs"
                  />
                  <input
                    value={newSpeaker.bio}
                    onChange={(e) => setNewSpeaker({ ...newSpeaker, bio: e.target.value })}
                    placeholder="Biographie courte (optionnel)"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs"
                  />
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveBilan()}
                  className="px-5 py-2.5 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-white text-xs font-bold disabled:opacity-50"
                >
                  {saving ? 'Sauvegarde...' : (!isAgent && activity.status === 'changes_requested' ? 'Enregistrer les compléments' : 'Enregistrer la Fiche')}
                </button>
              </div>
                </>
              )}
            </div>
          )}

          {/* TAB 2: LOGISTIQUE & SÉCURITÉ PORTAIL */}
          {tab === 'logistics' && (
            <div className="space-y-4">
              {/* Quick Summary of Requested Logistics & Communication Needs */}
              {(() => {
                const requestedItems: string[] = [];
                const labels: [keyof ClubLogistics, string][] = [
                  ['sono', 'Sonorisation complète'],
                  ['projector', 'Vidéoprojecteur + Écran'],
                  ['podium', 'Pupitre / Estrade'],
                  ['banners', 'Banderoles / Roll-up'],
                  ['coffee_break', 'Pause Café / Traiteur'],
                  ['visio', 'Visioconférence'],
                  ['transport_hosting', 'Transport / Hébergement'],
                  ['photo_video_coverage', 'Couverture Photo / Vidéo'],
                  ['comm_poster', 'Conception d’affiches'],
                  ['comm_social_media', 'Réseaux Sociaux'],
                  ['comm_press_release', 'Communiqué de presse'],
                  ['comm_invitation', 'Invitation officielle'],
                  ['comm_media_coverage', 'Couverture médiatique'],
                ];
                labels.forEach(([k, lbl]) => {
                  if (logistics[k]) requestedItems.push(lbl);
                });
                if (logistics.micros_count > 0) requestedItems.push(`${logistics.micros_count} Micro(s)`);
                if (logistics.tables_count > 0) requestedItems.push(`${logistics.tables_count} Table(s)`);
                if (logistics.chairs_count > 0) requestedItems.push(`${logistics.chairs_count} Chaise(s)`);

                return (
                  <div className="rounded-2xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/60 dark:bg-emerald-950/20 p-3.5 space-y-2">
                    <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-900 dark:text-emerald-300">
                      Résumé des besoins demandés par le club ({requestedItems.length})
                    </div>
                    {requestedItems.length === 0 ? (
                      <div className="text-xs text-slate-500 italic">Aucun besoin logistique ou communication spécifique coché pour le moment.</div>
                    ) : (
                      <div className="flex flex-wrap gap-1.5">
                        {requestedItems.map((it) => (
                          <span
                            key={it}
                            className="px-2.5 py-1 rounded-full bg-white dark:bg-slate-900 border border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200 text-[11px] font-bold"
                          >
                            ✓ {it}
                          </span>
                        ))}
                      </div>
                    )}
                    {logistics.notes && (
                      <div className="text-xs text-slate-700 dark:text-slate-300 pt-1">
                        <strong>Consignes spéciales :</strong> {logistics.notes}
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <div className="font-bold text-xs uppercase text-slate-600 dark:text-slate-300">
                  Checklist Besoins Logistiques &amp; Techniques
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
                  {([
                    ['sono', 'Sonorisation complète'],
                    ['projector', 'Vidéoprojecteur + Écran'],
                    ['podium', 'Pupitre / Estrade'],
                    ['banners', 'Banderoles / Roll-up'],
                    ['coffee_break', 'Pause Café / Traiteur'],
                  ] as const).map(([key, label]) => (
                    <label key={key} className="flex items-center gap-2 p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                      <input
                        type="checkbox"
                        checked={Boolean(logistics[key])}
                        onChange={(e) => setLogistics({ ...logistics, [key]: e.target.checked })}
                        className="rounded text-[#0c2340]"
                      />
                      <span className="font-semibold">{label}</span>
                    </label>
                  ))}
                </div>

                <div className="grid grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Nombre de Micros</label>
                    <input
                      type="number"
                      min={0}
                      value={logistics.micros_count}
                      onChange={(e) => setLogistics({ ...logistics, micros_count: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Tables</label>
                    <input
                      type="number"
                      min={0}
                      value={logistics.tables_count}
                      onChange={(e) => setLogistics({ ...logistics, tables_count: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-500 mb-1">Chaises</label>
                    <input
                      type="number"
                      min={0}
                      value={logistics.chairs_count}
                      onChange={(e) => setLogistics({ ...logistics, chairs_count: Number(e.target.value) })}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs"
                    />
                  </div>
                </div>

                <input
                  value={logistics.notes}
                  onChange={(e) => setLogistics({ ...logistics, notes: e.target.value })}
                  placeholder="Consignes logistiques spéciales (ex: ouverture amphi 1h avant, multiprises...)"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                />

                {/* Besoins Techniques étendus & Communication (Cahier des Charges §3.4) */}
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                  <div className="text-[11px] font-extrabold uppercase tracking-wider text-[#0c2340] dark:text-amber-300">
                    Besoins Techniques Complémentaires &amp; Communication Institutionnelle
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                    {([
                      ['visio', 'Visioconférence'],
                      ['transport_hosting', 'Transport / Hébergement'],
                      ['photo_video_coverage', 'Couverture Photo / Vidéo'],
                      ['comm_poster', 'Conception d’affiches'],
                      ['comm_social_media', 'Publication Réseaux Sociaux'],
                      ['comm_press_release', 'Communiqué de presse'],
                      ['comm_invitation', 'Invitation officielle'],
                      ['comm_media_coverage', 'Couverture médiatique'],
                    ] as [keyof ClubLogistics, string][]).map(([k, lbl]) => (
                      <label
                        key={k}
                        className={`flex items-center gap-2 p-2 rounded-xl border text-[11px] font-semibold cursor-pointer ${
                          logistics[k]
                            ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={Boolean(logistics[k])}
                          onChange={(e) => setLogistics({ ...logistics, [k]: e.target.checked })}
                          className="accent-[#0c2340] w-3.5 h-3.5 shrink-0"
                        />
                        <span className="leading-tight">{lbl}</span>
                      </label>
                    ))}
                  </div>
                </div>
              </div>

              {/* Gate Security Guest List */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <div className="font-bold text-xs uppercase text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  Liste Sécurité Portail — Invités Externes &amp; Véhicules ({externalGuests.length})
                </div>

                {externalGuests.length > 0 && (
                  <div className="space-y-1.5">
                    {externalGuests.map((g, idx) => (
                      <div key={idx} className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 rounded-xl text-xs">
                        <div>
                          <span className="font-bold">{g.full_name}</span>
                          {g.cin && <span className="text-slate-500"> · CIN: {g.cin}</span>}
                          {g.organization && <span className="text-slate-500"> · {g.organization}</span>}
                          {g.vehicle_plate && <span className="ml-2 px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 font-bold text-[10px]">🚗 {g.vehicle_plate}</span>}
                        </div>
                        <button
                          type="button"
                          onClick={() => setExternalGuests(externalGuests.filter((_, i) => i !== idx))}
                          className="p-1 text-rose-500 hover:bg-rose-50 rounded-lg"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  <input
                    value={newGuest.full_name}
                    onChange={(e) => setNewGuest({ ...newGuest, full_name: e.target.value })}
                    placeholder="Nom & Prénom *"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    value={newGuest.cin}
                    onChange={(e) => setNewGuest({ ...newGuest, cin: e.target.value })}
                    placeholder="C.I.N (ex: CD12345)"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    value={newGuest.organization}
                    onChange={(e) => setNewGuest({ ...newGuest, organization: e.target.value })}
                    placeholder="Organisme"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    value={newGuest.vehicle_plate}
                    onChange={(e) => setNewGuest({ ...newGuest, vehicle_plate: e.target.value })}
                    placeholder="Matricule voiture"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newGuest.full_name.trim()) return;
                      setExternalGuests([...externalGuests, newGuest]);
                      setNewGuest({ full_name: '', cin: '', organization: '', vehicle_plate: '' });
                    }}
                    className="rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold px-3 py-1.5"
                  >
                    + Ajouter
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => void openAuthPdf(`${apiPrefix}/${activity.id}/authorization-pdf`, 'Autorisation')}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-amber-400 bg-amber-50 text-amber-900 text-xs font-bold hover:bg-amber-100"
                >
                  <Download className="w-3.5 h-3.5" /> Télécharger Autorisation &amp; Fiche Sécurité PDF
                </button>
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveLogistics()}
                  className="px-5 py-2.5 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-white text-xs font-bold disabled:opacity-50"
                >
                  {saving ? 'Sauvegarde...' : 'Enregistrer Logistique & Sécurité'}
                </button>
              </div>
            </div>
          )}

          {/* TAB 3: AFFICHE & CHARTE GRAPHIQUE */}
          {tab === 'poster' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 flex flex-col items-center justify-center min-h-[280px] gap-3">
                {activity.poster_url ? (
                  <img
                    src={activity.poster_url}
                    alt="Affiche officielle"
                    className="max-h-[340px] w-auto rounded-xl shadow-md object-contain"
                  />
                ) : (
                  <div className="text-center text-slate-400 space-y-2">
                    <ImageIcon className="w-10 h-10 mx-auto opacity-50" />
                    <p className="text-xs font-semibold">Aucune affiche soumise pour le moment</p>
                  </div>
                )}

                <label className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-white text-xs font-bold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" />
                  {uploadingPoster ? 'Envoi...' : activity.poster_url ? 'Remplacer l’affiche' : 'Uploader l’affiche (JPG/PNG)'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    disabled={uploadingPoster}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handlePosterUpload(f);
                    }}
                  />
                </label>
              </div>

              <div className="space-y-4">
                <div className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 space-y-2">
                  <div className="text-xs font-bold uppercase text-slate-500">Statut Charte Graphique ENCG Fès</div>
                  <div className="flex items-center gap-2">
                    {activity.poster_status === 'approved' && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold">
                        <CheckCircle2 className="w-4 h-4" /> Affiche Validée — Prête à publier
                      </span>
                    )}
                    {activity.poster_status === 'changes_requested' && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-rose-100 text-rose-800 text-xs font-bold">
                        <XCircle className="w-4 h-4" /> Corrections demandées
                      </span>
                    )}
                    {activity.poster_status === 'pending_review' && (
                      <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-800 text-xs font-bold">
                        En attente de validation Agent Communication
                      </span>
                    )}
                    {activity.poster_status === 'none' && (
                      <span className="text-xs text-slate-500">En attente de dépôt par le club.</span>
                    )}
                  </div>
                </div>

                {isAgent ? (
                  <>
                    <div className="space-y-2">
                      <label className="block text-xs font-bold text-slate-600 dark:text-slate-300">
                        Remarque de l’Agent Communication (Logo USMBA/ENCG, orthographe, date...)
                      </label>
                      <textarea
                        rows={4}
                        value={posterFeedback}
                        onChange={(e) => setPosterFeedback(e.target.value)}
                        placeholder="Ex: Merci d'ajouter le logo officiel ENCG Fès en haut à droite et de corriger la date..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-xs"
                      />
                    </div>

                    <div className="flex flex-wrap gap-2">
                      <button
                        type="button"
                        disabled={saving || !activity.poster_url}
                        onClick={() => void handlePosterReview('approved')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold disabled:opacity-40"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Valider Affiche
                      </button>
                      <button
                        type="button"
                        disabled={saving || !activity.poster_url}
                        onClick={() => void handlePosterReview('changes_requested')}
                        className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold disabled:opacity-40"
                      >
                        <XCircle className="w-4 h-4" /> Demander Correction
                      </button>
                    </div>
                  </>
                ) : (
                  <div className="p-4 rounded-2xl bg-slate-50 dark:bg-slate-800/50 border border-slate-200 dark:border-slate-700 text-xs text-slate-600 dark:text-slate-300">
                    <div className="font-bold text-slate-800 dark:text-white mb-1">Retour de l’Agent Communication :</div>
                    {activity.poster_feedback || 'Aucune remarque pour le moment. Déposez votre affiche pour validation.'}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 4: QR PRÉSENCE & ATTESTATIONS PDF */}
          {tab === 'qr' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/40 p-4 flex flex-col items-center text-center gap-3">
                <div className="text-xs font-bold uppercase text-[#0c2340] dark:text-amber-300">
                  QR Code Pointage Entrée Amphi
                </div>
                <img
                  src={qrImageSrc}
                  alt="QR Code Présence"
                  className="w-44 h-44 rounded-xl border-4 border-white shadow bg-white p-1"
                />
                <p className="text-[11px] text-slate-500">
                  Affichez ce QR à l’entrée : chaque participant pointe en 10s sans compte et télécharge son Attestation PDF.
                </p>
                <div className="flex flex-wrap justify-center gap-2 w-full">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(checkinUrl);
                      toast.success('Lien de pointage copié !');
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0c2340] text-white text-xs font-bold"
                  >
                    <Copy className="w-3.5 h-3.5" /> Copier Lien
                  </button>
                  <a
                    href={checkinUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-300 dark:border-slate-600 text-xs font-bold"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Ouvrir
                  </a>
                </div>

                {/* Practical Terrain Actions: WhatsApp, QR PNG HD, Affiche Porte A4, Mode Accueil Amphi */}
                <div className="grid grid-cols-1 gap-1.5 w-full pt-2 border-t border-slate-200 dark:border-slate-800">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(`📍 ${activity.title} (${activity.club_name} — ENCG Fès)\n📅 ${activity.event_date} · ${activity.location}\n\nPointez votre présence et téléchargez votre Attestation officielle PDF ici :\n${checkinUrl}`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition"
                  >
                    <Share2 className="w-3.5 h-3.5" /> Partager sur WhatsApp
                  </a>
                  <button
                    type="button"
                    onClick={() => void openAuthPdf(`${apiPrefix}/${activity.id}/qr-poster-pdf`, 'Affiche QR Porte Amphi')}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0c2340] text-xs font-extrabold transition"
                  >
                    <Printer className="w-3.5 h-3.5" /> Affiche Porte Amphi (A4 PDF)
                  </button>
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleDownloadQrPng()}
                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 hover:bg-slate-100 text-[11px] font-bold"
                    >
                      <Download className="w-3.5 h-3.5 text-sky-600" /> QR PNG HD
                    </button>
                    <button
                      type="button"
                      onClick={() => setKioskMode(true)}
                      className="inline-flex items-center justify-center gap-1 px-2.5 py-1.5 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-amber-300 text-[11px] font-bold"
                    >
                      <Maximize2 className="w-3.5 h-3.5" /> Mode Amphi
                    </button>
                  </div>
                  {(activity.host_url || activity.host_token) && (
                    <button
                      type="button"
                      onClick={() => {
                        const url = activity.host_url || `${window.location.origin}/evenement/accueil/${activity.host_token}`;
                        void navigator.clipboard.writeText(url);
                        toast.success('Lien Agent d’Accueil copié ! Partagez-le aux bénévoles de la porte (sans mot de passe).');
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 hover:bg-indigo-100 text-indigo-800 dark:text-indigo-200 border border-indigo-200 dark:border-indigo-800 text-[11px] font-extrabold transition"
                      title="Lien sécurisé réservé au scan QR à la porte (aucun accès aux budgets ou paramètres)"
                    >
                      <ShieldCheck className="w-3.5 h-3.5" /> Copier Lien Agent d’Accueil (Porte)
                    </button>
                  )}
                </div>
              </div>

              <div className="md:col-span-2 space-y-3">
                {/* Real-Time Attendance KPI Strip (§4.3) */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2.5 text-center">
                    <div className="text-[10px] font-bold uppercase text-slate-500">Pré-inscrits</div>
                    <div className="text-lg font-black text-[#0c2340] dark:text-white">{activity.registrations_count ?? 0}</div>
                  </div>
                  <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/20 p-2.5 text-center">
                    <div className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-400">Présents</div>
                    <div className="text-lg font-black text-emerald-700 dark:text-emerald-300">{activity.checked_in_count}</div>
                  </div>
                  <div className="rounded-xl border border-amber-200 dark:border-amber-900/50 bg-amber-50/70 dark:bg-amber-950/20 p-2.5 text-center">
                    <div className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-400">Absents</div>
                    <div className="text-lg font-black text-amber-700 dark:text-amber-300">{activity.absent_count ?? 0}</div>
                  </div>
                  <div className="rounded-xl border border-sky-200 dark:border-sky-900/50 bg-sky-50/70 dark:bg-sky-950/20 p-2.5 text-center">
                    <div className="text-[10px] font-bold uppercase text-sky-700 dark:text-sky-400">Taux Présence</div>
                    <div className="text-lg font-black text-sky-700 dark:text-sky-300">{activity.attendance_rate_pct ?? 0}%</div>
                  </div>
                </div>

                {/* Répartition par catégorie de participants (§4.3) */}
                {activity.category_breakdown && Object.values(activity.category_breakdown).some((v) => v > 0) && (
                  <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 px-3 py-2">
                    <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500 mr-1">
                      Répartition :
                    </span>
                    {[
                      { key: 'student', label: 'Étudiants', cls: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300' },
                      { key: 'professor', label: 'Enseignants', cls: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/60 dark:text-indigo-300' },
                      { key: 'researcher', label: 'Chercheurs', cls: 'bg-purple-100 text-purple-800 dark:bg-purple-950/60 dark:text-purple-300' },
                      { key: 'professional', label: 'Professionnels', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
                      { key: 'partner', label: 'Partenaires', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' },
                      { key: 'other', label: 'Autres', cls: 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200' },
                    ]
                      .filter((c) => (activity.category_breakdown?.[c.key] ?? 0) > 0)
                      .map((c) => (
                        <span
                          key={c.key}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${c.cls}`}
                        >
                          {c.label} <strong>{activity.category_breakdown?.[c.key] ?? 0}</strong>
                        </span>
                      ))}
                  </div>
                )}

                {/* Individual QR Ticket Scanner (§4.2.B) */}
                <form
                  onSubmit={handleScanTicket}
                  className="flex flex-wrap items-center gap-2 p-2.5 rounded-xl bg-indigo-50/80 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900"
                >
                  <Ticket className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
                  <input
                    value={ticketScanCode}
                    onChange={(e) => setTicketScanCode(e.target.value)}
                    placeholder="Scanner / saisir un QR Billet individuel (ex: TKT-A1B2C3D4)..."
                    className="flex-1 min-w-[180px] rounded-lg border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs font-mono uppercase"
                  />
                  <button
                    type="submit"
                    disabled={scanningTicket || !ticketScanCode.trim()}
                    className="px-3 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-extrabold disabled:opacity-50"
                  >
                    {scanningTicket ? 'Validation...' : 'Valider Billet QR'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowCameraScanner(true)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#0c2340] hover:bg-[#16365f] text-amber-300 text-xs font-extrabold"
                    title="Ouvrir la caméra du téléphone/PC pour scanner les QR Billets"
                  >
                    <Camera className="w-3.5 h-3.5" /> Caméra
                  </button>
                </form>

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-bold text-xs uppercase text-slate-600 dark:text-slate-300">
                    Participants Pointés par QR ({activity.attendees.length})
                  </h4>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {activity.attendees.length > 0 && (
                      <>
                        <button
                          type="button"
                          disabled={sendingEmailScope !== null}
                          onClick={() => void handleSendEmails('participants')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold transition disabled:opacity-50"
                          title="Envoyer par email l'Attestation PDF à chaque participant ayant renseigné son email"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          {sendingEmailScope === 'participants' ? 'Envoi...' : 'Email PDF'}
                        </button>
                        <button
                          type="button"
                          disabled={downloadingBatch !== null}
                          onClick={() => void openAuthPdf(`${apiPrefix}/${activity.id}/certificates-batch-pdf?scope=participants`, 'Lot Attestations Participants', 'participants')}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0c2340] hover:bg-[#16365f] text-amber-300 text-[11px] font-bold transition disabled:opacity-50"
                        >
                          <Printer className="w-3.5 h-3.5" />
                          {downloadingBatch === 'participants' ? 'Génération...' : `Lot Attestations PDF (${activity.attendees.length})`}
                        </button>
                      </>
                    )}
                    <label className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-bold cursor-pointer">
                      <Upload className="w-3.5 h-3.5" />
                      {importingCsv ? 'Import...' : 'Importer CSV'}
                      <input
                        type="file"
                        accept=".csv,text/csv"
                        className="hidden"
                        disabled={importingCsv}
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleImportCsv(f);
                          e.target.value = '';
                        }}
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => void openAuthPdf(`${apiPrefix}/${activity.id}/attendance-pdf`, 'Liste Présence')}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-[11px] font-bold"
                    >
                      <FileText className="w-3.5 h-3.5 text-amber-600" /> Liste Présents PDF
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        try {
                          const res = await api.get(`${apiPrefix}/${activity.id}/attendance-csv`, { responseType: 'blob' });
                          const url = URL.createObjectURL(new Blob([res.data], { type: 'text/csv;charset=utf-8;' }));
                          const a = document.createElement('a');
                          a.href = url;
                          a.download = `Liste_Presence_${activity.id}.csv`;
                          a.click();
                          URL.revokeObjectURL(url);
                        } catch {
                          toast.error('Export CSV impossible.');
                        }
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 text-[11px] font-bold"
                    >
                      <Download className="w-3.5 h-3.5" /> CSV
                    </button>
                  </div>
                </div>

                {/* Ajout manuel rapide (hors-ligne / sans smartphone) */}
                <form
                  onSubmit={(e) => void handleAddManualAttendee(e)}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-2"
                >
                  <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase text-slate-600 dark:text-slate-300">
                    <UserPlus className="w-3.5 h-3.5 text-[#0c2340] dark:text-amber-300" />
                    Ajout Manuel Rapide (sans smartphone / hors-ligne)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                    <input
                      required
                      value={manualAtt.full_name}
                      onChange={(e) => setManualAtt({ ...manualAtt, full_name: e.target.value })}
                      placeholder="Nom & Prénom *"
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      value={manualAtt.cne_or_cin}
                      onChange={(e) => setManualAtt({ ...manualAtt, cne_or_cin: e.target.value })}
                      placeholder="CNE / CIN"
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      value={manualAtt.filiere_or_org}
                      onChange={(e) => setManualAtt({ ...manualAtt, filiere_or_org: e.target.value })}
                      placeholder="Filière / Organisme"
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="email"
                      value={manualAtt.email}
                      onChange={(e) => setManualAtt({ ...manualAtt, email: e.target.value })}
                      placeholder="Email (optionnel)"
                      className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="submit"
                      disabled={addingManual}
                      className="inline-flex items-center justify-center gap-1 rounded-lg bg-[#0c2340] hover:bg-[#16365f] text-white text-xs font-bold px-3 py-1.5 disabled:opacity-50"
                    >
                      <Plus className="w-3.5 h-3.5" /> {addingManual ? '...' : 'Ajouter'}
                    </button>
                  </div>
                </form>

                {activity.attendees.length === 0 ? (
                  <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-8 text-center text-xs text-slate-500">
                    Aucun participant scanné pour le moment. Partagez ou projetez le QR Code à l’entrée de la salle.
                  </div>
                ) : (
                  <div className="space-y-2 max-h-[320px] overflow-y-auto pr-1">
                    {activity.attendees.map((att) => (
                      <div key={att.ref} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 px-3 py-2 text-xs">
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">
                            {att.full_name}
                            <span className="ml-2 text-[10px] font-mono text-slate-400">{att.cne_or_cin}</span>
                          </div>
                          <div className="text-[11px] text-slate-500">
                            {att.filiere_or_org} · Réf. {att.ref}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => void openAuthPdf(
                            `${apiPrefix}/${activity.id}/certificate-pdf?type=participant&name=${encodeURIComponent(att.full_name)}&org=${encodeURIComponent(att.filiere_or_org || 'ENCG Fès')}`,
                            'Attestation'
                          )}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-100 hover:bg-emerald-200 text-emerald-900 font-bold"
                        >
                          <Award className="w-3.5 h-3.5" /> Attestation PDF
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 5: DÉPENSES & GALERIE PHOTOS */}
          {tab === 'finance' && (
            <div className="space-y-5">
              {/* Expenses */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-xs uppercase text-slate-600 dark:text-slate-300">
                    Dépenses détaillées — Total événement : {activity.total_spent_dh.toLocaleString('fr-FR')} DH
                  </div>
                  {isAgent && activity.expenses.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleDownloadActivityReceiptsZip()}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#0c2340] hover:bg-[#16365f] text-amber-300 text-[11px] font-bold"
                    >
                      <Download className="w-3.5 h-3.5" /> Dossier Factures (.ZIP)
                    </button>
                  )}
                </div>

                {/* Live Club Budget Cap Gauge */}
                {typeof activity.club_total_budget_dh === 'number' && (
                  <div className={`rounded-xl p-3 border text-xs space-y-1.5 ${
                    (activity.club_budget_usage_pct ?? 0) >= 100
                      ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800 text-rose-900 dark:text-rose-200'
                      : (activity.club_budget_usage_pct ?? 0) >= 80
                        ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 text-amber-900 dark:text-amber-200'
                        : 'bg-slate-50 dark:bg-slate-800/50 border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200'
                  }`}>
                    <div className="flex flex-wrap items-center justify-between gap-2 font-bold">
                      <span>
                        Plafond Budget Club : {(activity.club_total_spent_dh ?? 0).toLocaleString('fr-FR')} DH / {activity.club_total_budget_dh.toLocaleString('fr-FR')} DH ({activity.club_budget_usage_pct ?? 0}%)
                      </span>
                      <span>
                        Reliquat : {(activity.club_remaining_budget_dh ?? 0).toLocaleString('fr-FR')} DH
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-white/80 dark:bg-slate-900 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          (activity.club_budget_usage_pct ?? 0) >= 100
                            ? 'bg-rose-600'
                            : (activity.club_budget_usage_pct ?? 0) >= 80
                              ? 'bg-amber-500'
                              : 'bg-emerald-500'
                        }`}
                        style={{ width: `${Math.min(100, activity.club_budget_usage_pct ?? 0)}%` }}
                      />
                    </div>
                    {(activity.club_budget_usage_pct ?? 0) >= 100 && (
                      <div className="text-[11px] font-bold">
                        Plafond atteint : toute nouvelle dépense est bloquée pour le club jusqu’à ajustement de la dotation ou ajout d’un sponsor par l’Agent Communication.
                      </div>
                    )}
                    {(activity.club_budget_usage_pct ?? 0) >= 80 && (activity.club_budget_usage_pct ?? 0) < 100 && (
                      <div className="text-[11px] font-semibold">
                        Alerte budget : plus de 80% du budget annuel du club est déjà consommé.
                      </div>
                    )}
                  </div>
                )}

                {activity.expenses.map((exp) => (
                  <div key={exp.id} className="rounded-xl bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold">{exp.label}</span>
                        <span className="text-slate-500"> · {exp.category}</span>
                        {exp.receipt_ref && <span className="text-slate-400"> (Réf. {exp.receipt_ref})</span>}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        {exp.receipt_url ? (
                          <a
                            href={exp.receipt_url}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-sky-100 hover:bg-sky-200 text-sky-900 text-[11px] font-bold"
                            title={exp.receipt_original_name || 'Ouvrir la facture'}
                          >
                            <FileText className="w-3 h-3" /> Voir Facture
                          </a>
                        ) : (
                          <span className="px-2 py-0.5 rounded-lg bg-rose-100 text-rose-700 text-[10px] font-bold">
                            Facture manquante
                          </span>
                        )}
                        {exp.receipt_status === 'verified' && (
                          <span className="px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800 text-[10px] font-extrabold">
                            Validée ✓
                          </span>
                        )}
                        {exp.receipt_status === 'rejected' && (
                          <span className="px-2 py-0.5 rounded-lg bg-rose-100 text-rose-800 text-[10px] font-extrabold">
                            Rejetée
                          </span>
                        )}
                        {exp.receipt_url && (!exp.receipt_status || exp.receipt_status === 'pending') && (
                          <span className="px-2 py-0.5 rounded-lg bg-amber-100 text-amber-800 text-[10px] font-bold">
                            À vérifier
                          </span>
                        )}
                        {isAgent && exp.receipt_url && (
                          <>
                            <button
                              type="button"
                              onClick={() => void handleReviewReceipt(exp.id, 'verified')}
                              className="px-2 py-0.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold"
                              title="Valider la conformité comptable de la facture"
                            >
                              ✓
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleReviewReceipt(exp.id, 'rejected')}
                              className="px-2 py-0.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10px] font-bold"
                              title="Rejeter la facture avec motif"
                            >
                              ✕
                            </button>
                          </>
                        )}
                        <span className="font-bold text-emerald-700 dark:text-emerald-400">{exp.amount_dh.toLocaleString('fr-FR')} DH</span>
                        <button type="button" onClick={() => void handleDeleteExpense(exp.id)} className="text-rose-500 p-1">
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                    {exp.receipt_status === 'rejected' && exp.receipt_feedback && (
                      <div className="text-[11px] text-rose-700 dark:text-rose-300 bg-rose-50 dark:bg-rose-950/30 px-2.5 py-1 rounded-lg">
                        <strong>Motif rejet Agent :</strong> {exp.receipt_feedback}
                      </div>
                    )}
                  </div>
                ))}
                <form onSubmit={handleAddExpense} className="space-y-2 pt-1">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <select
                      value={newExp.category}
                      onChange={(e) => setNewExp({ ...newExp, category: e.target.value })}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                    >
                      <option>Logistique</option>
                      <option>Restauration / Pause Café</option>
                      <option>Impression &amp; Com</option>
                      <option>Sonorisation / Médias</option>
                      <option>Trophées &amp; Cadeaux</option>
                      <option>Transport / Invités</option>
                    </select>
                    <input
                      required
                      value={newExp.label}
                      onChange={(e) => setNewExp({ ...newExp, label: e.target.value })}
                      placeholder="Libellé dépense *"
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      required
                      type="number"
                      min={1}
                      step="0.01"
                      value={newExp.amount_dh}
                      onChange={(e) => setNewExp({ ...newExp, amount_dh: e.target.value })}
                      placeholder="Montant DH *"
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                    />
                    <input
                      value={newExp.receipt_ref}
                      onChange={(e) => setNewExp({ ...newExp, receipt_ref: e.target.value })}
                      placeholder="N° Facture / Reçu"
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-xl border border-dashed text-xs font-bold cursor-pointer transition ${
                      expReceiptFile
                        ? 'border-emerald-400 bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300'
                        : !isAgent
                          ? 'border-amber-400 bg-amber-50/70 text-amber-900 dark:bg-amber-950/30 dark:text-amber-200'
                          : 'border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                    }`}>
                      <Upload className="w-3.5 h-3.5" />
                      {expReceiptFile
                        ? `Facture jointe : ${expReceiptFile.name}`
                        : isAgent
                          ? 'Joindre Facture PDF / Photo (optionnel)'
                          : 'Joindre Facture / Reçu Officiel (PDF ou Photo) * Obligatoire'}
                      <input
                        type="file"
                        accept=".pdf,image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => setExpReceiptFile(e.target.files?.[0] || null)}
                      />
                    </label>
                    <button
                      type="submit"
                      disabled={saving}
                      className="rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-white text-xs font-bold px-4 py-1.5 disabled:opacity-50"
                    >
                      {saving ? 'Envoi...' : '+ Enregistrer la dépense'}
                    </button>
                  </div>
                </form>
              </div>

              {/* Photo Gallery */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <div className="font-bold text-xs uppercase text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <Camera className="w-4 h-4" /> Galerie Photos Officielle ({activity.photos.length})
                </div>
                <div className="flex flex-wrap gap-2">
                  <input
                    value={photoCaption}
                    onChange={(e) => setPhotoCaption(e.target.value)}
                    placeholder="Légende photo (optionnel)"
                    className="flex-1 min-w-[180px] rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-1.5 text-xs"
                  />
                  <label className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0c2340] text-xs font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" /> {uploadingPhoto ? 'Upload...' : 'Ajouter Photo'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      disabled={uploadingPhoto}
                      onChange={(e) => {
                        const f = e.target.files?.[0];
                        if (f) void handleUploadPhoto(f);
                      }}
                    />
                  </label>
                </div>

                {activity.photos.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {activity.photos.map((ph) => (
                      <div key={ph.id} className="relative group rounded-xl overflow-hidden border border-slate-200 dark:border-slate-700">
                        <img src={ph.url} alt={ph.caption || 'Photo'} className="w-full h-28 object-cover" />
                        {ph.caption && (
                          <div className="px-2 py-1 text-[10px] truncate bg-white dark:bg-slate-900">{ph.caption}</div>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleDeletePhoto(ph.id)}
                          className="absolute top-1.5 right-1.5 p-1 rounded-lg bg-rose-600 text-white opacity-0 group-hover:opacity-100 transition"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Supports Multimédias : Présentations PDF/PPT & Liens Vidéo (§4.4 & §5.3) */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
                <div className="font-bold text-xs uppercase text-slate-600 dark:text-slate-300 flex items-center gap-1.5">
                  <FileText className="w-4 h-4 text-sky-600" />
                  Supports Intervenants (PDF / PPT) &amp; Liens Vidéo ({(activity.media_docs || []).length})
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <select
                    value={docKind}
                    onChange={(e) => setDocKind(e.target.value as 'document' | 'video_link')}
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs font-bold"
                  >
                    <option value="document">Document PDF / PPT / Word</option>
                    <option value="video_link">Lien Vidéo (YouTube / Drive)</option>
                  </select>
                  <input
                    value={docTitle}
                    onChange={(e) => setDocTitle(e.target.value)}
                    placeholder="Titre du support..."
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                  />
                  {docKind === 'video_link' ? (
                    <input
                      value={docVideoUrl}
                      onChange={(e) => setDocVideoUrl(e.target.value)}
                      placeholder="https://youtube.com/..."
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                    />
                  ) : (
                    <input
                      type="file"
                      accept=".pdf,.ppt,.pptx,.doc,.docx"
                      onChange={(e) => setDocFile(e.target.files?.[0] || null)}
                      className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-[11px]"
                    />
                  )}
                  <button
                    type="button"
                    disabled={uploadingDoc}
                    onClick={() => void handleAddMediaDoc()}
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-amber-300 text-xs font-extrabold py-2 disabled:opacity-50"
                  >
                    <Upload className="w-3.5 h-3.5" /> {uploadingDoc ? 'Ajout...' : 'Ajouter Support'}
                  </button>
                </div>

                {(activity.media_docs || []).length > 0 && (
                  <div className="space-y-1.5">
                    {(activity.media_docs || []).map((d) => (
                      <div key={d.id} className="flex items-center justify-between gap-2 bg-slate-50 dark:bg-slate-800/60 px-3 py-2 rounded-xl text-xs">
                        <a href={d.url} target="_blank" rel="noreferrer" className="font-bold text-[#0c2340] dark:text-amber-300 hover:underline flex items-center gap-1.5 truncate">
                          <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          <span className="truncate">{d.title}</span>
                          <span className="text-[10px] font-normal text-slate-500">({d.kind === 'video_link' ? 'Vidéo' : (d.file_name || 'Document')})</span>
                        </a>
                        <button
                          type="button"
                          onClick={() => void handleDeleteMediaDoc(d.id)}
                          className="p-1 text-rose-500 hover:bg-rose-50 rounded-lg shrink-0"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB CLOTURE: PHASE 2 DEROULEMENT + PHASE 3 CLOTURE, RAPPORT PDF & ARCHIVAGE */}
          {tab === 'cloture' && (
            <div className="space-y-5">
              {/* Phase 2 Live Checklist */}
              <div className="rounded-xl border border-sky-200 dark:border-sky-900/60 bg-sky-50/50 dark:bg-sky-950/20 p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-sky-900 dark:text-sky-300">
                    Phase 2 — Suivi du Déroulement &amp; Incidents
                  </div>
                  <button
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSavePhase2()}
                    className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold disabled:opacity-50"
                  >
                    Enregistrer Phase 2
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {([
                    ['accueil', 'Accueil & Enregistrement'],
                    ['ouverture', 'Allocutions d’ouverture'],
                    ['interventions', 'Interventions & Conférences'],
                    ['ateliers', 'Ateliers & Panels'],
                    ['qa', 'Questions-Réponses'],
                    ['cloture', 'Clôture officielle'],
                  ] as [keyof Phase2Checklist, string][]).map(([key, label]) => (
                    <label
                      key={key}
                      className={`flex items-center gap-2 p-2.5 rounded-xl border text-xs font-semibold cursor-pointer ${
                        phase2Checklist[key]
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-300 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={phase2Checklist[key]}
                        onChange={(e) => setPhase2Checklist((prev) => ({ ...prev, [key]: e.target.checked }))}
                        className="accent-emerald-600 w-4 h-4"
                      />
                      <span>{label}</span>
                    </label>
                  ))}
                </div>
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Incidents / Ajustements logistiques signalés pendant l’événement
                  </label>
                  <textarea
                    rows={2}
                    value={phase2Incidents}
                    onChange={(e) => setPhase2Incidents(e.target.value)}
                    placeholder="Aucun incident, ou préciser retard intervenant, ajustement technique..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              {/* Phase 3 Official Closure & Archiving */}
              <div className="rounded-xl border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50/40 dark:bg-emerald-950/20 p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider text-emerald-900 dark:text-emerald-300">
                      Phase 3 — Fiche de Clôture, Rapport Post-Événement &amp; Archivage Numérique
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Ces informations alimentent automatiquement le Rapport Post-Événement Officiel (PDF 9 sections) et les Archives du Club.
                    </p>
                  </div>
                  {isArchived && (
                    <span className="px-2.5 py-1 rounded-full bg-emerald-600 text-white text-[10px] font-extrabold uppercase">
                      ✓ Archivé officiellement
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Date effective de réalisation</label>
                    <input
                      type="date"
                      value={phase3Bilan.actual_date}
                      onChange={(e) => setPhase3Bilan((p) => ({ ...p, actual_date: e.target.value }))}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Nombre réel de participants</label>
                    <input
                      type="number"
                      min={0}
                      value={phase3Bilan.actual_participants}
                      onChange={(e) => setPhase3Bilan((p) => ({ ...p, actual_participants: Number(e.target.value) }))}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Note d’évaluation globale (/5)</label>
                    <input
                      type="number"
                      min={0}
                      max={5}
                      step={0.5}
                      value={phase3Bilan.evaluation_score}
                      onChange={(e) => setPhase3Bilan((p) => ({ ...p, evaluation_score: Number(e.target.value) }))}
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Résultats obtenus &amp; Impact réel</label>
                    <textarea
                      rows={2}
                      value={phase3Bilan.results_obtained}
                      onChange={(e) => setPhase3Bilan((p) => ({ ...p, results_obtained: e.target.value }))}
                      placeholder="Retombées pédagogiques, conventions, participation, visibilité médiatique..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Difficultés rencontrées</label>
                      <textarea
                        rows={2}
                        value={phase3Bilan.difficulties}
                        onChange={(e) => setPhase3Bilan((p) => ({ ...p, difficulties: e.target.value }))}
                        placeholder="Contraintes logistiques, délais, financement..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold text-slate-600 dark:text-slate-300 mb-1">Recommandations &amp; Perspectives</label>
                      <textarea
                        rows={2}
                        value={phase3Bilan.recommendations}
                        onChange={(e) => setPhase3Bilan((p) => ({ ...p, recommendations: e.target.value }))}
                        placeholder="Pistes d’amélioration pour la prochaine édition..."
                        className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-emerald-200/70 dark:border-emerald-900/50">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void openAuthPdf(`${apiPrefix}/${activity.id}/post-report-pdf`, 'Rapport Post-Evenement')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0c2340] hover:bg-[#163366] text-amber-300 text-xs font-extrabold transition"
                    >
                      <Download className="w-3.5 h-3.5" /> Rapport PDF
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDownloadWordReport()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold transition"
                      title="Exporter le Rapport Post-Événement au format Word éditable (.doc)"
                    >
                      <FileText className="w-3.5 h-3.5" /> Rapport Word (.doc)
                    </button>
                    <button
                      type="button"
                      disabled={sendingSurvey}
                      onClick={() => void handleSendSatisfactionSurvey()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0c2340] text-xs font-extrabold transition disabled:opacity-50"
                      title="Envoyer le questionnaire de satisfaction 5★ par e-mail aux participants"
                    >
                      <Mail className="w-3.5 h-3.5" /> {sendingSurvey ? 'Envoi...' : 'Questionnaire Satisfaction'}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSavePhase3(false)}
                      className="px-4 py-2 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-50 disabled:opacity-50"
                    >
                      Enregistrer le Bilan
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleSavePhase3(true)}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold disabled:opacity-50"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> {isArchived ? 'Mettre à jour l’Archive' : 'Clôturer & Archiver le Dossier'}
                    </button>
                  </div>
                </div>
              </div>

              {/* Assistant IA Communication & Synthèse (Cahier des Charges §7.5) */}
              <div className="rounded-2xl border border-indigo-200 dark:border-indigo-900/60 bg-gradient-to-br from-indigo-50/70 to-white dark:from-indigo-950/30 dark:to-slate-900 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-extrabold uppercase tracking-wider text-indigo-900 dark:text-indigo-300 flex items-center gap-1.5">
                      <Sparkles className="w-4 h-4 text-amber-500" /> Assistant IA — Communication &amp; Synthèse (§7.5)
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Générez en 1 clic un communiqué de presse, une synthèse de rapport, une analyse des feedbacks ou un post réseaux sociaux.
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 'press_release' as const, label: '📰 Communiqué de Presse' },
                    { id: 'report_summary' as const, label: '📋 Synthèse Rapport' },
                    { id: 'feedback_synthesis' as const, label: '⭐ Synthèse Feedbacks' },
                    { id: 'social_post' as const, label: '📱 Post LinkedIn / Insta' },
                  ].map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={aiLoading}
                      onClick={() => void handleAiGenerate(opt.id)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition disabled:opacity-50 ${
                        aiMode === opt.id && aiOutput
                          ? 'bg-indigo-600 text-white shadow-xs'
                          : 'bg-white dark:bg-slate-800 border border-indigo-200 dark:border-indigo-800 text-indigo-900 dark:text-indigo-200 hover:bg-indigo-50'
                      }`}
                    >
                      {aiLoading && aiMode === opt.id ? 'Génération...' : opt.label}
                    </button>
                  ))}
                </div>
                {aiOutput && (
                  <div className="space-y-2">
                    <textarea
                      rows={6}
                      value={aiOutput}
                      onChange={(e) => setAiOutput(e.target.value)}
                      className="w-full rounded-xl border border-indigo-200 dark:border-indigo-800 bg-white dark:bg-slate-950 p-3 text-xs leading-relaxed"
                    />
                    <div className="flex justify-end">
                      <button
                        type="button"
                        onClick={() => {
                          void navigator.clipboard.writeText(aiOutput);
                          toast.success('Texte copié dans le presse-papiers !');
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-[#0c2340] text-amber-300 text-xs font-bold"
                      >
                        <Copy className="w-3.5 h-3.5" /> Copier le texte
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Decision & Validation Audit Timeline (Cahier des Charges §3.5) */}
              {(activity.status_history || []).length > 0 && (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2.5">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-slate-600 dark:text-slate-300">
                    Historique Horodaté des Décisions &amp; Traçabilité ({(activity.status_history || []).length})
                  </div>
                  <div className="space-y-2">
                    {(activity.status_history || []).map((h, i) => (
                      <div key={i} className="flex items-start justify-between gap-3 text-xs border-l-2 border-[#0c2340] dark:border-amber-400 pl-3 py-0.5">
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">{h.label}</div>
                          <div className="text-[11px] text-slate-500">
                            Par <strong>{h.by}</strong>{h.note ? ` — « ${h.note} »` : ''}
                          </div>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400 shrink-0">
                          {new Date(h.at).toLocaleString('fr-FR')}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Fullscreen Kiosk Mode — "Mode Accueil Amphi" (Live Counter + Giant QR + Walk-in) */}
      {kioskMode && (
        <div className="fixed inset-0 z-[10000] bg-[#0B1F3F] text-white flex flex-col items-center justify-center p-6 overflow-y-auto">
          <button
            type="button"
            onClick={() => setKioskMode(false)}
            className="fixed top-5 right-5 inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-extrabold border border-white/25"
          >
            <X className="w-4 h-4" /> Quitter Mode Amphi
          </button>

          <div className="max-w-3xl w-full text-center space-y-6">
            <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-400/20 border border-amber-400/40 text-amber-300 text-xs font-extrabold uppercase tracking-wider">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
              {activity.club_name} · Accueil En Direct · {activity.location}
            </div>

            <h2 className="text-2xl sm:text-4xl font-black leading-tight">{activity.title}</h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center bg-white/5 border border-white/15 rounded-3xl p-6 sm:p-8">
              <div className="flex flex-col items-center space-y-3">
                <div className="p-4 bg-white rounded-2xl border-4 border-amber-400 shadow-2xl">
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=320x320&data=${encodeURIComponent(checkinUrl)}`}
                    alt="QR Code Géant"
                    className="w-60 h-60 sm:w-72 sm:h-72"
                  />
                </div>
                <p className="text-xs text-slate-300 font-semibold">
                  Scannez avec votre téléphone pour pointer votre présence &amp; recevoir votre Attestation PDF
                </p>
              </div>

              <div className="space-y-5 text-left">
                <div className="rounded-2xl bg-emerald-500/20 border border-emerald-400/40 p-5 text-center">
                  <div className="text-xs font-bold uppercase tracking-wider text-emerald-200">Présents Pointés (En Direct)</div>
                  <div className="text-5xl sm:text-6xl font-black text-white mt-1 tabular-nums">{activity.attendees.length}</div>
                  <div className="text-[11px] text-emerald-200/80 mt-1">Actualisation automatique toutes les 5 secondes</div>
                </div>

                <form onSubmit={(e) => void handleAddManualAttendee(e)} className="rounded-2xl bg-white/10 border border-white/15 p-4 space-y-2.5">
                  <div className="text-xs font-extrabold uppercase text-amber-300">Pointage Rapide (sans téléphone)</div>
                  <input
                    required
                    value={manualAtt.full_name}
                    onChange={(e) => setManualAtt({ ...manualAtt, full_name: e.target.value })}
                    placeholder="Nom & Prénom *"
                    className="w-full rounded-xl bg-white text-slate-900 px-3 py-2 text-xs font-semibold"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={manualAtt.cne_or_cin}
                      onChange={(e) => setManualAtt({ ...manualAtt, cne_or_cin: e.target.value })}
                      placeholder="CNE / CIN"
                      className="rounded-xl bg-white text-slate-900 px-3 py-2 text-xs"
                    />
                    <input
                      value={manualAtt.filiere_or_org}
                      onChange={(e) => setManualAtt({ ...manualAtt, filiere_or_org: e.target.value })}
                      placeholder="Filière / Org"
                      className="rounded-xl bg-white text-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={addingManual}
                    className="w-full py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0B1F3F] text-xs font-extrabold disabled:opacity-50"
                  >
                    {addingManual ? 'Enregistrement...' : '+ Enregistrer le Participant'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
      {showCameraScanner && (
        <QrCameraScannerModal
          onScan={handleScanTicketCode}
          onClose={() => setShowCameraScanner(false)}
        />
      )}
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
