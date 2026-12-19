import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle, Archive, Award, Briefcase, Calendar, Camera, ChevronDown, ClipboardList, Crown, DollarSign,
  Download, FileSpreadsheet, FileText, MapPin, MessageSquare, Package, Plus, QrCode, RefreshCw,
  Sparkles, Star, Trophy, Users, Wallet, X,
} from 'lucide-react';
import api from '@shared/lib/api';
import { toast } from 'sonner';
import { ClubActivity, ClubStat, HubOverview } from '../components/clubs/ClubTypes';
import { openPdfBlobSafe } from '../components/clubs/openPdfBlobSafe';
import { ClubIdentityTab } from '../components/clubs/ClubIdentityTab';
import { ClubCalendarTab } from '../components/clubs/ClubCalendarTab';
import { ClubActivityDetailModal } from '../components/clubs/ClubActivityDetailModal';
import { ClubSelect } from '../components/clubs/ClubSelect';
import { ClubGrowthPassationTab } from '../components/clubs/ClubGrowthPassationTab';
import { ClubMessagingTab } from '../components/clubs/ClubMessagingTab';
import { ClubEquipmentAndBadgesTab } from '../components/clubs/ClubEquipmentAndBadgesTab';
import { ClubGovernanceCreationsTab } from '../components/clubs/ClubGovernanceCreationsTab';
import { ClubArchivesTab } from '../components/clubs/ClubArchivesTab';
import { ClubAnnualProgramsTab } from '../components/clubs/ClubAnnualProgramsTab';

type HubTab = 'ranking' | 'governance' | 'identity' | 'activities' | 'annual_programs' | 'archives' | 'calendar' | 'budgets' | 'growth' | 'messages' | 'equipment';

const STATUS_BADGE: Record<ClubActivity['status'], { label: string; cls: string }> = {
  draft: { label: 'Brouillon', cls: 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300' },
  pending: { label: 'En attente', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200' },
  under_review: { label: 'En cours d’examen', cls: 'bg-indigo-100 text-indigo-800 dark:bg-indigo-900/40 dark:text-indigo-200' },
  changes_requested: { label: 'Complément demandé', cls: 'bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-200' },
  approved: { label: 'Approuvée', cls: 'bg-sky-100 text-sky-800 dark:bg-sky-900/40 dark:text-sky-200' },
  completed: { label: 'Réalisée', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200' },
  rejected: { label: 'Refusée', cls: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-200' },
  cancelled: { label: 'Annulée', cls: 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-400' },
};

const POSTER_BADGE: Record<ClubActivity['poster_status'], { label: string; cls: string }> = {
  none: { label: 'Sans affiche', cls: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400' },
  pending_review: { label: 'Affiche à valider', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300' },
  approved: { label: 'Affiche validée ✓', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300' },
  changes_requested: { label: 'Affiche à corriger', cls: 'bg-rose-100 text-rose-800 dark:bg-rose-900/40 dark:text-rose-300' },
};

export const AdminClubCommunicationHubPage: React.FC<{ initialTab?: HubTab }> = ({ initialTab = 'activities' }) => {
  const [data, setData] = useState<HubOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [lastSyncAt, setLastSyncAt] = useState<string>('');
  const [activeTab, setActiveTab] = useState<HubTab>(initialTab);
  const [showExportsMenu, setShowExportsMenu] = useState(false);
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [academicYear, setAcademicYear] = useState<string>('all');
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);
  const [showCreateAct, setShowCreateAct] = useState(false);
  const [editingBudgetClub, setEditingBudgetClub] = useState<ClubStat | null>(null);
  const [budgetForm, setBudgetForm] = useState({ allocated_budget_dh: 15000, sponsoring_dh: 0, notes: '' });
  const [saving, setSaving] = useState(false);

  const [actForm, setActForm] = useState({
    club_id: 0,
    title: '',
    type: 'Conférence / Séminaire',
    event_date: new Date().toISOString().slice(0, 10),
    start_time: '14:00',
    end_time: '18:00',
    location: 'Amphithéâtre A',
    external_location: '',
    description: '',
    estimated_budget_dh: 0,
    expected_participants: 100,
    sponsors: '',
  });

  const loadOverview = useCallback(async (silent = false) => {
    try {
      const qs = academicYear && academicYear !== 'all' ? `?academic_year=${encodeURIComponent(academicYear)}` : '';
      const res = await api.get(`/clubs/communication/overview${qs}`);
      const payload = res.data?.data as HubOverview;
      setData(payload);
      setLastSyncAt(new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' }));
      if (payload?.clubs?.length) {
        setActForm((f) => (f.club_id === 0 ? { ...f, club_id: payload.clubs[0].id } : f));
      }
    } catch (err: any) {
      if (err?.code === 'ERR_CANCELED' || err?.name === 'CanceledError') return;
      if (!silent) {
        toast.error('Impossible de charger le Hub Communication & Clubs.', { id: 'club-hub-overview-err' });
      }
    } finally {
      setLoading(false);
    }
  }, [academicYear]);

  useEffect(() => {
    void loadOverview(false);
    const onRealtime = () => {
      void loadOverview(true);
    };
    window.addEventListener('encg:club-realtime-update', onRealtime);
    window.addEventListener('focus', onRealtime);
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void loadOverview(true);
      }
    }, 15000);
    return () => {
      window.removeEventListener('encg:club-realtime-update', onRealtime);
      window.removeEventListener('focus', onRealtime);
      window.clearInterval(interval);
    };
  }, [loadOverview]);

  const handleQuickApprovePoster = async (activityId: string) => {
    setSaving(true);
    try {
      await api.patch(`/clubs/communication/activities/${activityId}/poster-review`, {
        poster_status: 'approved',
        poster_feedback: 'Affiche conforme à la charte ENCG Fès.',
      });
      toast.success('Affiche validée ✓ — Le club a été notifié.');
      await loadOverview();
    } catch {
      toast.error('Impossible de valider l’affiche.');
    } finally {
      setSaving(false);
    }
  };

  const selectedActivity = useMemo(
    () => data?.activities.find((a) => a.id === selectedActivityId) || null,
    [data, selectedActivityId]
  );

  const filteredActivities = useMemo(() => {
    if (!data) return [];
    if (statusFilter === 'all') return data.activities;
    return data.activities.filter((a) => a.status === statusFilter);
  }, [data, statusFilter]);

  const pendingActivities = useMemo(
    () => (data?.activities || []).filter((a) => a.status === 'pending'),
    [data]
  );

  const pendingReceiptsCount = useMemo(() => {
    let count = 0;
    (data?.activities || []).forEach((a) => {
      (a.expenses || []).forEach((e) => {
        if (e.receipt_url && (!e.receipt_status || e.receipt_status === 'pending')) count++;
      });
    });
    return count;
  }, [data]);

  const handleQuickActivityDecision = async (activityId: string, decision: 'approved' | 'rejected') => {
    setSaving(true);
    try {
      await api.patch(`/clubs/communication/activities/${activityId}`, {
        status: decision,
        admin_note: decision === 'approved'
          ? 'Activité approuvée par l’Agent Communication.'
          : 'Activité refusée par le Service Communication.',
      });
      toast.success(decision === 'approved' ? 'Activité approuvée et club notifié !' : 'Activité refusée.');
      await loadOverview();
    } catch {
      toast.error('Impossible de mettre à jour le statut.');
    } finally {
      setSaving(false);
    }
  };

  const conflictActivityIds = useMemo(() => {
    const s = new Set<string>();
    (data?.conflicts || []).forEach((c) => c.activity_ids.forEach((id) => s.add(id)));
    return s;
  }, [data]);

  const liveCreateConflicts = useMemo(() => {
    if (!data || !actForm.event_date) return [];
    return data.activities.filter(
      (a) => a.status !== 'rejected' && a.event_date === actForm.event_date
    );
  }, [data, actForm.event_date]);

  const handleDownloadExcel = async () => {
    try {
      const res = await api.get('/clubs/communication/budgets-excel', { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `Bilan_Budgets_Clubs_ENCG_Fes_${new Date().getFullYear()}.xlsx`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Export Excel comptable téléchargé !');
    } catch {
      toast.error('Impossible d’exporter le fichier Excel.');
    }
  };

  const handleDownloadReceiptsZip = async () => {
    try {
      const qs = academicYear && academicYear !== 'all' ? `?academic_year=${encodeURIComponent(academicYear)}` : '';
      const res = await api.get(`/clubs/communication/receipts-zip${qs}`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/zip' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = `Dossier_Factures_Clubs_ENCG_Fes_${academicYear === 'all' ? new Date().getFullYear() : academicYear}.zip`;
      a.click();
      URL.revokeObjectURL(url);
      toast.success('Dossier ZIP des factures téléchargé !');
    } catch {
      toast.error('Aucune facture disponible pour cet export ZIP.');
    }
  };

  const handleDownloadPdf = async (endpoint: string, label: string) => {
    await openPdfBlobSafe(endpoint, label);
  };

  const handleCreateActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!actForm.club_id) {
      toast.error('Sélectionnez un club.');
      return;
    }
    const isExternal = actForm.location === '__EXTERNAL__';
    const resolvedLocation = isExternal
      ? (actForm.external_location.trim() ? `Externe — ${actForm.external_location.trim()}` : '')
      : actForm.location;
    if (!resolvedLocation) {
      toast.error('Veuillez préciser le lieu exact hors campus.');
      return;
    }
    setSaving(true);
    try {
      await api.post('/clubs/communication/activities', {
        ...actForm,
        location: resolvedLocation,
      });
      toast.success('Activité enregistrée !');
      setShowCreateAct(false);
      setActForm((f) => ({ ...f, title: '', description: '', sponsors: '', external_location: '' }));
      await loadOverview();
      setActiveTab('activities');
    } catch {
      toast.error('Erreur lors de la création de l’activité.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingBudgetClub) return;
    setSaving(true);
    try {
      await api.patch(`/clubs/communication/clubs/${editingBudgetClub.id}/budget`, budgetForm);
      toast.success('Budget du club mis à jour.');
      setEditingBudgetClub(null);
      await loadOverview();
    } catch {
      toast.error('Erreur mise à jour budget.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="p-8 flex items-center justify-center text-slate-500 text-sm">
        <RefreshCw className="w-5 h-5 animate-spin mr-2" /> Chargement du Hub Communication &amp; Vie Associative...
      </div>
    );
  }

  const kpis = data?.kpis;

  return (
    <div className="space-y-6 pb-10">
      {/* Sleek Executive Header — Clean & Focused */}
      <div className="relative rounded-2xl bg-gradient-to-br from-[#0c2340] via-[#13325b] to-[#0a1c33] text-white p-5 sm:p-6 shadow-md border border-amber-400/20">
        <div className="absolute inset-x-0 top-0 h-1 rounded-t-2xl bg-gradient-to-r from-amber-400 via-emerald-400 to-amber-500" />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400/15 border border-amber-400/30 text-amber-300 text-[10px] font-bold uppercase tracking-wider">
                <Sparkles className="w-3 h-3" /> Service Communication &amp; Vie Associative · ENCG Fès
              </span>
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-200 text-[10px] font-bold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" /> En direct
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-extrabold tracking-tight">
                Gestion des Clubs &amp; Événements
              </h1>
              <button
                type="button"
                onClick={() => void loadOverview()}
                title="Synchronisation temps réel active — cliquez pour actualiser immédiatement"
                className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-emerald-200 text-[10px] font-bold transition cursor-pointer"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                Temps réel{lastSyncAt ? ` · ${lastSyncAt}` : ''}
              </button>
            </div>
            <p className="text-xs text-slate-300">
              Validez les activités et affiches, suivez les programmes annuels et consultez les archives par club.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Année Universitaire"
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/15 border border-white/20 text-white text-xs font-bold focus:outline-none cursor-pointer"
            >
              <option value="all" className="text-slate-900">Toutes les années</option>
              {(data?.available_years || []).map((yr) => (
                <option key={yr} value={yr} className="text-slate-900">Année {yr}</option>
              ))}
            </select>

            {/* Unified Exports Dropdown */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowExportsMenu((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/20 border border-white/20 text-white text-xs font-bold transition cursor-pointer"
              >
                <Download className="w-4 h-4 text-amber-300" />
                <span>Exports</span>
                <ChevronDown className="w-3.5 h-3.5 opacity-80" />
              </button>
              {showExportsMenu && (
                <div
                  className="absolute right-0 mt-2 w-56 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 shadow-xl py-1.5 z-40 text-slate-800 dark:text-slate-100"
                  onMouseLeave={() => setShowExportsMenu(false)}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportsMenu(false);
                      void handleDownloadPdf(
                        `/clubs/communication/annual-report-pdf${academicYear !== 'all' ? `?academic_year=${encodeURIComponent(academicYear)}` : ''}`,
                        'Rapport Annuel'
                      );
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                  >
                    <FileText className="w-4 h-4 text-amber-500 shrink-0" />
                    <span>Rapport Annuel (PDF)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportsMenu(false);
                      void handleDownloadExcel();
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                    <span>Bilan Budgets (Excel .xlsx)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportsMenu(false);
                      void handleDownloadReceiptsZip();
                    }}
                    className="w-full px-3.5 py-2.5 text-left text-xs font-bold hover:bg-slate-50 dark:hover:bg-slate-800 flex items-center gap-2.5"
                  >
                    <Download className="w-4 h-4 text-indigo-600 shrink-0" />
                    <span>Dossier Factures (.ZIP)</span>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowCreateAct(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-[#0c2340] text-xs font-extrabold shadow-md transition cursor-pointer"
            >
              <Plus className="w-4 h-4" /> Nouvelle Activité
            </button>
          </div>
        </div>
      </div>

      {/* 4 Actionable KPI Cards — Click to Jump Directly */}
      {(() => {
        const totalActionsPending =
          pendingActivities.length +
          (kpis?.posters_pending_count ?? 0) +
          (kpis?.pending_annual_programs_count ?? 0) +
          (kpis?.pending_creation_requests_count ?? 0) +
          (kpis?.pending_passation_requests_count ?? 0);
        const budgetPct = (kpis?.total_budget_dh ?? 0) > 0
          ? Math.min(100, Math.round(((kpis?.total_spent_dh ?? 0) / (kpis?.total_budget_dh ?? 1)) * 100))
          : 0;
        return (
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <button
              type="button"
              onClick={() => {
                if ((kpis?.pending_annual_programs_count ?? 0) > 0) setActiveTab('annual_programs');
                else if (pendingActivities.length > 0 || (kpis?.posters_pending_count ?? 0) > 0) setActiveTab('activities');
                else setActiveTab('governance');
              }}
              className={`text-left rounded-2xl border p-4 shadow-xs transition hover:shadow-md cursor-pointer ${
                totalActionsPending > 0
                  ? 'bg-amber-50/70 dark:bg-amber-950/20 border-amber-300 dark:border-amber-800'
                  : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between text-xs font-bold text-slate-500">
                <span>À Valider</span>
                <AlertTriangle className={`w-4 h-4 ${totalActionsPending > 0 ? 'text-amber-500' : 'text-emerald-500'}`} />
              </div>
              <div className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                {totalActionsPending}
              </div>
              <div className={`text-[11px] mt-0.5 font-semibold truncate ${totalActionsPending > 0 ? 'text-amber-700 dark:text-amber-300' : 'text-emerald-600'}`}>
                {totalActionsPending > 0
                  ? `${kpis?.posters_pending_count ?? 0} affiche(s) · ${pendingActivities.length} activité(s)`
                  : '✓ Tout est à jour'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab((kpis?.conflicts_count ?? 0) > 0 ? 'calendar' : 'activities')}
              className="text-left bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs hover:shadow-md hover:border-sky-300 transition cursor-pointer"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 font-bold">
                <span>Événements</span>
                <Calendar className="w-4 h-4 text-sky-500" />
              </div>
              <div className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                {kpis?.total_activities ?? 0} <span className="text-xs font-semibold text-slate-400">({kpis?.completed_activities ?? 0} clôturés)</span>
              </div>
              <div className={`text-[11px] mt-0.5 font-semibold truncate ${(kpis?.conflicts_count ?? 0) > 0 ? 'text-rose-600' : 'text-emerald-600'}`}>
                {(kpis?.conflicts_count ?? 0) > 0 ? `⚠ ${kpis?.conflicts_count} conflit(s) calendrier` : '✓ Aucun conflit salle'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('archives')}
              className="text-left bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs hover:shadow-md hover:border-emerald-300 transition cursor-pointer"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 font-bold">
                <span>Clubs &amp; Participants</span>
                <Users className="w-4 h-4 text-emerald-500" />
              </div>
              <div className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                {kpis?.active_clubs ?? 0} <span className="text-xs font-semibold text-slate-400">clubs</span>
              </div>
              <div className="text-[11px] text-slate-500 font-semibold mt-0.5 truncate">
                {(kpis?.total_participants ?? 0).toLocaleString('fr-FR')} participants cumulés
              </div>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('budgets')}
              className="text-left bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-xs hover:shadow-md hover:border-indigo-300 transition cursor-pointer"
            >
              <div className="flex items-center justify-between text-xs text-slate-500 font-bold">
                <span>Budget Consommé</span>
                <Wallet className="w-4 h-4 text-indigo-500" />
              </div>
              <div className="text-2xl font-black text-slate-900 dark:text-white mt-1 tabular-nums">
                {(kpis?.total_spent_dh ?? 0).toLocaleString('fr-FR')} <span className="text-xs font-bold">DH</span>
              </div>
              <div className="mt-1.5 w-full h-1.5 bg-slate-100 dark:bg-slate-800 rounded-full overflow-hidden">
                <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${budgetPct}%` }} />
              </div>
              <div className="text-[10px] text-emerald-600 font-bold mt-1 truncate">
                Reste : {(kpis?.remaining_budget_dh ?? 0).toLocaleString('fr-FR')} DH ({100 - budgetPct}%)
              </div>
            </button>
          </div>
        );
      })()}

      {/* Urgent Action Queue — Immediately Catches Agent Communication's Attention */}
      {(pendingActivities.length > 0 ||
        (kpis?.posters_pending_count ?? 0) > 0 ||
        ((kpis?.pending_creation_requests_count ?? 0) + (kpis?.pending_passation_requests_count ?? 0)) > 0 ||
        pendingReceiptsCount > 0) && (
        <div className="rounded-2xl border-2 border-amber-400/80 dark:border-amber-600/70 bg-gradient-to-r from-amber-50 via-white to-amber-50/60 dark:from-amber-950/30 dark:via-slate-900 dark:to-amber-950/20 p-4 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-2.5 w-2.5 rounded-full bg-amber-500 animate-ping" />
              <h2 className="text-xs sm:text-sm font-extrabold text-[#0c2340] dark:text-amber-200 uppercase tracking-wide">
                Demandes en Attente — Action Requise
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
              {pendingActivities.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('pending');
                    setActiveTab('activities');
                  }}
                  className="px-2.5 py-1 rounded-full bg-amber-400 text-[#0c2340] hover:bg-amber-300 transition"
                >
                  {pendingActivities.length} activité(s) à approuver
                </button>
              )}
              {(kpis?.posters_pending_count ?? 0) > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    setStatusFilter('all');
                    setActiveTab('activities');
                  }}
                  className="px-2.5 py-1 rounded-full bg-sky-100 text-sky-900 hover:bg-sky-200 transition"
                >
                  {kpis?.posters_pending_count} affiche(s) à valider
                </button>
              )}
              {((kpis?.pending_creation_requests_count ?? 0) + (kpis?.pending_passation_requests_count ?? 0)) > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('governance')}
                  className="px-2.5 py-1 rounded-full bg-indigo-100 text-indigo-900 hover:bg-indigo-200 transition"
                >
                  {(kpis?.pending_creation_requests_count ?? 0) + (kpis?.pending_passation_requests_count ?? 0)} création/passation
                </button>
              )}
              {pendingReceiptsCount > 0 && (
                <button
                  type="button"
                  onClick={() => setActiveTab('activities')}
                  className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 hover:bg-emerald-200 transition"
                >
                  {pendingReceiptsCount} facture(s) à vérifier
                </button>
              )}
            </div>
          </div>

          {pendingActivities.length > 0 && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-2.5">
              {pendingActivities.slice(0, 4).map((act) => (
                <div
                  key={act.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-white dark:bg-slate-900 border border-amber-200 dark:border-amber-800/60 px-3.5 py-2.5 shadow-xs"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[9px] font-extrabold uppercase">
                        Nouvelle demande
                      </span>
                      <span className="text-[11px] font-bold text-slate-500 truncate">{act.club_name}</span>
                    </div>
                    <div className="font-extrabold text-xs text-slate-900 dark:text-white truncate mt-0.5">
                      {act.title}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {act.event_date} · {act.location} · {act.estimated_budget_dh.toLocaleString('fr-FR')} DH
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => void handleQuickActivityDecision(act.id, 'approved')}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold transition disabled:opacity-50"
                    >
                      ✓ Approuver
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedActivityId(act.id)}
                      className="px-2.5 py-1.5 rounded-lg bg-[#0c2340] hover:bg-[#16365f] text-amber-300 text-[11px] font-bold transition"
                    >
                      Examiner
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Simplified 5-Pillar Executive Navigation (Clean, Intuitive & Zero Clutter) */}
      {(() => {
        type Pillar = {
          id: string;
          label: string;
          icon: typeof Calendar;
          defaultTab: HubTab;
          tabs: { id: HubTab; label: string; icon: typeof Calendar; badge?: string | null }[];
          badge?: string | null;
          badgeCls?: string;
        };

        const actBadgeCount = (kpis?.pending_requests ?? 0) + (kpis?.posters_pending_count ?? 0) + (kpis?.pending_annual_programs_count ?? 0) + (kpis?.conflicts_count ?? 0);
        const clubGovCount = (kpis?.pending_creation_requests_count ?? 0) + (kpis?.pending_passation_requests_count ?? 0);

        const pillars: Pillar[] = [
          {
            id: 'events',
            label: 'Activités & Validation',
            icon: Camera,
            defaultTab: 'activities',
            badge: actBadgeCount > 0 ? String(actBadgeCount) : null,
            badgeCls: 'bg-amber-400 text-[#0c2340]',
            tabs: [
              { id: 'activities', label: 'Activités & Affiches', icon: Camera, badge: String(data?.activities.length ?? 0) },
              { id: 'annual_programs', label: 'Programmes Annuels', icon: ClipboardList, badge: (kpis?.pending_annual_programs_count ?? 0) > 0 ? `${kpis?.pending_annual_programs_count} nouveau` : ((data?.annual_programs?.length ?? 0) > 0 ? String(data?.annual_programs?.length) : null) },
              { id: 'calendar', label: 'Calendrier & Conflits', icon: Calendar, badge: (kpis?.conflicts_count ?? 0) > 0 ? `⚠ ${kpis?.conflicts_count}` : null },
            ],
          },
          {
            id: 'clubs',
            label: 'Clubs & Archives',
            icon: Archive,
            defaultTab: 'archives',
            badge: clubGovCount > 0 ? String(clubGovCount) : null,
            badgeCls: 'bg-indigo-500 text-white',
            tabs: [
              { id: 'archives', label: 'Archives par Club', icon: Archive, badge: String(kpis?.archived_activities ?? kpis?.completed_activities ?? 0) },
              { id: 'ranking', label: 'Classement & Agréments', icon: Trophy },
              { id: 'governance', label: 'Créations & Passations', icon: Crown, badge: clubGovCount > 0 ? String(clubGovCount) : null },
              { id: 'identity', label: 'Identité & Logos', icon: Sparkles },
            ],
          },
          {
            id: 'messages',
            label: 'Messagerie',
            icon: MessageSquare,
            defaultTab: 'messages',
            badge: (kpis?.replied_threads_count ?? 0) > 0 ? `${kpis?.replied_threads_count}✓` : null,
            badgeCls: 'bg-emerald-500 text-white',
            tabs: [
              { id: 'messages', label: 'Messagerie & Formulaires', icon: MessageSquare },
            ],
          },
          {
            id: 'finance',
            label: 'Finances & Sponsors',
            icon: DollarSign,
            defaultTab: 'budgets',
            badge: (kpis?.pending_applications_count ?? 0) > 0 ? String(kpis?.pending_applications_count) : null,
            badgeCls: 'bg-indigo-500 text-white',
            tabs: [
              { id: 'budgets', label: 'Budgets & Dépenses', icon: DollarSign },
              { id: 'growth', label: 'Sponsors & Recrutement', icon: Briefcase, badge: (kpis?.pending_applications_count ?? 0) > 0 ? String(kpis?.pending_applications_count) : null },
            ],
          },
          {
            id: 'logistics',
            label: 'Matériel & TV',
            icon: Package,
            defaultTab: 'equipment',
            badge: (kpis?.overdue_equipment_count ?? 0) > 0 ? `⚠ ${kpis?.overdue_equipment_count}` : null,
            badgeCls: 'bg-rose-500 text-white',
            tabs: [
              { id: 'equipment', label: 'Matériel, Badges & TV', icon: Package },
            ],
          },
        ];

        const activePillar = pillars.find((p) => p.tabs.some((t) => t.id === activeTab)) || pillars[0];

        return (
          <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-2.5 shadow-sm space-y-2.5">
            {/* Primary 5 Pillars */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-1.5">
              {pillars.map((p) => {
                const Icon = p.icon;
                const isActive = activePillar.id === p.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setActiveTab(p.defaultTab)}
                    className={`flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl text-xs font-extrabold transition cursor-pointer ${
                      isActive
                        ? 'bg-[#0c2340] text-white shadow-sm ring-2 ring-amber-400/50'
                        : 'bg-slate-50 dark:bg-slate-800/50 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800'
                    }`}
                  >
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-amber-300' : 'text-slate-500 dark:text-slate-400'}`} />
                      <span className="truncate">{p.label}</span>
                    </span>
                    {p.badge && (
                      <span className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${isActive ? 'bg-amber-400 text-[#0c2340]' : (p.badgeCls || 'bg-slate-200 text-slate-800')}`}>
                        {p.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* Clean Contextual Sub-Navigation (only when pillar has > 1 view) */}
            {activePillar.tabs.length > 1 && (
              <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                {activePillar.tabs.map((sub) => {
                  const SubIcon = sub.icon;
                  const isSubActive = activeTab === sub.id;
                  return (
                    <button
                      key={sub.id}
                      type="button"
                      onClick={() => setActiveTab(sub.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                        isSubActive
                          ? 'bg-amber-100 dark:bg-amber-950/60 text-[#0c2340] dark:text-amber-200 border border-amber-300 dark:border-amber-700'
                          : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                      }`}
                    >
                      <SubIcon className="w-3.5 h-3.5" />
                      <span>{sub.label}</span>
                      {sub.badge && (
                        <span className="px-1.5 py-0.2 rounded-full text-[10px] font-extrabold bg-white/80 dark:bg-slate-900 text-slate-700 dark:text-slate-200">
                          {sub.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })()}

      {/* TAB 1: RANKING */}
      {activeTab === 'ranking' && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 overflow-hidden shadow-sm">
          {/* Mobile Club Ranking Cards (< lg) */}
          <div className="lg:hidden p-3.5 space-y-3">
            {(data?.clubs || []).map((club) => (
              <div key={club.id} className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 p-3.5 space-y-3">
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full font-extrabold text-xs shrink-0 ${
                      club.rank === 1 ? 'bg-amber-400 text-[#0c2340]' :
                      club.rank === 2 ? 'bg-slate-200 text-slate-800' :
                      club.rank === 3 ? 'bg-amber-700/20 text-amber-800' :
                      'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                    }`}>
                      #{club.rank}
                    </span>
                    <div className="min-w-0">
                      <div className="font-bold text-sm text-slate-900 dark:text-white truncate">{club.name}</div>
                      <div className="text-[11px] text-slate-500 truncate">{club.category}</div>
                    </div>
                  </div>
                  <span className="shrink-0 px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 font-extrabold text-xs">
                    {club.activity_score} pts
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 bg-white dark:bg-slate-900/80 rounded-xl p-2.5 border border-slate-200/70 dark:border-slate-800 text-center">
                  <div>
                    <div className="text-[9px] font-bold uppercase text-slate-400">Activités</div>
                    <div className="font-bold text-xs text-slate-800 dark:text-white mt-0.5">{club.activities_completed}/{club.activities_total}</div>
                  </div>
                  <div>
                    <div className="text-[9px] font-bold uppercase text-slate-400">Participants</div>
                    <div className="font-bold text-xs text-slate-800 dark:text-white mt-0.5">{club.total_participants}</div>
                  </div>
                  <div>
                    <div className="text-[9px] font-bold uppercase text-slate-400">Budget</div>
                    <div className="font-bold text-xs text-slate-800 dark:text-white mt-0.5">{club.total_spent_dh.toLocaleString('fr-FR')} DH</div>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => void handleDownloadPdf(`/communication/clubs/${club.id}/agrement-pdf`, 'Agrément Club')}
                  className="w-full py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Award className="w-3.5 h-3.5 text-amber-500" /> Télécharger Agrément PDF
                </button>
              </div>
            ))}
          </div>

          {/* Desktop Table (lg+) */}
          <div className="hidden lg:block overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 dark:bg-slate-800/70 text-[11px] uppercase text-slate-500 font-bold">
                <tr>
                  <th className="px-4 py-3">Rang</th>
                  <th className="px-4 py-3">Club &amp; Slogan</th>
                  <th className="px-4 py-3 text-right">Score</th>
                  <th className="px-4 py-3 text-right">Activités</th>
                  <th className="px-4 py-3 text-right">Participants</th>
                  <th className="px-4 py-3 text-right">Dépensé / Budget</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {(data?.clubs || []).map((club) => (
                  <tr key={club.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                    <td className="px-4 py-3">
                      <span className={`inline-flex items-center justify-center w-7 h-7 rounded-full font-extrabold text-xs ${
                        club.rank === 1 ? 'bg-amber-400 text-[#0c2340]' :
                        club.rank === 2 ? 'bg-slate-200 text-slate-800' :
                        club.rank === 3 ? 'bg-amber-700/20 text-amber-800' :
                        'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}>
                        #{club.rank}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {club.logo_url ? (
                          <img src={club.logo_url} alt={club.name} className="w-9 h-9 rounded-xl object-contain bg-slate-50 border border-slate-200 p-0.5" />
                        ) : (
                          <div className="w-9 h-9 rounded-xl bg-[#0c2340]/10 text-[#0c2340] dark:text-amber-300 flex items-center justify-center font-extrabold text-xs">
                            {club.name.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <div className="font-bold text-slate-900 dark:text-white">{club.name}</div>
                          <div className="text-[11px] text-slate-500">
                            {club.category}{club.slogan ? ` · « ${club.slogan} »` : ''}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <span className="px-2.5 py-1 rounded-full bg-indigo-50 dark:bg-indigo-900/30 text-indigo-700 dark:text-indigo-300 font-extrabold">
                        {club.activity_score} pts
                      </span>
                      {club.avg_rating > 0 && (
                        <div className="inline-flex items-center gap-0.5 ml-1.5 text-[11px] font-bold text-amber-600">
                          <Star className="w-3 h-3 fill-amber-400 text-amber-500" /> {club.avg_rating}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">
                      {club.activities_completed} / {club.activities_total}
                    </td>
                    <td className="px-4 py-3 text-right font-semibold">{club.total_participants}</td>
                    <td className="px-4 py-3 text-right">
                      <div className="font-bold">{club.total_spent_dh.toLocaleString('fr-FR')} DH</div>
                      <div className="text-[10px] text-slate-400">sur {club.total_budget_dh.toLocaleString('fr-FR')} DH</div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => void handleDownloadPdf(`/communication/clubs/${club.id}/agrement-pdf`, 'Agrément Club')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 text-[11px] font-bold"
                      >
                        <Award className="w-3.5 h-3.5 text-amber-500" /> Agrément PDF
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 1B: CLUB CREATION REQUESTS, PASSATIONS & PRESIDENT APPOINTMENT */}
      {activeTab === 'governance' && (
        <ClubGovernanceCreationsTab
          clubs={data?.clubs || []}
          creationRequests={data?.creation_requests || []}
          passationRequests={data?.passation_requests || []}
          onRefresh={loadOverview}
        />
      )}

      {/* TAB 2: CLUB IDENTITY */}
      {activeTab === 'identity' && (
        <ClubIdentityTab
          clubs={data?.clubs || []}
          creationRequests={data?.creation_requests || []}
          onRefresh={loadOverview}
        />
      )}

      {/* TAB 3: ACTIVITIES, POSTERS & QR */}
      {activeTab === 'activities' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-1.5 bg-white dark:bg-slate-900 p-2 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-xs">
            {(['all', 'pending', 'changes_requested', 'approved', 'completed', 'rejected'] as const).map((st) => {
              const cnt = st === 'all' ? (data?.activities.length ?? 0) : (data?.activities || []).filter((a) => a.status === st).length;
              return (
                <button
                  key={st}
                  type="button"
                  onClick={() => setStatusFilter(st)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition cursor-pointer ${
                    statusFilter === st
                      ? 'bg-[#0B1F3F] text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <span>{st === 'all' ? 'Toutes' : STATUS_BADGE[st].label}</span>
                  <span className={`px-1.5 py-0.2 rounded-full text-[10px] font-extrabold ${
                    statusFilter === st ? 'bg-amber-400 text-[#0B1F3F]' : 'bg-slate-100 dark:bg-slate-800 text-slate-500'
                  }`}>
                    {cnt}
                  </span>
                </button>
              );
            })}
          </div>

          {filteredActivities.length === 0 ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-dashed border-slate-300 dark:border-slate-700 p-10 text-center text-sm text-slate-500">
              Aucune activité dans cette catégorie. Cliquez sur « Nouvelle Activité » pour en enregistrer une.
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {filteredActivities.map((act) => {
                const st = STATUS_BADGE[act.status] || STATUS_BADGE.pending;
                const pst = POSTER_BADGE[act.poster_status];
                const hasConflict = conflictActivityIds.has(act.id);
                const phaseStep = act.status === 'completed' || act.is_archived ? 3 : act.status === 'approved' ? 2 : 1;
                const topBorder =
                  act.status === 'completed'
                    ? 'border-t-4 border-t-emerald-500'
                    : act.status === 'approved'
                      ? 'border-t-4 border-t-sky-500'
                      : act.status === 'rejected'
                        ? 'border-t-4 border-t-rose-500'
                        : 'border-t-4 border-t-amber-400';
                return (
                  <div
                    key={act.id}
                    className={`bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 ${topBorder} p-5 shadow-sm hover:shadow-md transition flex flex-col gap-3.5`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5 mb-1.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold ${st.cls}`}>{st.label}</span>
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${pst.cls}`}>{pst.label}</span>
                          {hasConflict && (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800">
                              <AlertTriangle className="w-3 h-3" /> Conflit date
                            </span>
                          )}
                        </div>
                        <h3 className="font-extrabold text-slate-900 dark:text-white text-base leading-snug">{act.title}</h3>
                        <div className="text-xs text-slate-500 flex flex-wrap items-center gap-x-2.5 gap-y-1 mt-1">
                          <span className="font-bold text-[#0B1F3F] dark:text-amber-300">{act.club_name}</span>
                          <span>· {act.event_date} ({act.start_time})</span>
                          <span className="inline-flex items-center gap-0.5"><MapPin className="w-3 h-3 text-rose-500" /> {act.location}</span>
                        </div>
                      </div>
                      {act.poster_url && (
                        <img
                          src={act.poster_url}
                          alt={act.title}
                          onClick={() => setSelectedActivityId(act.id)}
                          className="w-14 h-16 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0 cursor-pointer hover:opacity-90 shadow-xs"
                          title="Voir l'affiche"
                        />
                      )}
                    </div>

                    {/* Mini 3-Phase Visual Stepper */}
                    <div className="grid grid-cols-3 gap-1.5 text-[10px] font-bold">
                      <div className="px-2 py-1 rounded-lg text-center bg-amber-100 text-amber-900 dark:bg-amber-950/50 dark:text-amber-200">
                        1. Avant ✓
                      </div>
                      <div className={`px-2 py-1 rounded-lg text-center ${phaseStep >= 2 ? 'bg-sky-100 text-sky-900 dark:bg-sky-950/50 dark:text-sky-200' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
                        {phaseStep >= 2 ? '2. Pendant ✓' : '2. Pendant 🔒'}
                      </div>
                      <div className={`px-2 py-1 rounded-lg text-center ${phaseStep >= 3 ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950/50 dark:text-emerald-200' : 'bg-slate-100 dark:bg-slate-800 text-slate-400'}`}>
                        {phaseStep >= 3 ? '3. Archivé ✓' : phaseStep >= 2 ? '3. Après' : '3. Après 🔒'}
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-2 text-center bg-slate-50 dark:bg-slate-800/50 rounded-xl p-2 text-[11px]">
                      <div>
                        <div className="font-extrabold text-slate-900 dark:text-white">{act.participants_count + act.external_guests_count}</div>
                        <div className="text-slate-500">Participants</div>
                      </div>
                      <div>
                        <div className="font-extrabold text-slate-900 dark:text-white">{act.checked_in_count}</div>
                        <div className="text-slate-500">Scans QR</div>
                      </div>
                      <div>
                        <div className="font-extrabold text-slate-900 dark:text-white">{act.total_spent_dh.toLocaleString('fr-FR')} DH</div>
                        <div className="text-slate-500">Dépensé</div>
                      </div>
                      <div>
                        <div className="font-extrabold text-slate-900 dark:text-white">{act.photos_count}</div>
                        <div className="text-slate-500">Photos</div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {(act.status === 'pending' || act.status === 'changes_requested') && (
                          <>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void handleQuickActivityDecision(act.id, 'approved')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold disabled:opacity-50"
                            >
                              ✓ Approuver
                            </button>
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => void handleQuickActivityDecision(act.id, 'rejected')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-100 hover:bg-rose-200 text-rose-800 text-xs font-bold disabled:opacity-50"
                            >
                              ✕ Refuser
                            </button>
                          </>
                        )}
                        {act.poster_status === 'pending_review' && (
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() => void handleQuickApprovePoster(act.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold disabled:opacity-50"
                          >
                            ✓ Valider Affiche
                          </button>
                        )}
                        {(act.status === 'approved' || act.status === 'completed') && (
                          <button
                            type="button"
                            onClick={() => void handleDownloadPdf(`/clubs/communication/activities/${act.id}/authorization-pdf`, 'Autorisation')}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-bold"
                          >
                            <FileText className="w-3.5 h-3.5 text-amber-600" /> Autorisation PDF
                          </button>
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedActivityId(act.id)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-white text-xs font-bold"
                      >
                        <QrCode className="w-3.5 h-3.5 text-amber-300" /> Ouvrir Dossier 3 Phases
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: CALENDAR ANTI-CONFLIT */}
      {activeTab === 'calendar' && (
        <ClubCalendarTab
          activities={data?.activities || []}
          conflicts={data?.conflicts || []}
          onSelectActivity={(act) => setSelectedActivityId(act.id)}
        />
      )}

      {/* TAB 5: BUDGETS */}
      {activeTab === 'budgets' && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {(data?.clubs || []).map((club) => (
            <div key={club.id} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 space-y-3 shadow-sm">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h3 className="font-bold text-slate-900 dark:text-white text-sm">{club.name}</h3>
                  <p className="text-[11px] text-slate-500">{club.category}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingBudgetClub(club);
                    setBudgetForm({
                      allocated_budget_dh: club.allocated_budget_dh,
                      sponsoring_dh: club.sponsoring_dh,
                      notes: club.budget_notes || '',
                    });
                  }}
                  className="px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-xs font-bold hover:bg-slate-200"
                >
                  Modifier
                </button>
              </div>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="bg-slate-50 dark:bg-slate-800/60 p-2 rounded-xl">
                  <div className="text-[10px] text-slate-500">Dotation + Spons.</div>
                  <div className="font-extrabold">{club.total_budget_dh.toLocaleString('fr-FR')} DH</div>
                </div>
                <div className="bg-rose-50 dark:bg-rose-950/30 p-2 rounded-xl">
                  <div className="text-[10px] text-rose-600">Dépensé</div>
                  <div className="font-extrabold text-rose-700 dark:text-rose-300">{club.total_spent_dh.toLocaleString('fr-FR')} DH</div>
                </div>
                <div className="bg-emerald-50 dark:bg-emerald-950/30 p-2 rounded-xl">
                  <div className="text-[10px] text-emerald-600">Reliquat</div>
                  <div className="font-extrabold text-emerald-700 dark:text-emerald-300">{club.remaining_budget_dh.toLocaleString('fr-FR')} DH</div>
                </div>
              </div>
              <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                <div
                  className={`h-full rounded-full ${club.budget_usage_pct > 85 ? 'bg-rose-500' : 'bg-[#0c2340] dark:bg-amber-400'}`}
                  style={{ width: `${Math.min(100, club.budget_usage_pct)}%` }}
                />
              </div>
              <div className="text-[11px] text-slate-500 flex justify-between">
                <span>Consommation : {club.budget_usage_pct}%</span>
                <span>Sponsoring : {club.sponsoring_dh.toLocaleString('fr-FR')} DH</span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* TAB 6: RECRUITMENT, SPONSORS & PASSATION */}
      {activeTab === 'growth' && (
        <ClubGrowthPassationTab
          clubs={data?.clubs || []}
          applications={data?.applications || []}
          sponsors={data?.sponsors || []}
          onRefresh={loadOverview}
        />
      )}

      {/* TAB 7: DIRECT MESSAGING & FORMS */}
      {activeTab === 'messages' && (
        <ClubMessagingTab
          clubs={data?.clubs || []}
          threads={data?.threads || []}
          onRefresh={loadOverview}
        />
      )}

      {/* TAB 8: EQUIPMENT STOCK, PVC BADGES, TV KIOSK & CLUB AWARDS */}
      {activeTab === 'equipment' && (
        <ClubEquipmentAndBadgesTab
          clubs={data?.clubs || []}
          equipment={data?.equipment || []}
          totalVotes={kpis?.total_award_votes ?? 0}
          onRefresh={loadOverview}
        />
      )}

      {/* TAB 9: PROGRAMMES ANNUELS (EX-GOOGLE FORM) */}
      {activeTab === 'annual_programs' && (
        <ClubAnnualProgramsTab
          programs={data?.annual_programs || []}
          onRefresh={loadOverview}
        />
      )}

      {/* TAB 10: ARCHIVES NUMÉRIQUES PAR CLUB (RECHERCHE MULTICRITÈRE) */}
      {activeTab === 'archives' && (
        <ClubArchivesTab
          clubs={data?.clubs || []}
          activities={data?.activities || []}
          availableYears={data?.available_years || ['2026/2027']}
          onSelectActivity={(id) => setSelectedActivityId(id)}
        />
      )}

      {/* ACTIVITY DETAIL MODAL */}
      {selectedActivity && (
        <ClubActivityDetailModal
          activity={selectedActivity}
          onClose={() => setSelectedActivityId(null)}
          onRefresh={loadOverview}
        />
      )}

      {/* CREATE ACTIVITY MODAL */}
      {showCreateAct && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateActivity}
            className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-lg p-6 space-y-4 shadow-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-bold text-base">Nouvelle Activité / Événement Club</h3>
              <button type="button" onClick={() => setShowCreateAct(false)} className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800">
                <X className="w-4 h-4" />
              </button>
            </div>

            {liveCreateConflicts.length > 0 && (
              <div className="rounded-xl border border-amber-300 bg-amber-50 dark:bg-amber-950/30 p-3 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <div>
                  <strong>Alerte Anti-Conflit :</strong> {liveCreateConflicts.length} événement(s) déjà prévu(s) le {actForm.event_date} ({liveCreateConflicts.map((c) => `${c.title} @ ${c.location}`).join(', ')}).
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1">Club organisateur *</label>
                <select
                  value={actForm.club_id}
                  onChange={(e) => setActForm({ ...actForm, club_id: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                >
                  {(data?.clubs || []).map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1">Titre de l’événement *</label>
                <input
                  required
                  value={actForm.title}
                  onChange={(e) => setActForm({ ...actForm, title: e.target.value })}
                  placeholder="Ex: Forum Entreprises & Carrières ENCG Fès"
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Date *</label>
                <input
                  required
                  type="date"
                  value={actForm.event_date}
                  onChange={(e) => setActForm({ ...actForm, event_date: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Lieu / Salle ENCG Fès *</label>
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
                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-amber-800 dark:text-amber-300 mb-1">
                    Lieu exact &amp; Adresse hors campus *
                  </label>
                  <input
                    required
                    value={actForm.external_location}
                    onChange={(e) => setActForm({ ...actForm, external_location: e.target.value })}
                    placeholder="Ex: Hôtel Marriott Jnan Palace Fès, Chambre de Commerce..."
                    className="w-full rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50/40 dark:bg-slate-800 px-3 py-2 text-sm"
                  />
                </div>
              )}
              <div>
                <label className="block text-xs font-bold mb-1">Heure début</label>
                <input
                  type="time"
                  value={actForm.start_time}
                  onChange={(e) => setActForm({ ...actForm, start_time: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Heure fin</label>
                <input
                  type="time"
                  value={actForm.end_time}
                  onChange={(e) => setActForm({ ...actForm, end_time: e.target.value })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Participants attendus</label>
                <input
                  type="number"
                  min={0}
                  value={actForm.expected_participants}
                  onChange={(e) => setActForm({ ...actForm, expected_participants: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold mb-1">Budget estimé (DH)</label>
                <input
                  type="number"
                  min={0}
                  value={actForm.estimated_budget_dh}
                  onChange={(e) => setActForm({ ...actForm, estimated_budget_dh: Number(e.target.value) })}
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-bold mb-1">Sponsors / Partenaires</label>
                <input
                  value={actForm.sponsors}
                  onChange={(e) => setActForm({ ...actForm, sponsors: e.target.value })}
                  placeholder="Ex: BMCE, OCP, Attijariwafa Bank..."
                  className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setShowCreateAct(false)} className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 text-xs font-bold">
                Annuler
              </button>
              <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-[#0c2340] text-white text-xs font-bold disabled:opacity-50">
                {saving ? 'Enregistrement...' : 'Créer l’activité'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* BUDGET MODAL */}
      {editingBudgetClub && (
        <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
          <form onSubmit={handleSaveBudget} className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-700 w-full max-w-md p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
              <h3 className="font-bold text-sm">Budget — {editingBudgetClub.name}</h3>
              <button type="button" onClick={() => setEditingBudgetClub(null)}><X className="w-4 h-4" /></button>
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Dotation annuelle ENCG (DH)</label>
              <input
                type="number"
                min={0}
                value={budgetForm.allocated_budget_dh}
                onChange={(e) => setBudgetForm({ ...budgetForm, allocated_budget_dh: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Sponsoring externe (DH)</label>
              <input
                type="number"
                min={0}
                value={budgetForm.sponsoring_dh}
                onChange={(e) => setBudgetForm({ ...budgetForm, sponsoring_dh: Number(e.target.value) })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold mb-1">Notes financières</label>
              <textarea
                rows={2}
                value={budgetForm.notes}
                onChange={(e) => setBudgetForm({ ...budgetForm, notes: e.target.value })}
                className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" onClick={() => setEditingBudgetClub(null)} className="px-4 py-2 rounded-xl border border-slate-200 text-xs font-bold">Annuler</button>
              <button type="submit" disabled={saving} className="px-4 py-2 rounded-xl bg-[#0c2340] text-white text-xs font-bold">Enregistrer</button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default AdminClubCommunicationHubPage;
