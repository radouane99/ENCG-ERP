import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  ArrowRightLeft, Award, Calendar, CheckCircle2, ClipboardList, Download, ExternalLink, FileText, Image as ImageIcon, MapPin,
  MessageSquare, Package, Palette, Plus, QrCode, RefreshCw, Send, ShieldCheck, Sparkles, Stamp, Trash2,
  Trophy, Upload, UserCheck, UserPlus, Users, Wallet, X,
} from 'lucide-react';
import api from '@shared/lib/api';
import { toast } from 'sonner';
import { ClubActivityDetailModal } from '@features/admin/components/clubs/ClubActivityDetailModal';
import { ClubSelect } from '@features/admin/components/clubs/ClubSelect';
import { openPdfBlobSafe } from '@features/admin/components/clubs/openPdfBlobSafe';
import { ClubAnnualProgramTab } from '../components/ClubAnnualProgramTab';
import {
  CLUB_GENRES,
  type CampusRoom, type ClubActivity, type ClubAnnualProgram, type ClubApplication, type ClubBureauMember,
  type ClubCreationRequest, type ClubEquipmentItem, type ClubMessageThread,
  type ClubPassationRequest, type ClubStat,
} from '@features/admin/components/clubs/ClubTypes';

interface MyClubPayload {
  is_president: boolean;
  is_vice_president?: boolean;
  bureau_role?: 'president' | 'vice_president' | 'bureau_member' | null;
  bureau_role_label?: string;
  club?: ClubStat;
  activities?: ClubActivity[];
  applications?: ClubApplication[];
  threads?: ClubMessageThread[];
  equipment?: ClubEquipmentItem[];
  my_creation_requests?: ClubCreationRequest[];
  passation_requests?: ClubPassationRequest[];
  annual_programs?: ClubAnnualProgram[];
  campus_rooms?: CampusRoom[];
  available_clubs?: Array<{ id: number; name: string; category?: string; founded_year?: string }>;
  student_profile?: { name?: string; email?: string; phone?: string; cin?: string };
}

const BUREAU_ROLES = [
  { key: 'vice_president', label: 'Vice-Président(e) (Suppléant officiel)' },
  { key: 'secretary_general', label: 'Secrétaire Général(e)' },
  { key: 'treasurer', label: 'Trésorier(e)' },
  { key: 'community_manager', label: 'Community Manager / Resp. Com' },
  { key: 'sponsoring_lead', label: 'Resp. Sponsoring & Partenariats' },
  { key: 'events_lead', label: 'Resp. Événementiel & Logistique' },
];

const CERT_PRESETS = [
  { id: 'royal_fassi', label: 'Royal Fassi', primary: '#0c2340', accent: '#c59b27' },
  { id: 'emeraude', label: 'Émeraude Impériale', primary: '#064e3b', accent: '#d4a017' },
  { id: 'bordeaux', label: 'Bordeaux Prestige', primary: '#581c2c', accent: '#d4a017' },
  { id: 'saphir', label: 'Saphir Moderne', primary: '#1e3a8a', accent: '#0284c7' },
  { id: 'obsidienne', label: 'Obsidienne & Or', primary: '#111827', accent: '#eab308' },
];

const ACTIVITY_STATUS_META: Record<
  ClubActivity['status'],
  { label: string; badgeCls: string; dotCls: string; borderCls: string }
> = {
  draft: {
    label: 'Brouillon',
    badgeCls: 'bg-slate-100 text-slate-700 border border-slate-300 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700',
    dotCls: 'bg-slate-400',
    borderCls: 'border-t-4 border-t-slate-400',
  },
  pending: {
    label: 'En attente de validation',
    badgeCls: 'bg-amber-100 text-amber-900 border border-amber-300 dark:bg-amber-950/60 dark:text-amber-200 dark:border-amber-700',
    dotCls: 'bg-amber-500 animate-pulse',
    borderCls: 'border-t-4 border-t-amber-400',
  },
  under_review: {
    label: 'En cours d’examen',
    badgeCls: 'bg-indigo-100 text-indigo-900 border border-indigo-300 dark:bg-indigo-950/60 dark:text-indigo-200 dark:border-indigo-700',
    dotCls: 'bg-indigo-500 animate-pulse',
    borderCls: 'border-t-4 border-t-indigo-400',
  },
  changes_requested: {
    label: 'Complément demandé',
    badgeCls: 'bg-orange-100 text-orange-900 border border-orange-300 dark:bg-orange-950/60 dark:text-orange-200 dark:border-orange-700',
    dotCls: 'bg-orange-500 animate-pulse',
    borderCls: 'border-t-4 border-t-orange-400',
  },
  approved: {
    label: 'Approuvée / Autorisée ✓',
    badgeCls: 'bg-sky-100 text-sky-900 border border-sky-300 dark:bg-sky-950/60 dark:text-sky-200 dark:border-sky-700',
    dotCls: 'bg-sky-500',
    borderCls: 'border-t-4 border-t-sky-500',
  },
  completed: {
    label: 'Réalisée (Clôturée) ✓',
    badgeCls: 'bg-emerald-100 text-emerald-900 border border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-200 dark:border-emerald-700',
    dotCls: 'bg-emerald-500',
    borderCls: 'border-t-4 border-t-emerald-500',
  },
  cancelled: {
    label: 'Annulée',
    badgeCls: 'bg-slate-200 text-slate-700 border border-slate-300 dark:bg-slate-800 dark:text-slate-400 dark:border-slate-700',
    dotCls: 'bg-slate-500',
    borderCls: 'border-t-4 border-t-slate-400',
  },
  rejected: {
    label: 'Refusée ✕',
    badgeCls: 'bg-rose-100 text-rose-900 border border-rose-300 dark:bg-rose-950/60 dark:text-rose-200 dark:border-rose-700',
    dotCls: 'bg-rose-500',
    borderCls: 'border-t-4 border-t-rose-500',
  },
};

export const StudentMyClubBureauPage: React.FC = () => {
  const [data, setData] = useState<MyClubPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastSyncAt, setLastSyncAt] = useState<string>('');
  const [tab, setTab] = useState<'activities' | 'annual_program' | 'messages' | 'bureau' | 'design' | 'passation' | 'applications'>('activities');
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);
  const [showNewAct, setShowNewAct] = useState(false);
  const [saving, setSaving] = useState(false);
  const [uploadingStamp, setUploadingStamp] = useState(false);
  const [replyBodies, setReplyBodies] = useState<Record<string, string>>({});
  const [newMsgForm, setNewMsgForm] = useState({ subject: '', body: '', priority: 'normal' as 'normal' | 'urgent' });
  const [sendingNewMsg, setSendingNewMsg] = useState(false);
  const [formAnswers, setFormAnswers] = useState<Record<string, Record<string, string>>>({});
  const [certTheme, setCertTheme] = useState({
    preset: 'royal_fassi',
    primary_color: '#0c2340',
    accent_color: '#c59b27',
    border_style: 'zellige_royal' as 'zellige_royal' | 'zellige_classic' | 'minimal_modern',
    custom_footer: '',
  });

  // Bureau Editor (for President only)
  const [bureauList, setBureauList] = useState<ClubBureauMember[]>([]);
  const [newMember, setNewMember] = useState<ClubBureauMember>({
    role_key: BUREAU_ROLES[0].key,
    role_label: BUREAU_ROLES[0].label,
    name: '',
    email: '',
    phone: '',
  });

  // Passation de Pouvoir (Fin d'année / Diplômation du Président)
  const [passationForm, setPassationForm] = useState({
    new_academic_year: `${new Date().getFullYear() + 1}-${new Date().getFullYear() + 2}`,
    reason: 'Diplômation du Président sortant (5A) / Fin de mandat',
    new_president_name: '',
    new_president_email: '',
    new_president_phone: '',
    handover_notes: '',
  });
  const [passationBureau, setPassationBureau] = useState<ClubBureauMember[]>([]);
  const [newPassMember, setNewPassMember] = useState<ClubBureauMember>({
    role_key: BUREAU_ROLES[0].key,
    role_label: BUREAU_ROLES[0].label,
    name: '',
    email: '',
    phone: '',
  });

  // Club Creation / Renewal Request (for any student — ENCGF Official Form 2026/2027)
  const [createClubForm, setCreateClubForm] = useState({
    request_type: 'creation' as 'creation' | 'renewal',
    club_id: '' as string,
    name: '',
    domiciled_at_encgf: true,
    genre: CLUB_GENRES[0],
    slogan: '',
    description: '',
    creation_date: new Date().toISOString().slice(0, 10),
    objectives: '',
    submitted_by_name: '',
    cin_number: '',
    phone: '',
    academic_email: '',
  });
  const [cinCopyFile, setCinCopyFile] = useState<File | null>(null);
  const [membersListFile, setMembersListFile] = useState<File | null>(null);

  const [actForm, setActForm] = useState({
    title: '',
    theme: '',
    type: 'Professionnelle',
    custom_type: '',
    objectives: '',
    description: '',
    has_sponsors: false,
    sponsors: '',
    supervisor_name: '',
    event_date: new Date().toISOString().slice(0, 10),
    start_time: '14:00',
    end_time: '18:00',
    duration_label: 'Demi-journée (4h)',
    target_audience: 'Étudiants ENCG Fès',
    expected_impact: '',
    location: 'Amphithéâtre A',
    external_location: '',
    expected_participants: 100,
    estimated_budget_dh: 3000,
  });
  const [actSpeakers, setActSpeakers] = useState<Array<{ name: string; role: string; country: string; organization: string }>>([]);
  const [draftSpeaker, setDraftSpeaker] = useState({ name: '', role: '', country: 'Maroc', organization: '' });
  const [actPosterFile, setActPosterFile] = useState<File | null>(null);
  const [actProgramFile, setActProgramFile] = useState<File | null>(null);
  const [actLogistics, setActLogistics] = useState({
    sono: false,
    projector: false,
    podium: false,
    banners: false,
    coffee_break: false,
    visio: false,
    transport_hosting: false,
    photo_video_coverage: false,
    comm_poster: false,
    comm_social_media: false,
    comm_press_release: false,
    comm_invitation: false,
    comm_media_coverage: false,
    micros_count: 0,
    tables_count: 0,
    chairs_count: 0,
    notes: '',
  });
  const [draftRestored, setDraftRestored] = useState(false);

  // Auto-restore draft from localStorage once on mount
  useEffect(() => {
    try {
      const raw = localStorage.getItem('encg_club_new_act_draft_v1');
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed?.actForm && (parsed.actForm.title || parsed.actForm.theme || parsed.actForm.description)) {
        setActForm((prev) => ({ ...prev, ...parsed.actForm }));
        if (Array.isArray(parsed.actSpeakers)) setActSpeakers(parsed.actSpeakers);
        if (parsed.actLogistics) setActLogistics((prev) => ({ ...prev, ...parsed.actLogistics }));
        setDraftRestored(true);
      }
    } catch {
      // Ignore malformed draft
    }
  }, []);

  // Auto-save draft whenever form changes while modal is open
  useEffect(() => {
    if (!showNewAct) return;
    try {
      if (actForm.title || actForm.theme || actForm.description || actForm.objectives) {
        localStorage.setItem(
          'encg_club_new_act_draft_v1',
          JSON.stringify({ actForm, actSpeakers, actLogistics })
        );
      }
    } catch {
      // Ignore storage quota errors
    }
  }, [showNewAct, actForm, actSpeakers, actLogistics]);

  const loadMyClub = useCallback(async (silent = false) => {
    try {
      const res = await api.get('/student/clubs/my-club');
      const payload = res.data?.data as MyClubPayload;
      setData(payload);
      setLastSyncAt(new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      if (payload?.club?.bureau) {
        setBureauList(payload.club.bureau);
      }
      if (payload?.club?.cert_theme) {
        setCertTheme({
          preset: payload.club.cert_theme.preset || 'royal_fassi',
          primary_color: payload.club.cert_theme.primary_color || '#0c2340',
          accent_color: payload.club.cert_theme.accent_color || '#c59b27',
          border_style: payload.club.cert_theme.border_style || 'zellige_royal',
          custom_footer: payload.club.cert_theme.custom_footer || '',
        });
      }
    } catch {
      if (!silent) {
        toast.error('Impossible de charger votre Espace Bureau de Club.', { id: 'my-club-load-err' });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMyClub(false);
    const onRealtime = () => {
      void loadMyClub(true);
    };
    window.addEventListener('encg:club-realtime-update', onRealtime);
    window.addEventListener('focus', onRealtime);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadMyClub(true);
      }
    }, 15000);
    return () => {
      window.removeEventListener('encg:club-realtime-update', onRealtime);
      window.removeEventListener('focus', onRealtime);
      window.clearInterval(interval);
    };
  }, [loadMyClub]);

  const handleSendNewMessageToAgent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMsgForm.subject.trim() || !newMsgForm.body.trim()) return;
    setSendingNewMsg(true);
    try {
      await api.post('/student/clubs/my-club/messages', newMsgForm);
      toast.success('Message envoyé au Service Communication !');
      setNewMsgForm({ subject: '', body: '', priority: 'normal' });
      await loadMyClub();
    } catch {
      toast.error('Impossible d’envoyer le message.');
    } finally {
      setSendingNewMsg(false);
    }
  };

  const handleRequestClubCreation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!cinCopyFile) {
      toast.error('Veuillez importer la copie de votre Carte d’Identité Nationale (PDF ou Image).');
      return;
    }
    if (!membersListFile) {
      toast.error('Veuillez importer la liste des membres régulièrement inscrits (PDF ou Word).');
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append('request_type', createClubForm.request_type);
      if (createClubForm.request_type === 'renewal' && createClubForm.club_id) {
        fd.append('club_id', createClubForm.club_id);
      }
      fd.append('name', createClubForm.name.trim());
      fd.append('domiciled_at_encgf', createClubForm.domiciled_at_encgf ? '1' : '0');
      fd.append('genre', createClubForm.genre);
      fd.append('slogan', createClubForm.slogan.trim());
      fd.append('description', createClubForm.description.trim());
      fd.append('creation_date', createClubForm.creation_date);
      fd.append('objectives', createClubForm.objectives.trim());
      fd.append('submitted_by_name', (createClubForm.submitted_by_name || data?.student_profile?.name || '').trim());
      fd.append('cin_number', (createClubForm.cin_number || data?.student_profile?.cin || '').trim());
      fd.append('phone', (createClubForm.phone || data?.student_profile?.phone || '').trim());
      fd.append('academic_email', (createClubForm.academic_email || data?.student_profile?.email || '').trim());
      fd.append('cin_copy', cinCopyFile);
      fd.append('members_list_file', membersListFile);

      await api.post('/student/clubs/creation-requests', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success(
        createClubForm.request_type === 'renewal'
          ? 'Demande de renouvellement transmise à l’Agent Communication !'
          : 'Demande de création transmise à l’Agent Communication pour approbation !'
      );
      setCreateClubForm({
        request_type: 'creation',
        club_id: '',
        name: '',
        domiciled_at_encgf: true,
        genre: CLUB_GENRES[0],
        slogan: '',
        description: '',
        creation_date: new Date().toISOString().slice(0, 10),
        objectives: '',
        submitted_by_name: '',
        cin_number: '',
        phone: '',
        academic_email: '',
      });
      setCinCopyFile(null);
      setMembersListFile(null);
      await loadMyClub();
    } catch {
      toast.error('Impossible d’envoyer votre dossier. Vérifiez les champs obligatoires et les pièces jointes.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCertTheme = async () => {
    setSaving(true);
    try {
      await api.put('/student/clubs/my-club/certificate-theme', certTheme);
      toast.success('Design Zellige & couleurs des certificats enregistrés !');
      await loadMyClub();
    } catch {
      toast.error('Impossible de sauvegarder le thème.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadStamp = async (file: File) => {
    setUploadingStamp(true);
    try {
      const fd = new FormData();
      fd.append('stamp', file);
      await api.post('/student/clubs/my-club/stamp', fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Cachet officiel du club enregistré ! Il apparaîtra sur tous vos certificats et autorisations.');
      await loadMyClub();
    } catch {
      toast.error('Échec upload cachet (PNG/JPG max 3 Mo).');
    } finally {
      setUploadingStamp(false);
    }
  };

  const handleSaveBureau = async () => {
    setSaving(true);
    try {
      await api.put('/student/clubs/my-club/bureau', { bureau: bureauList });
      toast.success('Bureau Exécutif enregistré ! Les membres nommés ont été notifiés.');
      await loadMyClub();
    } catch {
      toast.error('Seul le Président peut modifier le Bureau Exécutif.');
    } finally {
      setSaving(false);
    }
  };

  const handleCreateActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!data?.club) return;
    const isExternal = actForm.location === '__EXTERNAL__';
    const resolvedLocation = isExternal
      ? (actForm.external_location.trim() ? `Externe — ${actForm.external_location.trim()}` : '')
      : actForm.location;
    if (!resolvedLocation) {
      toast.error('Veuillez préciser le lieu exact de l’événement hors campus.');
      return;
    }
    const resolvedType = actForm.type === 'Autre'
      ? (actForm.custom_type.trim() || 'Autre')
      : actForm.type;
    const finalSpeakers = [...actSpeakers];
    if (draftSpeaker.name.trim()) {
      finalSpeakers.push({
        name: draftSpeaker.name.trim(),
        role: draftSpeaker.role.trim(),
        country: draftSpeaker.country.trim() || 'Maroc',
        organization: draftSpeaker.organization.trim(),
      });
    }
    setSaving(true);
    try {
      const createdRes = await api.post('/student/clubs/activities', {
        ...actForm,
        type: resolvedType,
        sponsors: actForm.has_sponsors ? actForm.sponsors.trim() : '',
        speakers: finalSpeakers,
        logistics: actLogistics,
        location: resolvedLocation,
        club_id: data.club.id,
      });
      const newActId = createdRes.data?.data?.id as string | undefined;

      if (newActId && actPosterFile) {
        try {
          const pfd = new FormData();
          pfd.append('poster', actPosterFile);
          await api.post(`/student/clubs/my-club/activities/${newActId}/poster`, pfd, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
        } catch {
          toast.warning('Activité créée, mais l’upload de l’affiche a échoué (vous pouvez la renvoyer dans la fiche).');
        }
      }

      if (newActId && actProgramFile) {
        try {
          const dfd = new FormData();
          dfd.append('title', 'Programme Prévisionnel Officiel');
          dfd.append('kind', 'document');
          dfd.append('file', actProgramFile);
          await api.post(`/student/clubs/my-club/activities/${newActId}/media-docs`, dfd, {
            headers: { 'Content-Type': 'multipart/form-data' },
          });
        } catch {
          toast.warning('Activité créée, mais l’upload du programme a échoué (vous pouvez le joindre dans la fiche).');
        }
      }

      toast.success('Demande complète transmise à l’Agent Communication !');
      setShowNewAct(false);
      setActForm((f) => ({
        ...f,
        title: '',
        theme: '',
        custom_type: '',
        objectives: '',
        description: '',
        has_sponsors: false,
        sponsors: '',
        supervisor_name: '',
        expected_impact: '',
        external_location: '',
      }));
      setActSpeakers([]);
      setDraftSpeaker({ name: '', role: '', country: 'Maroc', organization: '' });
      setActPosterFile(null);
      setActProgramFile(null);
      setActLogistics({
        sono: false, projector: false, podium: false, banners: false, coffee_break: false,
        visio: false, transport_hosting: false, photo_video_coverage: false,
        comm_poster: false, comm_social_media: false, comm_press_release: false,
        comm_invitation: false, comm_media_coverage: false,
        micros_count: 0, tables_count: 0, chairs_count: 0, notes: '',
      });
      setDraftRestored(false);
      try { localStorage.removeItem('encg_club_new_act_draft_v1'); } catch {}
      await loadMyClub();
    } catch {
      toast.error('Impossible d’envoyer la demande.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadPoster = async (activityId: string, file: File) => {
    try {
      const fd = new FormData();
      fd.append('poster', file);
      await api.post(`/student/clubs/my-club/activities/${activityId}/poster`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Affiche transmise pour validation !');
      await loadMyClub();
    } catch {
      toast.error('Échec upload affiche.');
    }
  };

  const handleReplyThread = async (thr: ClubMessageThread) => {
    const body = (replyBodies[thr.id] || '').trim();
    if (!body) return;
    setSaving(true);
    try {
      await api.post(`/student/clubs/my-club/messages/${thr.id}/reply`, {
        body,
        form_answers: formAnswers[thr.id] || thr.form_answers || {},
      });
      setReplyBodies((p) => ({ ...p, [thr.id]: '' }));
      toast.success('Réponse envoyée à l’Agent Communication !');
      await loadMyClub();
    } catch {
      toast.error('Échec d’envoi de la réponse.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center text-sm text-slate-500">
        <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Chargement de votre Espace Club...
      </div>
    );
  }

  // Non-bureau student view: Official ENCGF Club Creation OR Renewal Form (2026/2027)
  if (!data?.club) {
    const myReqs = data?.my_creation_requests || [];
    const availableClubs = data?.available_clubs || [];
    const defaultName = createClubForm.submitted_by_name || data?.student_profile?.name || '';
    const defaultEmail = createClubForm.academic_email || data?.student_profile?.email || '';
    const defaultPhone = createClubForm.phone || data?.student_profile?.phone || '';
    const defaultCin = createClubForm.cin_number || data?.student_profile?.cin || '';

    return (
      <div className="max-w-3xl mx-auto space-y-6 pb-10">
        <div className="rounded-3xl bg-gradient-to-r from-[#0c2340] to-[#163a69] text-white p-6 shadow-lg flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-400/20 text-amber-300 text-[11px] font-bold uppercase">
              <Sparkles className="w-3.5 h-3.5" /> Saison Para-Estudiantine 2026/2027 · ENCG Fès
            </span>
            <h1 className="text-xl font-extrabold mt-2">Demande de Création / Renouvellement d’un Club</h1>
            <p className="text-xs text-slate-300 mt-1">
              L’administration de l’ENCGF informe ses étudiants du lancement de la nouvelle saison d’activités para-estudiantines. Après validation de votre dossier par l’Agent Communication, vous serez désigné(e) officiellement <strong>Président(e) du Club</strong>.
            </p>
          </div>
          <a
            href="/clubs-encg"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 text-[#0c2340] text-xs font-extrabold shrink-0"
          >
            <ExternalLink className="w-3.5 h-3.5" /> Voir tous les Clubs
          </a>
        </div>

        <form onSubmit={handleRequestClubCreation} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-5 shadow-sm">
          {/* 1. Choix Création vs Renouvèlement */}
          <div>
            <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-2">
              Demande de *
            </label>
            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => setCreateClubForm({ ...createClubForm, request_type: 'creation', club_id: '' })}
                className={`p-3.5 rounded-2xl border-2 text-left transition ${
                  createClubForm.request_type === 'creation'
                    ? 'border-[#0c2340] bg-[#0c2340] text-white shadow-md'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 text-slate-700 dark:text-slate-200 hover:border-amber-400'
                }`}
              >
                <div className="font-extrabold text-sm">✨ Création d’un nouveau club</div>
                <div className={`text-[11px] mt-0.5 ${createClubForm.request_type === 'creation' ? 'text-amber-200' : 'text-slate-500'}`}>
                  Lancer un nouveau club étudiant à l’ENCGF
                </div>
              </button>
              <button
                type="button"
                onClick={() => setCreateClubForm({ ...createClubForm, request_type: 'renewal' })}
                className={`p-3.5 rounded-2xl border-2 text-left transition ${
                  createClubForm.request_type === 'renewal'
                    ? 'border-[#0c2340] bg-[#0c2340] text-white shadow-md'
                    : 'border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 text-slate-700 dark:text-slate-200 hover:border-amber-400'
                }`}
              >
                <div className="font-extrabold text-sm">🔄 Renouvèlement d’un club</div>
                <div className={`text-[11px] mt-0.5 ${createClubForm.request_type === 'renewal' ? 'text-amber-200' : 'text-slate-500'}`}>
                  Renouveler un club existant pour 2026/2027
                </div>
              </button>
            </div>
          </div>

          {/* 2. Identification du Club */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {createClubForm.request_type === 'renewal' && availableClubs.length > 0 && (
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1">Sélectionner le club existant à renouveler *</label>
                <ClubSelect
                  searchable
                  value={createClubForm.club_id}
                  onChange={(val) => {
                    const found = availableClubs.find((c) => String(c.id) === val);
                    setCreateClubForm({
                      ...createClubForm,
                      club_id: val,
                      name: found ? found.name : createClubForm.name,
                    });
                  }}
                  placeholder="Choisir un club accrédité ENCG Fès..."
                  options={availableClubs.map((c) => ({
                    value: String(c.id),
                    label: c.name,
                    badge: c.category || undefined,
                  }))}
                />
              </div>
            )}

            <div>
              <label className="block text-xs font-bold mb-1">Club dénommé *</label>
              <input
                required
                value={createClubForm.name}
                onChange={(e) => setCreateClubForm({ ...createClubForm, name: e.target.value })}
                placeholder="Ex: Club IA & Data ENCG Fès"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Domicilié à l’ENCGF ? *</label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setCreateClubForm({ ...createClubForm, domiciled_at_encgf: true })}
                  className={`py-2 rounded-xl border text-xs font-extrabold transition ${
                    createClubForm.domiciled_at_encgf
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600'
                  }`}
                >
                  Oui
                </button>
                <button
                  type="button"
                  onClick={() => setCreateClubForm({ ...createClubForm, domiciled_at_encgf: false })}
                  className={`py-2 rounded-xl border text-xs font-extrabold transition ${
                    !createClubForm.domiciled_at_encgf
                      ? 'bg-amber-600 text-white border-amber-600'
                      : 'bg-slate-50 dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600'
                  }`}
                >
                  Non
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Date de la création *</label>
              <input
                required
                type="date"
                value={createClubForm.creation_date}
                onChange={(e) => setCreateClubForm({ ...createClubForm, creation_date: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Catégorie / Domaine *</label>
              <ClubSelect
                value={createClubForm.genre}
                onChange={(val) => setCreateClubForm({ ...createClubForm, genre: val })}
                options={CLUB_GENRES.map((g) => ({ value: g, label: g }))}
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-bold mb-1">Vocation et missions du club *</label>
              <textarea
                required
                rows={3}
                value={createClubForm.description}
                onChange={(e) => setCreateClubForm({ ...createClubForm, description: e.target.value })}
                placeholder="Décrivez la vocation, les missions, les axes d’action et les activités envisagées pour les étudiants ENCG Fès..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
              />
            </div>
          </div>

          {/* 3. Demandeur (Futur Président) */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              Demande déposée par (Futur Président du Club)
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Nom et prénom *</label>
                <input
                  required
                  value={defaultName}
                  onChange={(e) => setCreateClubForm({ ...createClubForm, submitted_by_name: e.target.value })}
                  placeholder="Nom et prénom complet"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Carte d’Identité Nationale N° (CIN) *</label>
                <input
                  required
                  value={defaultCin}
                  onChange={(e) => setCreateClubForm({ ...createClubForm, cin_number: e.target.value })}
                  placeholder="Ex: CD123456"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono uppercase"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">N° de Téléphone *</label>
                <input
                  required
                  value={defaultPhone}
                  onChange={(e) => setCreateClubForm({ ...createClubForm, phone: e.target.value })}
                  placeholder="Ex: 06 12 34 56 78"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Adresse mail académique *</label>
                <input
                  required
                  type="email"
                  value={defaultEmail}
                  onChange={(e) => setCreateClubForm({ ...createClubForm, academic_email: e.target.value })}
                  placeholder="prenom.nom@usmba.ac.ma"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            </div>
          </div>

          {/* 4. Pièces Obligatoires (Copie CIN + Liste des Membres PDF/Word) */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-3.5 bg-slate-50/70 dark:bg-slate-800/40 space-y-1.5">
              <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-100">
                Copie de la Carte d’Identité Nationale *
              </label>
              <p className="text-[10px] text-slate-500">PDF, JPG ou PNG (10 Mo max)</p>
              <input
                type="file"
                required
                accept=".pdf,image/*"
                onChange={(e) => setCinCopyFile(e.target.files?.[0] || null)}
                className="w-full text-xs file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-[#0c2340] file:text-white file:text-[11px] file:font-bold cursor-pointer"
              />
              {cinCopyFile && <div className="text-[11px] font-bold text-emerald-700 truncate">✓ {cinCopyFile.name}</div>}
            </div>

            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-3.5 bg-slate-50/70 dark:bg-slate-800/40 space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <label className="block text-xs font-extrabold text-slate-800 dark:text-slate-100">
                  Liste des membres inscrits — 2026/2027 *
                </label>
                <button
                  type="button"
                  onClick={() => {
                    const csv = '\uFEFFN°;Nom et Prénom;N° CIN;Niveau;Téléphone;Email Académique\n1;Exemple Étudiant;CD123456;S8 - Finance;0612345678;prenom.nom@usmba.ac.ma\n';
                    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = 'Modele_Liste_Membres_Club_ENCGF_2026_2027.csv';
                    a.click();
                    URL.revokeObjectURL(url);
                    toast.success('Modèle officiel téléchargé (ouvrable dans Excel).');
                  }}
                  className="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg bg-amber-100 hover:bg-amber-200 text-amber-900 text-[10px] font-extrabold shrink-0"
                >
                  <Download className="w-3 h-3" /> Modèle Excel/CSV
                </button>
              </div>
              <p className="text-[10px] text-slate-500">PDF ou Word/Excel (N°, Nom &amp; Prénom, CIN, Niveau, Tél, Email)</p>
              <input
                type="file"
                required
                accept=".pdf,.doc,.docx,.xls,.xlsx"
                onChange={(e) => setMembersListFile(e.target.files?.[0] || null)}
                className="w-full text-xs file:mr-2 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:bg-amber-500 file:text-[#0c2340] file:text-[11px] file:font-extrabold cursor-pointer"
              />
              {membersListFile && <div className="text-[11px] font-bold text-emerald-700 truncate">✓ {membersListFile.name}</div>}
            </div>
          </div>

          <div className="flex items-center justify-between pt-2">
            <span className="text-[11px] text-slate-500">
              Dès validation par l’Agent Communication, votre accès Président s’activera automatiquement.
            </span>
            <button
              type="submit"
              disabled={saving}
              className="px-5 py-2.5 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-white text-xs font-extrabold disabled:opacity-50 shrink-0"
            >
              {saving
                ? 'Transmission...'
                : createClubForm.request_type === 'renewal'
                  ? 'Soumettre le Renouvellement'
                  : 'Soumettre la Création du Club'}
            </button>
          </div>
        </form>

        {myReqs.length > 0 && (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-2.5">
            <h3 className="font-bold text-xs uppercase text-slate-500">Mes Demandes Soumises ({myReqs.length})</h3>
            {myReqs.map((r) => (
              <div key={r.id} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs">
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                    r.request_type === 'renewal' ? 'bg-amber-100 text-amber-800' : 'bg-indigo-100 text-indigo-800'
                  }`}>
                    {r.request_type === 'renewal' ? 'Renouvèlement' : 'Création'}
                  </span>
                  <span className="font-bold">{r.name}</span>
                  <span className="text-slate-500">({r.genre})</span>
                </div>
                <span className={`px-2.5 py-0.5 rounded-full font-bold text-[10px] uppercase ${
                  r.status === 'approved' ? 'bg-emerald-100 text-emerald-800' : r.status === 'rejected' ? 'bg-rose-100 text-rose-800' : 'bg-amber-100 text-amber-800'
                }`}>
                  {r.status === 'approved' ? 'Approuvée ✓' : r.status === 'rejected' ? 'Refusée' : 'En attente'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  const { club, activities = [], applications = [], threads = [], equipment = [] } = data;
  const canManageOps = data.is_president || data.is_vice_president;

  return (
    <div className="space-y-6 pb-10">
      {/* Executive Club Hero Banner */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1F3F] via-[#13325b] to-[#0a1c33] text-white p-5 sm:p-6 shadow-md border border-amber-400/20">
        <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-amber-400 via-emerald-400 to-amber-500" />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-4 min-w-0">
            {club.logo_url ? (
              <img
                src={club.logo_url}
                alt={club.name}
                className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl object-contain bg-white p-1.5 shadow-md shrink-0 border-2 border-amber-400/60"
              />
            ) : (
              <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-amber-400/15 border-2 border-amber-400/50 text-amber-300 flex items-center justify-center font-black text-xl shrink-0">
                {club.name.slice(0, 2).toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-400/35 text-amber-300 text-[10px] font-extrabold uppercase tracking-wider">
                  <Trophy className="w-3 h-3" /> {data.bureau_role_label || 'Bureau'} · Rang #{club.rank} ({club.activity_score} pts)
                </span>
                <button
                  type="button"
                  onClick={() => void loadMyClub()}
                  title="Synchronisation temps réel active — cliquez pour actualiser immédiatement"
                  className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-[10px] font-bold transition cursor-pointer"
                >
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                  Temps réel{lastSyncAt ? ` · ${lastSyncAt}` : ''}
                </button>
              </div>
              <h1 className="text-xl sm:text-2xl font-black mt-1.5 tracking-tight truncate">{club.name}</h1>
              {club.slogan && <p className="text-xs italic text-amber-200/90 mt-0.5 truncate">« {club.slogan} »</p>}
            </div>
          </div>

          {canManageOps && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => void openPdfBlobSafe('/student/clubs/my-club/accreditation-pdf', `Agrement_${club.name}`)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-100 text-xs font-bold transition cursor-pointer"
              >
                <Award className="w-4 h-4 text-emerald-300" /> Mon Agrément PDF
              </button>
              <button
                type="button"
                onClick={() => setTab('annual_program')}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold transition cursor-pointer"
              >
                <ClipboardList className="w-4 h-4 text-amber-300" /> Programme Annuel
              </button>
              <button
                type="button"
                onClick={() => setShowNewAct(true)}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0B1F3F] text-xs font-extrabold shadow-md transition cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Demander une Activité
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 4 Actionable KPI Cards */}
      {(() => {
        const budgetPct = club.total_budget_dh > 0
          ? Math.min(100, Math.round((club.total_spent_dh / club.total_budget_dh) * 100))
          : 0;
        const approvedCount = activities.filter((a) => a.status === 'approved' || a.status === 'completed').length;
        return (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs">
              <div className="text-xs font-bold text-slate-500 flex items-center justify-between">
                <span>Budget Restant</span>
                <Wallet className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                {club.remaining_budget_dh.toLocaleString('fr-FR')} <span className="text-xs font-bold text-slate-400">DH</span>
              </div>
              <div className="mt-1.5 w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-500 rounded-full" style={{ width: `${100 - budgetPct}%` }} />
              </div>
              <div className="text-[10px] text-slate-500 font-semibold mt-1">
                {club.total_spent_dh.toLocaleString('fr-FR')} DH dépensés ({budgetPct}%)
              </div>
            </div>

            <button
              type="button"
              onClick={() => setTab('activities')}
              className="text-left bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs hover:border-sky-300 hover:shadow-md transition cursor-pointer"
            >
              <div className="text-xs font-bold text-slate-500 flex items-center justify-between">
                <span>Mes Activités</span>
                <Calendar className="w-4 h-4 text-sky-500" />
              </div>
              <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                {activities.length}
              </div>
              <div className="text-[11px] text-sky-600 dark:text-sky-400 font-semibold mt-0.5">
                {approvedCount} autorisée(s) · {activities.length - approvedCount} en attente
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTab('messages')}
              className="text-left bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs hover:border-indigo-300 hover:shadow-md transition cursor-pointer"
            >
              <div className="text-xs font-bold text-slate-500 flex items-center justify-between">
                <span>Messages Agent</span>
                <MessageSquare className="w-4 h-4 text-indigo-500" />
              </div>
              <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                {threads.length}
              </div>
              <div className="text-[11px] text-indigo-600 dark:text-indigo-400 font-semibold mt-0.5">
                Écrire / Répondre →
              </div>
            </button>

            <button
              type="button"
              onClick={() => setTab('applications')}
              className="text-left bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs hover:border-amber-300 hover:shadow-md transition cursor-pointer"
            >
              <div className="text-xs font-bold text-slate-500 flex items-center justify-between">
                <span>Candidatures &amp; Matériel</span>
                <Package className="w-4 h-4 text-amber-500" />
              </div>
              <div className="text-xl sm:text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                {applications.length} <span className="text-xs font-semibold text-slate-400">dem.</span>
              </div>
              <div className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold mt-0.5">
                {equipment.length} matériel(s) emprunté(s)
              </div>
            </button>
          </div>
        );
      })()}

      {/* Clean 4-Pillar Navigation (Zero Clutter, Matches Agent Hub) */}
      {(() => {
        const pillars = [
          {
            id: 'activities_group',
            label: 'Activités & Programme',
            icon: Calendar,
            defaultTab: 'activities' as const,
            badge: String(activities.length),
            subs: [
              { id: 'activities' as const, label: `Mes Activités (${activities.length})`, icon: Calendar },
              { id: 'annual_program' as const, label: `Programme Annuel (${(data.annual_programs || []).length})`, icon: ClipboardList },
            ],
          },
          {
            id: 'messages_group',
            label: 'Messages Agent',
            icon: MessageSquare,
            defaultTab: 'messages' as const,
            badge: threads.length > 0 ? String(threads.length) : null,
            subs: [{ id: 'messages' as const, label: 'Messages & Formulaires', icon: MessageSquare }],
          },
          {
            id: 'team_group',
            label: 'Bureau & Membres',
            icon: Users,
            defaultTab: 'bureau' as const,
            badge: applications.length > 0 ? String(applications.length) : null,
            subs: [
              { id: 'bureau' as const, label: `Bureau Exécutif (${bureauList.length})`, icon: Users },
              { id: 'applications' as const, label: `Candidatures (${applications.length})`, icon: UserPlus },
              { id: 'passation' as const, label: 'Passation (Fin de Mandat)', icon: ArrowRightLeft },
            ],
          },
          {
            id: 'identity_group',
            label: 'Certificats & Cachet',
            icon: Palette,
            defaultTab: 'design' as const,
            badge: null,
            subs: [{ id: 'design' as const, label: 'Design Certificat & Cachet', icon: Palette }],
          },
        ];
        const activePillar = pillars.find((p) => p.subs.some((s) => s.id === tab)) || pillars[0];
        return (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-2.5 shadow-sm space-y-2.5">
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-1.5">
              {pillars.map((p) => {
                const Icon = p.icon;
                const isActive = activePillar.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setTab(p.defaultTab)}
                    className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                      isActive
                        ? 'bg-[#0B1F3F] text-white shadow-sm ring-2 ring-amber-400/50'
                        : 'bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-amber-300' : 'text-slate-500'}`} />
                      <span className="truncate">{p.label}</span>
                    </span>
                    {p.badge && (
                      <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                        isActive ? 'bg-amber-400 text-[#0B1F3F]' : 'bg-slate-200 dark:bg-slate-700 text-slate-700 dark:text-slate-200'
                      }`}>
                        {p.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
            {activePillar.subs.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                {activePillar.subs.map((sub) => {
                  const SubIcon = sub.icon;
                  const isSub = tab === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setTab(sub.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        isSub
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-[#0B1F3F] dark:text-amber-200 border border-amber-300 dark:border-amber-700'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <SubIcon className="w-3.5 h-3.5" /> {sub.label}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {/* TAB 1: ACTIVITIES */}
      {tab === 'activities' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {activities.map((act) => {
            const st = ACTIVITY_STATUS_META[act.status] || ACTIVITY_STATUS_META.pending;
            const phaseStep = act.status === 'completed' || act.is_archived ? 3 : act.status === 'approved' ? 2 : 1;
            return (
            <div key={act.id} className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 ${st.borderCls} p-5 space-y-3.5 shadow-sm hover:shadow-md transition`}>
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wide ${st.badgeCls}`}>
                      <span className={`w-1.5 h-1.5 rounded-full ${st.dotCls}`} />
                      {st.label}
                    </span>
                    {act.type && (
                      <span className="px-2 py-0.5 rounded-md bg-slate-100 dark:bg-slate-800 text-[10px] font-bold text-slate-600 dark:text-slate-300">{act.type}</span>
                    )}
                  </div>
                  <h3 className="font-extrabold text-base mt-2 text-slate-900 dark:text-white leading-snug">{act.title}</h3>
                  <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1 mt-1">
                    <span className="inline-flex items-center gap-1"><Calendar className="w-3.5 h-3.5 text-amber-500" /> {act.event_date}</span>
                    <span className="inline-flex items-center gap-1"><MapPin className="w-3.5 h-3.5 text-rose-500" /> {act.location}</span>
                  </div>
                </div>
                {act.poster_url && (
                  <img
                    src={act.poster_url}
                    alt={act.title}
                    className="w-14 h-16 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0 shadow-xs"
                  />
                )}
              </div>

              {/* Mini 3-Phase Visual Stepper */}
              <div className="grid grid-cols-3 gap-1.5 text-[10px] font-bold">
                <div className={`px-2 py-1 rounded-lg text-center ${phaseStep >= 1 ? 'bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200' : 'bg-slate-100 text-slate-400'}`}>
                  1. Avant ✓
                </div>
                <div className={`px-2 py-1 rounded-lg text-center ${phaseStep >= 2 ? 'bg-sky-100 text-sky-900 dark:bg-sky-950/50 dark:text-sky-200' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
                  {phaseStep >= 2 ? '2. Pendant ✓' : '2. Pendant 🔒'}
                </div>
                <div className={`px-2 py-1 rounded-lg text-center ${phaseStep >= 3 ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
                  {phaseStep >= 3 ? '3. Archivé ✓' : phaseStep >= 2 ? '3. Après' : '3. Après 🔒'}
                </div>
              </div>
              {act.status === 'pending' && (
                <div className="p-2 rounded-xl bg-amber-50/80 dark:bg-amber-950/30 border border-amber-200/80 dark:border-amber-800/60 text-amber-900 dark:text-amber-200 text-[11px] font-medium">
                  En attente d’approbation par l’Agent Communication avant publication officielle.
                </div>
              )}
              {act.status === 'rejected' && (
                <div className="p-2 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/60 text-rose-900 dark:text-rose-200 text-[11px]">
                  <strong>Motif du refus :</strong> {act.admin_note || 'Activité non retenue par le Service Communication.'}
                </div>
              )}
              <div className="grid grid-cols-4 gap-2 text-center bg-slate-50 dark:bg-slate-800/60 rounded-xl p-2 text-[11px]">
                <div><div className="font-extrabold">{act.participants_count + act.external_guests_count}</div><div className="text-slate-500">Participants</div></div>
                <div><div className="font-extrabold">{act.speakers.length}</div><div className="text-slate-500">Intervenants</div></div>
                <div><div className="font-extrabold">{act.checked_in_count}</div><div className="text-slate-500">Scans QR</div></div>
                <div><div className="font-extrabold">{act.photos_count}</div><div className="text-slate-500">Photos</div></div>
              </div>
              {act.poster_feedback && (
                <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 text-amber-900 dark:text-amber-200 text-xs">
                  <strong>Remarque Affiche :</strong> {act.poster_feedback}
                </div>
              )}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                {canManageOps && (
                  <>
                    <button
                      type="button"
                      onClick={() => setSelectedActivityId(act.id)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-white text-xs font-bold transition"
                    >
                      <QrCode className="w-3.5 h-3.5 text-amber-300" />
                      {act.status === 'completed' || act.is_archived
                        ? 'Phase 3 : Archive, Bilan & Rapport PDF'
                        : act.status === 'approved'
                          ? 'Phase 2 : Gérer l’Événement (QR, Photos, PDF)'
                          : 'Phase 1 : Suivre ma demande (Validation requise 🔒)'}
                    </button>
                    <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-[11px] font-bold cursor-pointer">
                      <Upload className="w-3 h-3 text-indigo-600" />
                      <ImageIcon className="w-3 h-3" /> Affiche
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="hidden"
                        onChange={(e) => {
                          const f = e.target.files?.[0];
                          if (f) void handleUploadPoster(act.id, f);
                        }}
                      />
                    </label>
                  </>
                )}
                {!canManageOps && act.checkin_url && (
                  <a href={act.checkin_url} target="_blank" rel="noreferrer" className="text-xs font-bold text-emerald-700 hover:underline inline-flex items-center gap-1">
                    <FileText className="w-3.5 h-3.5" /> Page Pointage QR ({act.checked_in_count})
                  </a>
                )}
              </div>
            </div>
            );
          })}
        </div>
      )}

      {/* TAB ANNUAL PROGRAM (NATIVE GOOGLE FORM) */}
      {tab === 'annual_program' && (
        <ClubAnnualProgramTab
          club={club}
          programs={data.annual_programs || []}
          canManage={Boolean(canManageOps)}
          onRefresh={loadMyClub}
        />
      )}

      {/* TAB 2: MESSAGES & FORMS */}
      {tab === 'messages' && (
        <div className="space-y-4">
          {/* President can now initiate a direct message to Agent Communication */}
          {canManageOps && (
            <form onSubmit={handleSendNewMessageToAgent} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 space-y-3 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-extrabold uppercase tracking-wider text-[#0c2340] dark:text-amber-300 flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4" /> Écrire au Service Communication
                </div>
                <select
                  value={newMsgForm.priority}
                  onChange={(e) => setNewMsgForm((f) => ({ ...f, priority: e.target.value as 'normal' | 'urgent' }))}
                  className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-bold"
                >
                  <option value="normal">Priorité Normale</option>
                  <option value="urgent">🔴 Urgent</option>
                </select>
              </div>
              <input
                required
                value={newMsgForm.subject}
                onChange={(e) => setNewMsgForm((f) => ({ ...f, subject: e.target.value }))}
                placeholder="Objet (ex: Question sur réservation Amphi A, validation affiche...)"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold"
              />
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  required
                  value={newMsgForm.body}
                  onChange={(e) => setNewMsgForm((f) => ({ ...f, body: e.target.value }))}
                  placeholder="Votre message à l’Agent Communication..."
                  className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={sendingNewMsg}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-amber-300 text-xs font-extrabold disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" /> {sendingNewMsg ? 'Envoi...' : 'Envoyer'}
                </button>
              </div>
            </form>
          )}

          {threads.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 p-8 text-center text-xs text-slate-500">
              Aucun message ou formulaire reçu du Service Communication pour le moment.
            </div>
          ) : (
            threads.map((thr) => (
              <div key={thr.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-sm">
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-sm">{thr.subject}</h3>
                  <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 uppercase">{thr.status}</span>
                </div>
                <div className="space-y-2">
                  {thr.messages.map((m) => (
                    <div key={m.id} className={`p-3 rounded-xl text-xs ${m.sender_type === 'agent' ? 'bg-slate-100 dark:bg-slate-800' : 'bg-[#0c2340] text-white'}`}>
                      <div className="text-[10px] font-bold opacity-75">{m.sender_name}</div>
                      <div className="mt-0.5">{m.body}</div>
                    </div>
                  ))}
                </div>
                {thr.form_fields.length > 0 && (
                  <div className="rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 p-3 space-y-2">
                    <div className="text-[11px] font-bold text-indigo-800 dark:text-indigo-300 flex items-center gap-1">
                      <ClipboardList className="w-3.5 h-3.5" /> Champs du formulaire
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {thr.form_fields.map((field) => (
                        <div key={field}>
                          <label className="block text-[10px] font-bold text-slate-600 mb-0.5">{field}</label>
                          <input
                            disabled={!canManageOps}
                            value={formAnswers[thr.id]?.[field] ?? thr.form_answers?.[field] ?? ''}
                            onChange={(e) => setFormAnswers((prev) => ({
                              ...prev,
                              [thr.id]: { ...(prev[thr.id] || thr.form_answers || {}), [field]: e.target.value },
                            }))}
                            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-1.5 text-xs"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                )}
                {thr.status !== 'closed' && canManageOps && (
                  <div className="flex gap-2">
                    <input
                      value={replyBodies[thr.id] || ''}
                      onChange={(e) => setReplyBodies((p) => ({ ...p, [thr.id]: e.target.value }))}
                      placeholder="Répondre directement à l’Agent Communication..."
                      className="flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs"
                    />
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleReplyThread(thr)}
                      className="inline-flex items-center gap-1 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                    >
                      <Send className="w-3.5 h-3.5" /> Envoyer
                    </button>
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 3: BUREAU EXÉCUTIF (Président nomme Vice-Président, SG, CM, Trésorier...) */}
      {tab === 'bureau' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-emerald-600" />
                Composition du Bureau Exécutif — {club.name}
              </h3>
              <p className="text-xs text-slate-500">
                Le <strong>Vice-Président</strong> reçoit automatiquement les mêmes notifications et peut répondre à l’Agent Communication en cas d’absence du Président.
              </p>
            </div>
            {data.is_president && (
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSaveBureau()}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold"
              >
                <CheckCircle2 className="w-4 h-4" /> Enregistrer le Bureau
              </button>
            )}
          </div>

          <div className="p-3 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 text-xs flex items-center justify-between">
            <div>
              <span className="font-extrabold text-amber-900 dark:text-amber-200">👑 Président(e) Officiel(le) : {club.president_name}</span>
              <span className="text-slate-500 ml-2">({club.president_email})</span>
            </div>
            <span className="text-[10px] font-bold uppercase text-amber-700">Désigné par l’Agent Communication</span>
          </div>

          {bureauList.length > 0 && (
            <div className="space-y-2">
              {bureauList.map((m, idx) => (
                <div key={idx} className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl bg-slate-50 dark:bg-slate-800/60 text-xs">
                  <div>
                    <span className="px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/40 text-indigo-800 dark:text-indigo-200 font-bold text-[10px] mr-2">
                      {m.role_label}
                    </span>
                    <span className="font-bold text-slate-900 dark:text-white">{m.name}</span>
                    <span className="text-slate-500 ml-2">{m.email}{m.phone ? ` · ${m.phone}` : ''}</span>
                  </div>
                  {data.is_president && (
                    <button
                      type="button"
                      onClick={() => setBureauList(bureauList.filter((_, i) => i !== idx))}
                      className="text-rose-500 p-1"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
          )}

          {data.is_president && (
            <div className="grid grid-cols-1 sm:grid-cols-5 gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
              <select
                value={newMember.role_key}
                onChange={(e) => {
                  const found = BUREAU_ROLES.find((r) => r.key === e.target.value) || BUREAU_ROLES[0];
                  setNewMember({ ...newMember, role_key: found.key, role_label: found.label });
                }}
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs font-semibold"
              >
                {BUREAU_ROLES.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
              </select>
              <input
                value={newMember.name}
                onChange={(e) => setNewMember({ ...newMember, name: e.target.value })}
                placeholder="Nom & Prénom *"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs"
              />
              <input
                type="email"
                value={newMember.email}
                onChange={(e) => setNewMember({ ...newMember, email: e.target.value })}
                placeholder="Email étudiant *"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs"
              />
              <input
                value={newMember.phone || ''}
                onChange={(e) => setNewMember({ ...newMember, phone: e.target.value })}
                placeholder="Téléphone"
                className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newMember.name.trim() || !newMember.email.trim()) return;
                  setBureauList([...bureauList, newMember]);
                  setNewMember({ role_key: BUREAU_ROLES[0].key, role_label: BUREAU_ROLES[0].label, name: '', email: '', phone: '' });
                }}
                className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#0c2340] text-white text-xs font-bold px-3 py-2"
              >
                <Plus className="w-3.5 h-3.5" /> Nommer
              </button>
            </div>
          )}

          <div className="flex items-center gap-1.5 text-[11px] text-slate-400">
            <ShieldCheck className="w-3.5 h-3.5" /> Gouvernance ENCG Fès : Agent Communication nomme le Président ➔ Président nomme le Bureau (VP suppléant, SG, Trésorier, CM).
          </div>
        </div>
      )}

      {/* TAB 4: STUDIO DESIGN CERTIFICAT & CACHET DU CLUB */}
      {tab === 'design' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-4 shadow-sm">
            <div>
              <h3 className="font-bold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <Palette className="w-4 h-4 text-amber-500" />
                Studio Personnalisation Certificat &amp; Cachet Officiel
              </h3>
              <p className="text-xs text-slate-500">
                Personnalisez les couleurs, la frise Zellige Fassi et le cachet officiel de votre club pour toutes vos Attestations, Certificats et Autorisations PDF.
              </p>
            </div>

            {/* Presets */}
            <div className="space-y-1.5">
              <div className="text-xs font-bold text-slate-600 dark:text-slate-300">Thèmes Royaux Prédéfinis</div>
              <div className="flex flex-wrap gap-2">
                {CERT_PRESETS.map((pr) => (
                  <button
                    key={pr.id}
                    type="button"
                    onClick={() => setCertTheme({ ...certTheme, preset: pr.id, primary_color: pr.primary, accent_color: pr.accent })}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-bold transition ${
                      certTheme.preset === pr.id
                        ? 'border-amber-500 bg-amber-50 dark:bg-amber-950/30 text-slate-900 dark:text-white'
                        : 'border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: pr.primary }} />
                    <span className="w-3.5 h-3.5 rounded-full" style={{ backgroundColor: pr.accent }} />
                    {pr.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Custom Colors */}
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold mb-1">Couleur Principale</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={certTheme.primary_color}
                    onChange={(e) => setCertTheme({ ...certTheme, preset: 'custom', primary_color: e.target.value })}
                    className="h-9 w-12 rounded-lg border cursor-pointer"
                  />
                  <span className="text-xs font-mono text-slate-500">{certTheme.primary_color}</span>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Couleur Accent / Or</label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={certTheme.accent_color}
                    onChange={(e) => setCertTheme({ ...certTheme, preset: 'custom', accent_color: e.target.value })}
                    className="h-9 w-12 rounded-lg border cursor-pointer"
                  />
                  <span className="text-xs font-mono text-slate-500">{certTheme.accent_color}</span>
                </div>
              </div>
            </div>

            {/* Zellige Border Style */}
            <div>
              <label className="block text-xs font-bold mb-1">Style de Frise Zellige Fassi</label>
              <select
                value={certTheme.border_style}
                onChange={(e) => setCertTheme({ ...certTheme, border_style: e.target.value as 'zellige_royal' | 'zellige_classic' | 'minimal_modern' })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs font-semibold"
              >
                <option value="zellige_royal">Zellige Royal (Frise Fassi Haut + Bas)</option>
                <option value="zellige_classic">Zellige Classique (Frise Fassi Haut)</option>
                <option value="minimal_modern">Cadre Moderne Épuré</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold mb-1">Mention / Slogan personnalisé (bas de certificat)</label>
              <input
                value={certTheme.custom_footer}
                onChange={(e) => setCertTheme({ ...certTheme, custom_footer: e.target.value })}
                placeholder="Ex: L'excellence associative au service du leadership"
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
              />
            </div>

            {/* Stamp Upload */}
            <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 p-4 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-14 h-14 rounded-xl bg-slate-50 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center overflow-hidden">
                  {club.stamp_url ? (
                    <img src={club.stamp_url} alt="Cachet Club" className="w-full h-full object-contain p-1" />
                  ) : (
                    <Stamp className="w-6 h-6 text-slate-400" />
                  )}
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900 dark:text-white">Cachet / Tampon Officiel du Club</div>
                  <div className="text-[11px] text-slate-500">PNG transparent recommandé (apposé sur certificats &amp; autorisations)</div>
                </div>
              </div>
              {canManageOps && (
                <label className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[#0c2340] text-xs font-extrabold cursor-pointer">
                  <Upload className="w-3.5 h-3.5" /> {uploadingStamp ? 'Envoi...' : 'Importer Cachet'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    disabled={uploadingStamp}
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) void handleUploadStamp(f);
                    }}
                  />
                </label>
              )}
            </div>

            {canManageOps && (
              <div className="flex justify-end">
                <button
                  type="button"
                  disabled={saving}
                  onClick={() => void handleSaveCertTheme()}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-white text-xs font-bold disabled:opacity-50"
                >
                  <CheckCircle2 className="w-4 h-4" /> Enregistrer le Design
                </button>
              </div>
            )}
          </div>

          {/* Live Certificate Preview */}
          <div className="lg:col-span-6 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 flex flex-col justify-center gap-3 shadow-sm">
            <div className="text-xs font-bold uppercase text-slate-500 text-center">Aperçu en direct de votre Certificat PDF</div>
            <div
              className="rounded-xl p-2 bg-white shadow-lg mx-auto w-full max-w-lg"
              style={{ border: `4px solid ${certTheme.primary_color}` }}
            >
              <div className="rounded-lg overflow-hidden bg-[#fffdf9]" style={{ border: `2px solid ${certTheme.accent_color}` }}>
                {certTheme.border_style !== 'minimal_modern' && (
                  <div
                    className="h-3 w-full"
                    style={{
                      background: `repeating-linear-gradient(45deg, ${certTheme.primary_color} 0px, ${certTheme.primary_color} 8px, ${certTheme.accent_color} 8px, ${certTheme.accent_color} 12px)`,
                    }}
                  />
                )}
                <div className="p-5 text-center space-y-2.5 text-slate-900">
                  <div className="text-[9px] font-bold uppercase tracking-wider text-slate-500">
                    ENCG Fès — USMBA · <span style={{ color: certTheme.accent_color }}>{club.name}</span>
                  </div>
                  <div className="text-lg font-black uppercase tracking-widest" style={{ color: certTheme.primary_color }}>
                    Attestation de Participation
                  </div>
                  <div className="w-24 h-1 mx-auto rounded" style={{ backgroundColor: certTheme.accent_color }} />
                  <div className="text-xs text-slate-600">Décernée à :</div>
                  <div className="text-base font-extrabold inline-block px-6 pb-1" style={{ color: certTheme.primary_color, borderBottom: `2px solid ${certTheme.accent_color}` }}>
                    Kenza Berrada
                  </div>
                  <div
                    className="text-[11px] font-bold px-3 py-1.5 rounded bg-white border border-slate-200 inline-block"
                    style={{ borderLeft: `4px solid ${certTheme.accent_color}`, borderRight: `4px solid ${certTheme.primary_color}`, color: certTheme.primary_color }}
                  >
                    « Forum Entreprises &amp; Carrières ENCG Fès »
                  </div>
                  <div className="flex items-end justify-between pt-3 px-4 text-[9px]">
                    <div className="text-center">
                      {club.stamp_url && <img src={club.stamp_url} alt="Cachet" className="h-10 mx-auto mb-1 object-contain" />}
                      <div className="w-20 border-t border-slate-400 mx-auto pt-0.5 font-bold" style={{ color: certTheme.primary_color }}>Président</div>
                    </div>
                    <div className="w-10 h-10 rounded border flex items-center justify-center text-[8px] font-bold" style={{ borderColor: certTheme.accent_color }}>QR</div>
                    <div className="text-center">
                      <div className="w-20 border-t border-slate-400 mx-auto pt-0.5 font-bold" style={{ color: certTheme.primary_color }}>Direction</div>
                    </div>
                  </div>
                  {certTheme.custom_footer && (
                    <div className="text-[8.5px] italic text-slate-500 pt-1">{certTheme.custom_footer}</div>
                  )}
                </div>
                {certTheme.border_style === 'zellige_royal' && (
                  <div
                    className="h-3 w-full"
                    style={{
                      background: `repeating-linear-gradient(45deg, ${certTheme.primary_color} 0px, ${certTheme.primary_color} 8px, ${certTheme.accent_color} 8px, ${certTheme.accent_color} 12px)`,
                    }}
                  />
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: PASSATION DE POUVOIR & RENOUVELLEMENT DE BUREAU */}
      {tab === 'passation' && (
        <div className="space-y-5">
          {(data?.passation_requests || []).length > 0 && (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-sm">
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white">
                Historique &amp; Suivi de vos Demandes de Passation
              </h3>
              {(data?.passation_requests || []).map((p) => (
                <div key={p.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 text-xs space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-bold text-slate-900 dark:text-white">
                      Mandat {p.new_academic_year} · {p.outgoing_president_name} ➔ {p.new_president_name}
                    </span>
                    <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                      p.status === 'approved'
                        ? 'bg-emerald-100 text-emerald-800'
                        : p.status === 'rejected'
                          ? 'bg-rose-100 text-rose-800'
                          : 'bg-amber-100 text-amber-800'
                    }`}>
                      {p.status === 'approved' ? 'Validée & Transférée' : p.status === 'rejected' ? 'Refusée' : 'En attente Agent Communication'}
                    </span>
                  </div>
                  <div className="text-slate-600 dark:text-slate-300">
                    Motif : {p.reason} · Nouveau Bureau proposé : <strong>{p.new_bureau?.length || 0} membre(s)</strong>
                  </div>
                  {p.admin_note && <div className="text-slate-500 italic">Note Agent : {p.admin_note}</div>}
                </div>
              ))}
            </div>
          )}

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!passationForm.new_president_name.trim() || !passationForm.new_president_email.trim()) {
                toast.error('Veuillez renseigner le nom et l’email du nouveau Président.');
                return;
              }
              setSaving(true);
              try {
                await api.post('/student/clubs/my-club/passation-request', {
                  ...passationForm,
                  new_bureau: passationBureau,
                });
                toast.success('Demande de passation transmise à l’Agent Communication !');
                setPassationForm((f) => ({ ...f, new_president_name: '', new_president_email: '', new_president_phone: '', handover_notes: '' }));
                setPassationBureau([]);
                await loadMyClub();
              } catch {
                toast.error('Impossible de soumettre la demande de passation.');
              } finally {
                setSaving(false);
              }
            }}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-5 shadow-sm"
          >
            <div>
              <h3 className="font-extrabold text-sm text-slate-900 dark:text-white flex items-center gap-2">
                <ArrowRightLeft className="w-4 h-4 text-amber-500" />
                Demande Officielle de Passation de Pouvoir &amp; Nouveau Bureau
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                En fin d’année universitaire ou lors de votre diplômation, soumettez la passation à l’Agent Communication. Une fois validée, votre mandat est archivé et les accès Président/Bureau sont transférés automatiquement à la nouvelle équipe.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Nouvelle Année Universitaire *</label>
                <input
                  required
                  value={passationForm.new_academic_year}
                  onChange={(e) => setPassationForm({ ...passationForm, new_academic_year: e.target.value })}
                  placeholder="Ex: 2027-2028"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">Motif de la Passation *</label>
                <select
                  value={passationForm.reason}
                  onChange={(e) => setPassationForm({ ...passationForm, reason: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                >
                  <option value="Diplômation du Président sortant (5A) / Fin de mandat">Diplômation du Président sortant (5A) / Fin de mandat</option>
                  <option value="Renouvellement annuel réglementaire du Bureau">Renouvellement annuel réglementaire du Bureau</option>
                  <option value="Mobilité internationale / Démission volontaire">Mobilité internationale / Démission volontaire</option>
                </select>
              </div>
            </div>

            <div className="rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/40 dark:bg-amber-950/20 p-4 space-y-3">
              <div className="text-xs font-extrabold text-[#0c2340] dark:text-amber-300">
                1. Nouveau Président(e) Proposé(e)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  required
                  value={passationForm.new_president_name}
                  onChange={(e) => setPassationForm({ ...passationForm, new_president_name: e.target.value })}
                  placeholder="Nom complet du nouveau Président *"
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                />
                <input
                  required
                  type="email"
                  value={passationForm.new_president_email}
                  onChange={(e) => setPassationForm({ ...passationForm, new_president_email: e.target.value })}
                  placeholder="Email ERP du nouveau Président *"
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                />
                <input
                  value={passationForm.new_president_phone}
                  onChange={(e) => setPassationForm({ ...passationForm, new_president_phone: e.target.value })}
                  placeholder="Téléphone (optionnel)"
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 space-y-3">
              <div className="text-xs font-extrabold text-slate-700 dark:text-slate-200">
                2. Nouveau Bureau Exécutif Proposé ({passationBureau.length} membre(s))
              </div>
              {passationBureau.length > 0 && (
                <div className="space-y-1.5">
                  {passationBureau.map((m, idx) => (
                    <div key={idx} className="flex items-center justify-between gap-2 rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3 py-2 text-xs">
                      <div>
                        <span className="font-bold text-[#0c2340] dark:text-amber-300">{m.role_label}</span> :{' '}
                        <span className="font-semibold">{m.name}</span> ({m.email})
                      </div>
                      <button
                        type="button"
                        onClick={() => setPassationBureau(passationBureau.filter((_, i) => i !== idx))}
                        className="text-rose-500 hover:bg-rose-50 p-1 rounded"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                <select
                  value={newPassMember.role_key}
                  onChange={(e) => {
                    const found = BUREAU_ROLES.find((r) => r.key === e.target.value) || BUREAU_ROLES[0];
                    setNewPassMember({ ...newPassMember, role_key: found.key, role_label: found.label });
                  }}
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs"
                >
                  {BUREAU_ROLES.map((r) => <option key={r.key} value={r.key}>{r.label}</option>)}
                </select>
                <input
                  value={newPassMember.name}
                  onChange={(e) => setNewPassMember({ ...newPassMember, name: e.target.value })}
                  placeholder="Nom complet"
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs"
                />
                <input
                  type="email"
                  value={newPassMember.email}
                  onChange={(e) => setNewPassMember({ ...newPassMember, email: e.target.value })}
                  placeholder="Email étudiant"
                  className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-2.5 py-2 text-xs"
                />
                <button
                  type="button"
                  onClick={() => {
                    if (!newPassMember.name.trim() || !newPassMember.email.trim()) return;
                    setPassationBureau([...passationBureau, newPassMember]);
                    setNewPassMember({ role_key: BUREAU_ROLES[0].key, role_label: BUREAU_ROLES[0].label, name: '', email: '', phone: '' });
                  }}
                  className="inline-flex items-center justify-center gap-1 rounded-xl bg-slate-900 dark:bg-slate-700 text-white text-xs font-bold px-3 py-2"
                >
                  <Plus className="w-3.5 h-3.5" /> Ajouter membre
                </button>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                Notes de Passation (Solde financier, Matériel remis, Accès réseaux sociaux, Dossiers sponsors...)
              </label>
              <textarea
                rows={3}
                value={passationForm.handover_notes}
                onChange={(e) => setPassationForm({ ...passationForm, handover_notes: e.target.value })}
                placeholder="Ex: Caisse à jour, 2 roll-ups remis au local clubs, accès Instagram & LinkedIn transmis au nouveau CM..."
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-3 text-xs"
              />
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={saving || !canManageOps}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-amber-300 text-xs font-extrabold shadow disabled:opacity-50"
              >
                <ArrowRightLeft className="w-4 h-4" />
                {saving ? 'Transmission...' : 'Soumettre la Demande de Passation à l’Agent Communication'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* TAB 6: APPLICATIONS */}
      {tab === 'applications' && (
        <div className="space-y-2.5">
          {applications.map((app) => (
            <div key={app.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div>
                <div className="font-bold text-slate-900 dark:text-white">{app.full_name} ({app.cne})</div>
                <div className="text-slate-500">{app.filiere} · Pôle : <strong>{app.pole}</strong> · {app.phone}</div>
              </div>
              <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 font-bold text-[10px] uppercase">{app.status}</span>
            </div>
          ))}
        </div>
      )}

      {/* Full Club Activity Detail Modal (Scoped to President/VP's own club) */}
      {selectedActivityId && (() => {
        const selectedAct = activities.find((a) => a.id === selectedActivityId);
        return selectedAct ? (
          <ClubActivityDetailModal
            activity={selectedAct}
            mode="club"
            onClose={() => setSelectedActivityId(null)}
            onRefresh={loadMyClub}
          />
        ) : null;
      })()}

      {/* New Activity Modal — Official ENCG Fès Request Form (Portaled above AppShell) */}
      {showNewAct && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[9999] bg-slate-950/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowNewAct(false);
          }}
        >
          <form
            onSubmit={handleCreateActivity}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-2xl max-h-[88vh] flex flex-col shadow-2xl overflow-hidden"
          >
            {/* Royal Header */}
            <div className="px-5 py-4 bg-[#0c2340] text-white border-b-2 border-amber-400 flex items-center justify-between gap-3">
              <div>
                <div className="text-[10px] font-bold uppercase tracking-wider text-amber-300">
                  {club.name} · Demande d’Autorisation d’Activité
                </div>
                <h3 className="font-extrabold text-base mt-0.5">Nouvelle Demande d’Événement</h3>
              </div>
              <button
                type="button"
                onClick={() => setShowNewAct(false)}
                className="p-1.5 rounded-lg hover:bg-white/15 transition"
                aria-label="Fermer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form Body */}
            <div className="p-5 overflow-y-auto space-y-4">
              {/* Info Club pré-remplie automatiquement (ex-Google Form ENCGF) */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <div>
                  <span className="font-extrabold text-[#0c2340] dark:text-amber-300">{club.name}</span>
                  <span className="text-slate-500"> · Président : <strong>{club.president_name}</strong> ({club.president_email || '—'}{club.president_phone ? ` · ${club.president_phone}` : ''})</span>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-emerald-100 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 font-bold text-[10px]">
                  {draftRestored ? '💾 Brouillon restauré automatiquement ✓' : 'Fiche Club liée automatiquement ✓'}
                </span>
              </div>

              {/* 1. Nom, Thème & Type d'activité */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Nom de l’activité <span className="text-rose-500">*</span>
                  </label>
                  <input
                    required
                    value={actForm.title}
                    onChange={(e) => setActForm({ ...actForm, title: e.target.value })}
                    placeholder="Ex: Forum Entreprises & Carrières ENCG Fès — 13e Édition"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs focus:ring-2 focus:ring-[#0c2340] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Type d’activité <span className="text-rose-500">*</span>
                  </label>
                  <ClubSelect
                    value={actForm.type}
                    onChange={(val) => setActForm({ ...actForm, type: val })}
                    options={[
                      { value: 'Culturelle', label: 'Culturelle' },
                      { value: 'Sportive', label: 'Sportive' },
                      { value: 'Professionnelle', label: 'Professionnelle' },
                      { value: 'Humanitaire', label: 'Humanitaire' },
                      { value: 'Artistique', label: 'Artistique' },
                      { value: 'Débat', label: 'Débat' },
                      { value: 'Conférence / Séminaire', label: 'Conférence / Séminaire' },
                      { value: 'Forum / Salon', label: 'Forum / Salon' },
                      { value: 'Atelier / Formation', label: 'Atelier / Formation' },
                      { value: 'Compétition / Hackathon', label: 'Compétition / Hackathon' },
                      { value: 'Autre', label: 'Autre (préciser)...' },
                    ]}
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Thème de l’activité <span className="text-rose-500">*</span>
                  </label>
                  <input
                    required
                    value={actForm.theme}
                    onChange={(e) => setActForm({ ...actForm, theme: e.target.value })}
                    placeholder="Ex: Intelligence Artificielle & Leadership au Maroc"
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                  />
                </div>
                {actForm.type === 'Autre' ? (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Précisez le type d’activité <span className="text-rose-500">*</span>
                    </label>
                    <input
                      required
                      value={actForm.custom_type}
                      onChange={(e) => setActForm({ ...actForm, custom_type: e.target.value })}
                      placeholder="Ex: Visite d’entreprise, Cérémonie..."
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                    />
                  </div>
                ) : (
                  <div>
                    <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                      Encadrant de l’activité <span className="text-slate-400 font-normal">(Enseignant / Responsable)</span>
                    </label>
                    <input
                      value={actForm.supervisor_name}
                      onChange={(e) => setActForm({ ...actForm, supervisor_name: e.target.value })}
                      placeholder="Ex: Pr. Nom Prénom (ENCG Fès)"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                    />
                  </div>
                )}
              </div>

              {/* 2. Date, Horaires & Durée */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Date d’organisation <span className="text-rose-500">*</span>
                  </label>
                  <input
                    required
                    type="date"
                    value={actForm.event_date}
                    onChange={(e) => setActForm({ ...actForm, event_date: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Heure début
                  </label>
                  <input
                    type="time"
                    value={actForm.start_time}
                    onChange={(e) => setActForm({ ...actForm, start_time: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Heure fin
                  </label>
                  <input
                    type="time"
                    value={actForm.end_time}
                    onChange={(e) => setActForm({ ...actForm, end_time: e.target.value })}
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Durée de l’activité <span className="text-rose-500">*</span>
                  </label>
                  <input
                    required
                    value={actForm.duration_label}
                    onChange={(e) => setActForm({ ...actForm, duration_label: e.target.value })}
                    placeholder="Ex: Demi-journée (4h), 1 Jour..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-2.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Lieu / Salle ou Amphithéâtre ENCG Fès <span className="text-rose-500">*</span>
                  </label>
                  <ClubSelect
                    searchable
                    icon={<MapPin className="w-3.5 h-3.5" />}
                    value={actForm.location}
                    onChange={(val) => setActForm({ ...actForm, location: val })}
                    options={[
                      ...(data?.campus_rooms && data.campus_rooms.length > 0
                        ? data.campus_rooms
                        : [
                            { id: 1, name: 'Amphithéâtre A', type: 'amphitheater', capacity: 320 },
                            { id: 2, name: 'Amphithéâtre B', type: 'amphitheater', capacity: 250 },
                          ]
                      ).map((rm) => ({
                        value: rm.name,
                        label: rm.name,
                        badge: rm.capacity > 0 ? `${rm.capacity} places` : undefined,
                        group: rm.type === 'amphitheater' ? 'Amphithéâtres ENCG Fès' : 'Salles & Laboratoires ENCG Fès',
                      })),
                      {
                        value: '__EXTERNAL__',
                        label: 'Hors Campus / Événement Externe',
                        description: 'Préciser le lieu exact & l’adresse ci-dessous',
                        badge: 'Externe',
                        group: 'En dehors de l’école',
                      },
                    ]}
                  />
                </div>

                {actForm.location === '__EXTERNAL__' && (
                  <div className="rounded-xl border border-amber-300 dark:border-amber-700/70 bg-amber-50/60 dark:bg-amber-950/20 p-3">
                    <label className="block text-xs font-bold text-amber-900 dark:text-amber-200 mb-1">
                      Lieu exact &amp; Adresse hors campus <span className="text-rose-500">*</span>
                    </label>
                    <input
                      required
                      value={actForm.external_location}
                      onChange={(e) => setActForm({ ...actForm, external_location: e.target.value })}
                      placeholder="Ex: Hôtel Marriott Jnan Palace Fès, Chambre de Commerce de Fès, Orphelinat Al Amal..."
                      className="w-full rounded-xl border border-amber-300 dark:border-amber-700 bg-white dark:bg-slate-900 px-3 py-2 text-xs"
                    />
                  </div>
                )}

                {(() => {
                  const selectedRoom = (data?.campus_rooms || []).find((r) => r.name === actForm.location);
                  if (selectedRoom && selectedRoom.capacity > 0 && actForm.expected_participants > selectedRoom.capacity) {
                    return (
                      <div className="rounded-xl border border-orange-300 dark:border-orange-700 bg-orange-50 dark:bg-orange-950/30 px-3 py-2 text-[11px] font-bold text-orange-800 dark:text-orange-200">
                        ⚠️ Capacité dépassée : <strong>{selectedRoom.name}</strong> contient <strong>{selectedRoom.capacity} places</strong> pour <strong>{actForm.expected_participants} participants prévus</strong>. Privilégiez un Amphithéâtre ou réduisez l’effectif estimé.
                      </div>
                    );
                  }
                  return null;
                })()}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Participants attendus (estimation)
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      min={0}
                      value={actForm.expected_participants}
                      onChange={(e) => setActForm({ ...actForm, expected_participants: Number(e.target.value) })}
                      placeholder="Ex: 150"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-3 pr-20 py-2 text-xs"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400">
                      personnes
                    </span>
                  </div>
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700 dark:text-slate-200">
                      Budget prévisionnel (DH)
                    </label>
                    <span className="text-[10px] font-bold text-emerald-700 dark:text-emerald-400">
                      Reliquat : {club.remaining_budget_dh.toLocaleString('fr-FR')} DH
                    </span>
                  </div>
                  <div className="relative">
                    <input
                      type="number"
                      min={0}
                      value={actForm.estimated_budget_dh}
                      onChange={(e) => setActForm({ ...actForm, estimated_budget_dh: Number(e.target.value) })}
                      placeholder="Ex: 3000"
                      className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 pl-3 pr-12 py-2 text-xs"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-slate-400">
                      DH
                    </span>
                  </div>
                </div>
              </div>

              {/* Cible & Sponsors (Oui/Non + Liste) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Cible de l’activité <span className="text-rose-500">*</span>
                  </label>
                  <input
                    required
                    value={actForm.target_audience}
                    onChange={(e) => setActForm({ ...actForm, target_audience: e.target.value })}
                    placeholder="Ex: Étudiants ENCG Fès (S1–S10), Entreprises, Grand public..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Sponsors de l’activité <span className="text-rose-500">*</span>
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setActForm({ ...actForm, has_sponsors: true })}
                      className={`py-2 rounded-xl text-xs font-bold border transition ${
                        actForm.has_sponsors
                          ? 'bg-[#0c2340] text-amber-300 border-[#0c2340]'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600'
                      }`}
                    >
                      Oui
                    </button>
                    <button
                      type="button"
                      onClick={() => setActForm({ ...actForm, has_sponsors: false, sponsors: '' })}
                      className={`py-2 rounded-xl text-xs font-bold border transition ${
                        !actForm.has_sponsors
                          ? 'bg-[#0c2340] text-amber-300 border-[#0c2340]'
                          : 'bg-white dark:bg-slate-800 border-slate-200 dark:border-slate-700 text-slate-600'
                      }`}
                    >
                      Non
                    </button>
                  </div>
                </div>
              </div>

              {actForm.has_sponsors && (
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Liste des sponsors / partenaires <span className="text-rose-500">*</span>
                  </label>
                  <input
                    required
                    value={actForm.sponsors}
                    onChange={(e) => setActForm({ ...actForm, sponsors: e.target.value })}
                    placeholder="Ex: Attijariwafa Bank, OCP, CDG, Chambre de Commerce..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-xs"
                  />
                </div>
              )}

              {/* Intervenants internes ou externes (Nom, Statut, Pays d'origine, Établissement) */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-2">
                <div className="text-xs font-extrabold text-[#0c2340] dark:text-amber-300">
                  Intervenants internes ou externes ({actSpeakers.length})
                </div>
                <p className="text-[11px] text-slate-500">
                  Fournissez les noms, le statut, le pays d’origine et l’établissement d’appartenance.
                </p>
                {actSpeakers.length > 0 && (
                  <div className="space-y-1.5">
                    {actSpeakers.map((sp, i) => (
                      <div key={i} className="flex items-center justify-between gap-2 bg-white dark:bg-slate-900 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs">
                        <span className="truncate">
                          <strong>{sp.name}</strong>
                          {sp.role ? ` · ${sp.role}` : ''}
                          {sp.organization ? ` (${sp.organization})` : ''}
                          {sp.country ? ` — ${sp.country}` : ''}
                        </span>
                        <button
                          type="button"
                          onClick={() => setActSpeakers(actSpeakers.filter((_, idx) => idx !== i))}
                          className="text-rose-500 text-xs font-bold px-1.5"
                        >
                          ✕
                        </button>
                      </div>
                    ))}
                  </div>
                )}
                <div className="grid grid-cols-1 sm:grid-cols-5 gap-2">
                  <input
                    value={draftSpeaker.name}
                    onChange={(e) => setDraftSpeaker({ ...draftSpeaker, name: e.target.value })}
                    placeholder="Nom & Prénom"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    value={draftSpeaker.role}
                    onChange={(e) => setDraftSpeaker({ ...draftSpeaker, role: e.target.value })}
                    placeholder="Statut / Fonction"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    value={draftSpeaker.country}
                    onChange={(e) => setDraftSpeaker({ ...draftSpeaker, country: e.target.value })}
                    placeholder="Pays d’origine"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                  />
                  <input
                    value={draftSpeaker.organization}
                    onChange={(e) => setDraftSpeaker({ ...draftSpeaker, organization: e.target.value })}
                    placeholder="Établissement / Entreprise"
                    className="rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!draftSpeaker.name.trim()) return;
                      setActSpeakers([...actSpeakers, { ...draftSpeaker, name: draftSpeaker.name.trim() }]);
                      setDraftSpeaker({ name: '', role: '', country: 'Maroc', organization: '' });
                    }}
                    className="rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-amber-300 text-xs font-bold py-1.5 px-3"
                  >
                    + Ajouter
                  </button>
                </div>
              </div>

              {/* Objectifs, Description & Résultats / Impact */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Objectifs de l’activité <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={actForm.objectives}
                    onChange={(e) => setActForm({ ...actForm, objectives: e.target.value })}
                    placeholder="Objectifs pédagogiques, culturels, professionnels ou sociaux..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                    Résultats &amp; Impact attendus <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    required
                    rows={2}
                    value={actForm.expected_impact}
                    onChange={(e) => setActForm({ ...actForm, expected_impact: e.target.value })}
                    placeholder="Impact social, Soft-skills, impact marketing, rayonnement ENCGF..."
                    className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 text-xs"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 dark:text-slate-200 mb-1">
                  Description de l’activité <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  rows={2}
                  value={actForm.description}
                  onChange={(e) => setActForm({ ...actForm, description: e.target.value })}
                  placeholder="Déroulement général, ateliers/panels prévus et informations utiles à l’Agent Communication..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-2.5 text-xs"
                />
              </div>

              {/* Pièces jointes : Affiche Officielle & Programme Prévisionnel (PDF/Word) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-1.5">
                  <div className="text-xs font-extrabold text-[#0c2340] dark:text-amber-300 flex items-center justify-between">
                    <span>🖼️ Affiche de l’activité</span>
                    {actPosterFile && (
                      <button
                        type="button"
                        onClick={() => setActPosterFile(null)}
                        className="text-[10px] text-rose-500 hover:underline font-bold"
                      >
                        Retirer
                      </button>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500">JPG, PNG ou WEBP (max 6 Mo) — validation charte graphique.</p>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 text-[11px] font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-[#0c2340] dark:text-amber-300" />
                    <span className="truncate max-w-[200px]">
                      {actPosterFile ? actPosterFile.name : 'Choisir une affiche...'}
                    </span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      className="hidden"
                      onChange={(e) => setActPosterFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>

                <div className="rounded-xl border border-dashed border-slate-300 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3 space-y-1.5">
                  <div className="text-xs font-extrabold text-[#0c2340] dark:text-amber-300 flex items-center justify-between">
                    <span>📄 Programme prévisionnel</span>
                    {actProgramFile && (
                      <button
                        type="button"
                        onClick={() => setActProgramFile(null)}
                        className="text-[10px] text-rose-500 hover:underline font-bold"
                      >
                        Retirer
                      </button>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-500">Format PDF ou Word (.doc / .docx, max 10 Mo).</p>
                  <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 hover:bg-slate-100 text-[11px] font-bold cursor-pointer">
                    <Upload className="w-3.5 h-3.5 text-sky-600" />
                    <span className="truncate max-w-[200px]">
                      {actProgramFile ? actProgramFile.name : 'Joindre le programme...'}
                    </span>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx"
                      className="hidden"
                      onChange={(e) => setActProgramFile(e.target.files?.[0] || null)}
                    />
                  </label>
                </div>
              </div>

              {/* Besoins Logistiques, Techniques & Communication */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/70 dark:bg-slate-800/40 p-3.5 space-y-3">
                <div className="text-xs font-extrabold text-[#0c2340] dark:text-amber-300">
                  Besoins Logistiques, Techniques &amp; Communication (optionnel)
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {([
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
                  ] as const).map(([k, lbl]) => (
                    <label
                      key={k}
                      className={`flex items-center gap-2 p-2 rounded-xl border text-[11px] font-semibold cursor-pointer transition ${
                        actLogistics[k]
                          ? 'bg-amber-50 dark:bg-amber-950/30 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200'
                          : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={actLogistics[k]}
                        onChange={(e) => setActLogistics({ ...actLogistics, [k]: e.target.checked })}
                        className="accent-[#0c2340] w-3.5 h-3.5 shrink-0"
                      />
                      <span className="leading-tight">{lbl}</span>
                    </label>
                  ))}
                </div>
                <div className="grid grid-cols-3 gap-2">
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Micros</label>
                    <input
                      type="number"
                      min={0}
                      value={actLogistics.micros_count}
                      onChange={(e) => setActLogistics({ ...actLogistics, micros_count: Number(e.target.value) })}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Tables</label>
                    <input
                      type="number"
                      min={0}
                      value={actLogistics.tables_count}
                      onChange={(e) => setActLogistics({ ...actLogistics, tables_count: Number(e.target.value) })}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] font-bold text-slate-500 mb-0.5">Chaises</label>
                    <input
                      type="number"
                      min={0}
                      value={actLogistics.chairs_count}
                      onChange={(e) => setActLogistics({ ...actLogistics, chairs_count: Number(e.target.value) })}
                      className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
                <input
                  value={actLogistics.notes}
                  onChange={(e) => setActLogistics({ ...actLogistics, notes: e.target.value })}
                  placeholder="Consignes logistiques spéciales (ex: ouverture amphi 1h avant, multiprises...)"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3 py-1.5 text-xs"
                />
              </div>
            </div>

            {/* Footer with Live Required Completeness Guard */}
            {(() => {
              const missingRequired: string[] = [];
              if (!actForm.title.trim()) missingRequired.push('Nom');
              if (!actForm.theme.trim()) missingRequired.push('Thème');
              if (actForm.type === 'Autre' && !actForm.custom_type.trim()) missingRequired.push('Type');
              if (!actForm.event_date) missingRequired.push('Date');
              if (!actForm.duration_label.trim()) missingRequired.push('Durée');
              if (actForm.location === '__EXTERNAL__' && !actForm.external_location.trim()) missingRequired.push('Lieu externe');
              if (!actForm.target_audience.trim()) missingRequired.push('Cible');
              if (actForm.has_sponsors && !actForm.sponsors.trim()) missingRequired.push('Liste sponsors');
              if (!actForm.objectives.trim()) missingRequired.push('Objectifs');
              if (!actForm.expected_impact.trim()) missingRequired.push('Impact');
              if (!actForm.description.trim()) missingRequired.push('Description');
              const isComplete = missingRequired.length === 0;

              return (
                <div className="px-5 py-3.5 bg-slate-50 dark:bg-slate-950/60 border-t border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="text-[11px]">
                    {isComplete ? (
                      <span className="text-emerald-700 dark:text-emerald-400 font-bold">
                        ✓ Dossier complet — prêt à transmettre à l’Agent Communication.
                      </span>
                    ) : (
                      <span className="text-amber-700 dark:text-amber-300 font-semibold">
                        ⚠ Champs obligatoires restants ({missingRequired.length}) : {missingRequired.join(', ')}
                      </span>
                    )}
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setShowNewAct(false)}
                      className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold hover:bg-slate-100 dark:hover:bg-slate-800"
                    >
                      Annuler
                    </button>
                    <button
                      type="submit"
                      disabled={saving || !isComplete}
                      className="px-5 py-2 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-amber-300 text-xs font-extrabold shadow disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      {saving ? 'Envoi...' : 'Soumettre à l’Agent Communication'}
                    </button>
                  </div>
                </div>
              );
            })()}
          </form>
        </div>,
        document.body
      )}
    </div>
  );
};

export default StudentMyClubBureauPage;
