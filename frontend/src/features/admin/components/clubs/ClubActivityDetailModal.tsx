import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Award, Camera, CheckCircle2, ClipboardList, Copy, DollarSign, Download,
  ExternalLink, FileText, Image as ImageIcon, Lock, Mail, Maximize2, Plus, Printer, QrCode, Share2, ShieldCheck,
  Trash2, Upload, UserPlus, Users, X, XCircle,
} from 'lucide-react';
import api from '@shared/lib/api';
import { toast } from 'sonner';
import { ClubActivity, ClubLogistics, ExternalGuest, Phase2Checklist, Phase3Bilan } from './ClubTypes';
import { openPdfBlobSafe } from './openPdfBlobSafe';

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
  const [objectives, setObjectives] = useState(activity.objectives || '');
  const [supervisorName, setSupervisorName] = useState(activity.supervisor_name || '');
  const [targetAudience, setTargetAudience] = useState(activity.target_audience || '');
  const [durationLabel, setDurationLabel] = useState(activity.duration_label || '');
  const [expectedImpact, setExpectedImpact] = useState(activity.expected_impact || '');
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
  const [newSpeaker, setNewSpeaker] = useState({ name: '', role: '', organization: '', email: '' });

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

  // Auto-refresh attendee counter every 5s when Fullscreen Kiosk Mode ("Mode Accueil Amphi") is open
  useEffect(() => {
    if (!kioskMode) return;
    const t = window.setInterval(() => {
      void onRefresh();
    }, 5000);
    return () => window.clearInterval(t);
  }, [kioskMode, onRefresh]);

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
        objectives,
        supervisor_name: supervisorName,
        target_audience: targetAudience,
        duration_label: durationLabel,
        expected_impact: expectedImpact,
        program_schedule: programSchedule,
        participants_count: participantsCount,
        external_guests_count: externalGuestsCount,
        speakers,
      };
      if (isAgent) {
        payload.status = status;
        payload.admin_note = adminNote;
      }
      await api.patch(`${apiPrefix}/${activity.id}`, payload);
      toast.success('Fiche Phase 1 (Avant) et intervenants mis à jour.');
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
              <>
                {(speakers.length + activity.attendees.length) > 0 && (
                  <button
                    type="button"
                    disabled={downloadingBatch !== null}
                    onClick={() => void openAuthPdf(`${apiPrefix}/${activity.id}/certificates-batch-pdf?scope=all`, 'Lot Certificats PDF', 'all')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-white text-xs font-extrabold transition disabled:opacity-50"
                    title="Réunir tous les certificats (Intervenants + Participants QR) dans un seul PDF prêt à imprimer par lots"
                  >
                    <Printer className="w-3.5 h-3.5" />
                    {downloadingBatch === 'all' ? 'Génération...' : `Lot PDF (${speakers.length + activity.attendees.length})`}
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => void openAuthPdf(`${apiPrefix}/${activity.id}/post-report-pdf`, 'Rapport Post-Evenement')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-sky-500 hover:bg-sky-400 text-white text-xs font-extrabold transition"
                  title="Générer le Rapport Post-Événement Officiel PDF (9 sections)"
                >
                  <Award className="w-3.5 h-3.5" /> Rapport PDF
                </button>
                <button
                  type="button"
                  onClick={() => void openAuthPdf(`${apiPrefix}/${activity.id}/authorization-pdf`, 'Autorisation')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0c2340] text-xs font-extrabold transition"
                >
                  <FileText className="w-3.5 h-3.5" /> Autorisation PDF
                </button>
              </>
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
            <button
              type="button"
              disabled={duplicating}
              onClick={() => void handleDuplicateActivity()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-bold border border-white/20 transition disabled:opacity-50"
              title="Créer une nouvelle édition pré-remplie à partir de cette activité"
            >
              <Copy className="w-3.5 h-3.5 text-amber-300" /> {duplicating ? '...' : 'Dupliquer'}
            </button>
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

        {/* Sub-tabs */}
        <div className="flex overflow-x-auto border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950/50 px-3 pt-2 gap-1">
          {[
            { id: 'bilan' as ModalTab, label: '1. Fiche & Intervenants', icon: Users, locked: false },
            { id: 'logistics' as ModalTab, label: '1. Logistique & Com', icon: ClipboardList, locked: false },
            { id: 'poster' as ModalTab, label: '1. Affiche & Charte', icon: ImageIcon, locked: false },
            { id: 'qr' as ModalTab, label: `2. QR & Déroulement (${activity.checked_in_count})`, icon: QrCode, locked: !isApprovedOrCompleted },
            { id: 'cloture' as ModalTab, label: isArchived ? '3. Clôture (Archivé ✓)' : '3. Clôture & Rapport', icon: Award, locked: !isApprovedOrCompleted },
            { id: 'finance' as ModalTab, label: `3. Dépenses & Photos (${activity.photos_count})`, icon: DollarSign, locked: !isApprovedOrCompleted },
          ].map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => tryOpenTab(t.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-t-xl border-b-2 whitespace-nowrap transition ${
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

        {/* Content */}
        <div className="p-5 overflow-y-auto flex-1 space-y-5">
          {/* Validation Gate Banner when not yet approved */}
          {!isApprovedOrCompleted && (
            <div className={`rounded-2xl border-2 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              activity.status === 'rejected'
                ? 'bg-rose-50 dark:bg-rose-950/30 border-rose-300 dark:border-rose-800'
                : 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700'
            }`}>
              <div className="space-y-0.5">
                <div className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5 text-slate-900 dark:text-white">
                  <Lock className="w-4 h-4 text-amber-600 shrink-0" />
                  {activity.status === 'rejected'
                    ? 'Demande d’activité refusée — Phases 2 & 3 verrouillées'
                    : 'Étape 1 (Avant) : En attente de validation de l’Agent Communication'}
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  {activity.status === 'rejected'
                    ? 'Cet événement n’a pas été autorisé. Aucun QR de pointage ni document officiel ne peut être généré.'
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
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Statut de l’activité</label>
                  <select
                    disabled={!isAgent}
                    value={status}
                    onChange={(e) => setStatus(e.target.value as ClubActivity['status'])}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-semibold disabled:opacity-60"
                  >
                    <option value="pending">En attente validation</option>
                    <option value="changes_requested">En attente de complément</option>
                    <option value="approved">Approuvée / Autorisée</option>
                    <option value="completed">Réalisée (Clôturée)</option>
                    <option value="rejected">Refusée</option>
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

              {/* Phase 1 Fiche détaillée (Google Form + Cahier des Charges) */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-4 space-y-3">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#0c2340] dark:text-amber-300">
                  Phase 1 — Fiche Descriptive &amp; Pédagogique
                </div>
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
                        {sp.email && <span className="text-sky-600 dark:text-sky-400"> · {sp.email}</span>}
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
                      setNewSpeaker({ name: '', role: '', organization: '', email: '' });
                    }}
                    className="inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold px-3 py-1.5"
                  >
                    <Plus className="w-3.5 h-3.5" /> Ajouter
                  </button>
                </div>
              </div>

              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveBilan()}
                  className="px-5 py-2.5 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-white text-xs font-bold disabled:opacity-50"
                >
                  {saving ? 'Sauvegarde...' : 'Enregistrer le Bilan'}
                </button>
              </div>
            </div>
          )}

          {/* TAB 2: LOGISTIQUE & SÉCURITÉ PORTAIL */}
          {tab === 'logistics' && (
            <div className="space-y-4">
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
                          Boolean(logistics[k])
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
                </div>
              </div>

              <div className="md:col-span-2 space-y-3">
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
                  <button
                    type="button"
                    onClick={() => void openAuthPdf(`${apiPrefix}/${activity.id}/post-report-pdf`, 'Rapport Post-Evenement')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0c2340] hover:bg-[#163366] text-amber-300 text-xs font-extrabold transition"
                  >
                    <Download className="w-3.5 h-3.5" /> Télécharger Rapport Post-Événement (PDF)
                  </button>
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
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalContent, document.body) : modalContent;
};
