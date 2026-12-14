import React, { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Award,
  Calendar,
  Camera,
  CheckCircle2,
  Coins,
  FileDown,
  Image as ImageIcon,
  Loader2,
  MapPin,
  Mic,
  Plus,
  Receipt,
  Sparkles,
  Trash2,
  Trophy,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@/shared/lib/api';
import { ZelligeCornerWatermark, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';

interface SpeakerItem {
  name: string;
  role?: string;
  organization?: string;
}

interface ExpenseItem {
  id: string;
  category: string;
  label: string;
  amount_dh: number;
  receipt_ref?: string;
  expense_date?: string;
  recorded_by?: string;
}

interface PhotoItem {
  id: string;
  url: string;
  caption?: string;
  uploaded_at?: string;
}

interface ClubStatRow {
  id: number;
  rank: number;
  name: string;
  category: string;
  president_name: string;
  is_active: boolean;
  members_count: number;
  allocated_budget_dh: number;
  sponsoring_dh: number;
  total_budget_dh: number;
  total_spent_dh: number;
  remaining_budget_dh: number;
  budget_usage_pct: number;
  budget_notes?: string;
  activities_total: number;
  activities_completed: number;
  activities_pending: number;
  total_participants: number;
  total_speakers: number;
  total_photos: number;
  activity_score: number;
}

interface ClubActivityItem {
  id: string;
  club_id: number;
  club_name: string;
  club_category?: string;
  title: string;
  type: string;
  event_date: string;
  location: string;
  description?: string;
  estimated_budget_dh: number;
  expected_participants: number;
  participants_count: number;
  external_guests_count: number;
  speakers: SpeakerItem[];
  sponsors?: string;
  status: 'pending' | 'approved' | 'completed' | 'rejected';
  admin_note?: string;
  expenses: ExpenseItem[];
  total_spent_dh: number;
  photos: PhotoItem[];
  photos_count: number;
  submitted_by?: string;
}

interface OverviewData {
  kpis: {
    active_clubs: number;
    total_clubs: number;
    total_activities: number;
    pending_requests: number;
    completed_activities: number;
    total_participants: number;
    total_budget_dh: number;
    total_spent_dh: number;
    remaining_budget_dh: number;
  };
  clubs: ClubStatRow[];
  activities: ClubActivityItem[];
}

const ACTIVITY_TYPES = [
  'Conférence / Table ronde',
  'Forum Entreprises / Carrière',
  'Caravane Sociale / Solidaire',
  'Compétition / Hackathon',
  'Atelier / Formation',
  'Événement Culturel / Artistique',
  'Tournoi Sportif',
];

const EXPENSE_CATEGORIES = [
  'Logistique & Aménagement',
  'Sonorisation & Audiovisuel',
  'Communication & Affiches',
  'Pause-café & Restauration',
  'Transport & Caravane',
  'Trophées & Certificats',
  'Divers',
];

const STATUS_STYLE: Record<string, { label: string; cls: string }> = {
  pending: { label: 'En attente', cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/40 dark:text-amber-300' },
  approved: { label: 'Autorisée', cls: 'bg-blue-50 text-[#133A72] border-blue-200 dark:bg-blue-950/40 dark:text-blue-300' },
  completed: { label: 'Réalisée', cls: 'bg-emerald-50 text-[#006233] border-emerald-200 dark:bg-emerald-950/40 dark:text-emerald-300' },
  rejected: { label: 'Rejetée', cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/40 dark:text-rose-300' },
};

function fmtDh(n: number): string {
  return `${Math.round(n || 0).toLocaleString('fr-FR')} DH`;
}

export default function AdminClubCommunicationHubPage({
  initialTab = 'ranking',
}: {
  initialTab?: 'ranking' | 'activities' | 'budgets';
}) {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'ranking' | 'activities' | 'budgets'>(initialTab);
  const [filterClubId, setFilterClubId] = useState<string>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedActivityId, setSelectedActivityId] = useState<string | null>(null);
  const [budgetModalClub, setBudgetModalClub] = useState<ClubStatRow | null>(null);

  const [newAct, setNewAct] = useState({
    club_id: '',
    title: '',
    type: ACTIVITY_TYPES[0],
    event_date: new Date().toISOString().slice(0, 10),
    location: 'Amphithéâtre ENCG Fès',
    estimated_budget_dh: '3500',
    expected_participants: '120',
    sponsors: '',
    description: '',
    speakersText: '',
  });

  const [bilanForm, setBilanForm] = useState({
    participants_count: '0',
    external_guests_count: '0',
    sponsors: '',
    admin_note: '',
    speakerName: '',
    speakerRole: '',
    speakerOrg: '',
  });

  const [expenseForm, setExpenseForm] = useState({
    category: EXPENSE_CATEGORIES[0],
    label: '',
    amount_dh: '',
    receipt_ref: '',
  });

  const [budgetForm, setBudgetForm] = useState({
    allocated_budget_dh: '15000',
    sponsoring_dh: '0',
    notes: '',
  });

  const [busy, setBusy] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  const { data, isLoading } = useQuery<OverviewData>({
    queryKey: ['clubs-communication-overview'],
    queryFn: () => api.get('/clubs/communication/overview').then((res) => res.data.data),
  });

  const clubs = data?.clubs || [];
  const activities = data?.activities || [];
  const kpis = data?.kpis;
  const selectedActivity = activities.find((a) => a.id === selectedActivityId) || null;

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['clubs-communication-overview'] });

  const filteredActivities = activities.filter((a) => {
    if (filterClubId !== 'all' && String(a.club_id) !== filterClubId) return false;
    if (filterStatus !== 'all' && a.status !== filterStatus) return false;
    return true;
  });

  const openActivityModal = (act: ClubActivityItem) => {
    setSelectedActivityId(act.id);
    setBilanForm({
      participants_count: String(act.participants_count || 0),
      external_guests_count: String(act.external_guests_count || 0),
      sponsors: act.sponsors || '',
      admin_note: act.admin_note || '',
      speakerName: '',
      speakerRole: '',
      speakerOrg: '',
    });
  };

  const handleCreateActivity = async (e: React.FormEvent) => {
    e.preventDefault();
    const clubId = Number(newAct.club_id || clubs[0]?.id || 0);
    if (!clubId || !newAct.title.trim()) {
      toast.error('Veuillez sélectionner un club et saisir un titre.');
      return;
    }
    const speakers = newAct.speakersText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean)
      .map((line) => {
        const [name, role, organization] = line.split('|').map((p) => p.trim());
        return { name, role: role || '', organization: organization || '' };
      });

    setBusy(true);
    try {
      await api.post('/clubs/communication/activities', {
        club_id: clubId,
        title: newAct.title,
        type: newAct.type,
        event_date: newAct.event_date,
        location: newAct.location,
        estimated_budget_dh: Number(newAct.estimated_budget_dh) || 0,
        expected_participants: Number(newAct.expected_participants) || 0,
        sponsors: newAct.sponsors,
        description: newAct.description,
        speakers,
      });
      toast.success('Activité enregistrée.');
      setShowCreateModal(false);
      setNewAct({ ...newAct, title: '', sponsors: '', description: '', speakersText: '' });
      await refresh();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erreur lors de la création.');
    } finally {
      setBusy(false);
    }
  };

  const handleQuickStatus = async (actId: string, status: ClubActivityItem['status']) => {
    try {
      await api.patch(`/clubs/communication/activities/${encodeURIComponent(actId)}`, { status });
      toast.success(`Statut mis à jour : ${STATUS_STYLE[status]?.label || status}`);
      await refresh();
    } catch {
      toast.error('Impossible de mettre à jour le statut.');
    }
  };

  const handleSaveBilan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedActivity) return;
    setBusy(true);
    try {
      await api.patch(`/clubs/communication/activities/${encodeURIComponent(selectedActivity.id)}`, {
        participants_count: Number(bilanForm.participants_count) || 0,
        external_guests_count: Number(bilanForm.external_guests_count) || 0,
        sponsors: bilanForm.sponsors,
        admin_note: bilanForm.admin_note,
      });
      toast.success('Bilan participants & partenaires enregistré.');
      await refresh();
    } catch {
      toast.error('Erreur lors de la sauvegarde.');
    } finally {
      setBusy(false);
    }
  };

  const handleAddSpeaker = async () => {
    if (!selectedActivity || !bilanForm.speakerName.trim()) return;
    const nextSpeakers: SpeakerItem[] = [
      ...(selectedActivity.speakers || []),
      {
        name: bilanForm.speakerName.trim(),
        role: bilanForm.speakerRole.trim(),
        organization: bilanForm.speakerOrg.trim(),
      },
    ];
    try {
      await api.patch(`/clubs/communication/activities/${encodeURIComponent(selectedActivity.id)}`, {
        speakers: nextSpeakers,
      });
      setBilanForm((p) => ({ ...p, speakerName: '', speakerRole: '', speakerOrg: '' }));
      toast.success('Intervenant ajouté.');
      await refresh();
    } catch {
      toast.error('Impossible d’ajouter cet intervenant.');
    }
  };

  const handleRemoveSpeaker = async (idx: number) => {
    if (!selectedActivity) return;
    const nextSpeakers = (selectedActivity.speakers || []).filter((_, i) => i !== idx);
    await api.patch(`/clubs/communication/activities/${encodeURIComponent(selectedActivity.id)}`, {
      speakers: nextSpeakers,
    });
    await refresh();
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedActivity || !expenseForm.label.trim() || !Number(expenseForm.amount_dh)) return;
    setBusy(true);
    try {
      await api.post(`/clubs/communication/activities/${encodeURIComponent(selectedActivity.id)}/expenses`, {
        category: expenseForm.category,
        label: expenseForm.label,
        amount_dh: Number(expenseForm.amount_dh),
        receipt_ref: expenseForm.receipt_ref,
      });
      setExpenseForm({ ...expenseForm, label: '', amount_dh: '', receipt_ref: '' });
      toast.success('Dépense ajoutée.');
      await refresh();
    } catch {
      toast.error('Erreur lors de l’ajout de la dépense.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteExpense = async (expenseId: string) => {
    if (!selectedActivity) return;
    await api.delete(`/clubs/communication/activities/${encodeURIComponent(selectedActivity.id)}/expenses/${encodeURIComponent(expenseId)}`);
    await refresh();
  };

  const handleUploadPhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !selectedActivity) return;
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append('photo', file);
      await api.post(`/clubs/communication/activities/${encodeURIComponent(selectedActivity.id)}/photos`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      toast.success('Photo ajoutée à la galerie de l’événement.');
      await refresh();
    } catch {
      toast.error('Erreur lors de l’envoi de la photo.');
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleDeletePhoto = async (photoId: string) => {
    if (!selectedActivity) return;
    await api.delete(`/clubs/communication/activities/${encodeURIComponent(selectedActivity.id)}/photos/${encodeURIComponent(photoId)}`);
    await refresh();
  };

  const handleSaveClubBudget = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!budgetModalClub) return;
    setBusy(true);
    try {
      await api.patch(`/clubs/communication/clubs/${budgetModalClub.id}/budget`, {
        allocated_budget_dh: Number(budgetForm.allocated_budget_dh) || 0,
        sponsoring_dh: Number(budgetForm.sponsoring_dh) || 0,
        notes: budgetForm.notes,
      });
      toast.success(`Budget de ${budgetModalClub.name} mis à jour.`);
      setBudgetModalClub(null);
      await refresh();
    } catch {
      toast.error('Impossible de mettre à jour le budget.');
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadAgrement = async (club: ClubStatRow) => {
    try {
      const res = await api.get(`/communication/clubs/${club.id}/agrement-pdf`, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data], { type: 'application/pdf' }));
      window.open(url, '_blank');
    } catch {
      toast.error('Impossible de générer l’attestation d’agrément.');
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="space-y-5 p-4 md:p-6 max-w-7xl mx-auto">
        {/* Royal Zellige Banner */}
        <header className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-[#0B1F3F] via-[#133A72] to-[#0B1F3F] text-white border border-[#C88A1B]/30 shadow-sm">
          <ZelligeFrieze />
          <ZelligeCornerWatermark side="end" inverted />
          <div className="relative z-10 p-5 md:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#F4D37E] border border-[#DFA642]/30">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Cellule Communication &amp; Vie Associative · ENCG Fès</span>
              </div>
              <h1 className="text-xl md:text-2xl font-extrabold tracking-tight">
                Pilotage des Clubs, Activités, Budgets &amp; Galerie Photos
              </h1>
              <p className="text-xs text-blue-100/85 max-w-2xl">
                Suivi des demandes d’événements, nombre de participants, intervenants, dépenses par activité et classement des clubs les plus actifs.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setNewAct((p) => ({ ...p, club_id: p.club_id || String(clubs[0]?.id || '') }));
                setShowCreateModal(true);
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-[#DFA642] hover:bg-[#c88f2d] text-[#0B1F3F] px-4 py-2.5 text-xs font-extrabold shadow-sm cursor-pointer shrink-0"
            >
              <Plus className="w-4 h-4" />
              <span>Nouvelle Activité / Demande</span>
            </button>
          </div>
        </header>

        {/* KPI Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Clubs Actifs</span>
              <Trophy className="w-4 h-4 text-[#DFA642]" />
            </div>
            <div className="mt-1.5 text-2xl font-extrabold text-foreground">
              {kpis?.active_clubs ?? 0}
              <span className="text-xs font-medium text-muted-foreground ml-1">/ {kpis?.total_clubs ?? 0}</span>
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Activités &amp; Demandes</span>
              <Calendar className="w-4 h-4 text-[#133A72]" />
            </div>
            <div className="mt-1.5 text-2xl font-extrabold text-foreground">{kpis?.total_activities ?? 0}</div>
            <div className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
              {kpis?.pending_requests ?? 0} en attente · {kpis?.completed_activities ?? 0} réalisée(s)
            </div>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Total Participants</span>
              <Users className="w-4 h-4 text-[#006233]" />
            </div>
            <div className="mt-1.5 text-2xl font-extrabold text-foreground">
              {(kpis?.total_participants ?? 0).toLocaleString('fr-FR')}
            </div>
            <div className="text-[11px] text-muted-foreground">Étudiants &amp; invités externes</div>
          </div>

          <div className="rounded-xl border border-border bg-card p-4 shadow-xs">
            <div className="flex items-center justify-between text-xs font-semibold text-muted-foreground">
              <span>Budget Consommé</span>
              <Wallet className="w-4 h-4 text-[#C1272D]" />
            </div>
            <div className="mt-1.5 text-xl font-extrabold text-foreground">{fmtDh(kpis?.total_spent_dh ?? 0)}</div>
            <div className="text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
              Solde : {fmtDh(kpis?.remaining_budget_dh ?? 0)}
            </div>
          </div>
        </div>

        {/* Tabs Navigation */}
        <div className="flex flex-wrap gap-2 border-b border-border pb-2">
          {[
            { id: 'ranking', label: 'Classement & Clubs Actifs', icon: Trophy },
            { id: 'activities', label: `Activités, Intervenants & Photos (${activities.length})`, icon: Calendar },
            { id: 'budgets', label: 'Budgets & Dépenses par Club', icon: Coins },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id as any)}
                className={`inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#133A72] text-white shadow-xs'
                    : 'bg-card border border-border text-foreground hover:bg-muted'
                }`}
              >
                <Icon className={`w-4 h-4 ${active ? 'text-[#DFA642]' : 'text-muted-foreground'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        {isLoading ? (
          <div className="py-16 flex flex-col items-center justify-center gap-2 text-muted-foreground">
            <Loader2 className="w-7 h-7 animate-spin text-[#133A72]" />
            <span className="text-xs">Chargement du pilotage Vie Associative…</span>
          </div>
        ) : activeTab === 'ranking' ? (
          /* TAB 1: TOP CLUBS RANKING */
          <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 border-b border-border flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-foreground">Classement des Clubs les plus actifs — ENCG Fès</h2>
                <p className="text-[11px] text-muted-foreground">
                  Score calculé automatiquement selon les activités réalisées, participants, intervenants, galerie photos et membres.
                </p>
              </div>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-muted/50 text-[11px] uppercase text-muted-foreground border-b border-border">
                  <tr>
                    <th className="px-4 py-3">Rang</th>
                    <th className="px-4 py-3">Club &amp; Bureau</th>
                    <th className="px-4 py-3">Score Activité</th>
                    <th className="px-4 py-3">Activités</th>
                    <th className="px-4 py-3">Participants / Intervenants</th>
                    <th className="px-4 py-3">Budget Consommé</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {clubs.map((club) => (
                    <tr key={club.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3 font-extrabold">
                        <span
                          className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs ${
                            club.rank === 1
                              ? 'bg-[#DFA642] text-[#0B1F3F]'
                              : club.rank === 2
                                ? 'bg-slate-200 text-slate-800'
                                : club.rank === 3
                                  ? 'bg-amber-700/20 text-amber-800'
                                  : 'bg-muted text-muted-foreground'
                          }`}
                        >
                          #{club.rank}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-foreground">{club.name}</div>
                        <div className="text-[11px] text-muted-foreground">
                          {club.category} · {club.president_name} · {club.members_count} membre(s)
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#133A72]/10 text-[#133A72] dark:text-blue-300 px-2.5 py-0.5 font-extrabold">
                          <Award className="w-3.5 h-3.5 text-[#DFA642]" /> {club.activity_score} pts
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-bold text-foreground">{club.activities_completed} réalisée(s)</div>
                        <div className="text-[10px] text-muted-foreground">
                          {club.activities_total} au total · {club.activities_pending} en attente
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-foreground">{club.total_participants} participants</div>
                        <div className="text-[10px] text-muted-foreground">
                          {club.total_speakers} intervenant(s) · {club.total_photos} photo(s)
                        </div>
                      </td>
                      <td className="px-4 py-3 min-w-[150px]">
                        <div className="flex justify-between text-[11px] font-semibold">
                          <span>{fmtDh(club.total_spent_dh)}</span>
                          <span className="text-muted-foreground">{club.budget_usage_pct}%</span>
                        </div>
                        <div className="mt-1 h-1.5 w-full rounded-full bg-muted overflow-hidden">
                          <div
                            className={`h-full rounded-full ${
                              club.budget_usage_pct > 90 ? 'bg-rose-600' : 'bg-[#006233]'
                            }`}
                            style={{ width: `${Math.min(100, club.budget_usage_pct)}%` }}
                          />
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => void handleDownloadAgrement(club)}
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-background hover:bg-muted px-2.5 py-1.5 text-[11px] font-semibold cursor-pointer"
                        >
                          <FileDown className="w-3.5 h-3.5 text-[#133A72]" /> Agrément PDF
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        ) : activeTab === 'activities' ? (
          /* TAB 2: ACTIVITIES, SPEAKERS, EXPENSES & PHOTO GALLERY */
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2.5 bg-card border border-border rounded-xl p-3">
              <select
                value={filterClubId}
                onChange={(e) => setFilterClubId(e.target.value)}
                className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold"
              >
                <option value="all">Tous les clubs</option>
                {clubs.map((c) => (
                  <option key={c.id} value={String(c.id)}>
                    {c.name}
                  </option>
                ))}
              </select>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold"
              >
                <option value="all">Tous les statuts</option>
                <option value="pending">En attente de validation</option>
                <option value="approved">Autorisées</option>
                <option value="completed">Réalisées</option>
                <option value="rejected">Rejetées</option>
              </select>
            </div>

            {filteredActivities.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border bg-card p-12 text-center space-y-2">
                <Calendar className="w-9 h-9 mx-auto text-muted-foreground/50" />
                <div className="text-sm font-bold text-foreground">Aucune activité enregistrée</div>
                <p className="text-xs text-muted-foreground">
                  Créez une nouvelle activité ou attendez une soumission de la part d’un club étudiant.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredActivities.map((act) => {
                  const st = STATUS_STYLE[act.status] || STATUS_STYLE.pending;
                  return (
                    <div key={act.id} className="rounded-2xl border border-border bg-card p-4 space-y-3 shadow-xs">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="text-[11px] font-bold uppercase tracking-wider text-[#133A72] dark:text-[#DFA642]">
                            {act.club_name} · {act.type}
                          </div>
                          <h3 className="text-sm font-extrabold text-foreground mt-0.5">{act.title}</h3>
                        </div>
                        <span className={`rounded-full border px-2.5 py-0.5 text-[10px] font-bold shrink-0 ${st.cls}`}>
                          {st.label}
                        </span>
                      </div>

                      <div className="flex flex-wrap gap-3 text-[11px] text-muted-foreground">
                        <span className="inline-flex items-center gap-1">
                          <Calendar className="w-3.5 h-3.5" /> {act.event_date}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="w-3.5 h-3.5" /> {act.location}
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Users className="w-3.5 h-3.5" /> {act.participants_count || act.expected_participants} part.
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Mic className="w-3.5 h-3.5" /> {act.speakers.length} interv.
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <ImageIcon className="w-3.5 h-3.5" /> {act.photos_count} photo(s)
                        </span>
                      </div>

                      <div className="flex items-center justify-between rounded-lg bg-muted/40 px-3 py-2 text-xs">
                        <span className="text-muted-foreground">
                          Prévu : <strong className="text-foreground">{fmtDh(act.estimated_budget_dh)}</strong>
                        </span>
                        <span className="text-muted-foreground">
                          Dépensé réel : <strong className="text-[#006233] dark:text-emerald-400">{fmtDh(act.total_spent_dh)}</strong>
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-border">
                        <div className="flex items-center gap-1.5">
                          {act.status === 'pending' && (
                            <>
                              <button
                                type="button"
                                onClick={() => void handleQuickStatus(act.id, 'approved')}
                                className="inline-flex items-center gap-1 rounded-lg bg-[#006233] hover:bg-[#004d28] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> Autoriser
                              </button>
                              <button
                                type="button"
                                onClick={() => void handleQuickStatus(act.id, 'rejected')}
                                className="inline-flex items-center gap-1 rounded-lg border border-rose-200 bg-rose-50 hover:bg-rose-100 text-rose-700 px-2.5 py-1 text-[11px] font-bold cursor-pointer"
                              >
                                <XCircle className="w-3.5 h-3.5" /> Rejeter
                              </button>
                            </>
                          )}
                          {act.status === 'approved' && (
                            <button
                              type="button"
                              onClick={() => void handleQuickStatus(act.id, 'completed')}
                              className="inline-flex items-center gap-1 rounded-lg bg-[#133A72] hover:bg-[#0B1F3F] px-2.5 py-1 text-[11px] font-bold text-white cursor-pointer"
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-[#DFA642]" /> Marquer réalisée
                            </button>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => openActivityModal(act)}
                          className="inline-flex items-center gap-1 rounded-lg border border-border bg-background hover:bg-muted px-3 py-1 text-[11px] font-bold cursor-pointer"
                        >
                          <Receipt className="w-3.5 h-3.5 text-[#133A72]" /> Bilan, Dépenses &amp; Photos
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          /* TAB 3: BUDGETS & EXPENSES PER CLUB */
          <div className="bg-card border border-border rounded-2xl overflow-hidden shadow-xs">
            <div className="px-5 py-3.5 border-b border-border">
              <h2 className="text-sm font-bold text-foreground">Gestion Budgétaire &amp; Subventions des Clubs</h2>
              <p className="text-[11px] text-muted-foreground">
                Définissez la subvention annuelle ENCG + sponsoring par club et suivez les dépenses engagées en temps réel.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead className="bg-muted/50 text-[11px] uppercase text-muted-foreground border-b border-border">
                  <tr>
                    <th className="px-4 py-3">Club</th>
                    <th className="px-4 py-3">Subvention ENCG</th>
                    <th className="px-4 py-3">Sponsoring</th>
                    <th className="px-4 py-3">Budget Total</th>
                    <th className="px-4 py-3">Dépensé</th>
                    <th className="px-4 py-3">Solde Restant</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {clubs.map((club) => (
                    <tr key={club.id} className="hover:bg-muted/20">
                      <td className="px-4 py-3 font-bold text-foreground">{club.name}</td>
                      <td className="px-4 py-3 font-mono">{fmtDh(club.allocated_budget_dh)}</td>
                      <td className="px-4 py-3 font-mono text-blue-700 dark:text-blue-300">{fmtDh(club.sponsoring_dh)}</td>
                      <td className="px-4 py-3 font-mono font-bold">{fmtDh(club.total_budget_dh)}</td>
                      <td className="px-4 py-3 font-mono text-rose-700 dark:text-rose-300">{fmtDh(club.total_spent_dh)}</td>
                      <td className="px-4 py-3 font-mono font-bold text-[#006233] dark:text-emerald-400">
                        {fmtDh(club.remaining_budget_dh)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => {
                            setBudgetModalClub(club);
                            setBudgetForm({
                              allocated_budget_dh: String(club.allocated_budget_dh),
                              sponsoring_dh: String(club.sponsoring_dh),
                              notes: club.budget_notes || '',
                            });
                          }}
                          className="rounded-lg border border-border bg-background hover:bg-muted px-3 py-1.5 text-[11px] font-bold cursor-pointer"
                        >
                          Modifier budget
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* MODAL: NEW ACTIVITY */}
        {showCreateModal && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <form
              onSubmit={handleCreateActivity}
              className="w-full max-w-xl rounded-2xl bg-card border border-border p-5 space-y-3.5 shadow-xl max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h2 className="text-sm font-extrabold text-foreground">Nouvelle Activité / Événement Club</h2>
                <button type="button" onClick={() => setShowCreateModal(false)} className="p-1 rounded-lg hover:bg-muted cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] font-bold uppercase text-muted-foreground">Club *</span>
                  <select
                    required
                    value={newAct.club_id}
                    onChange={(e) => setNewAct({ ...newAct, club_id: e.target.value })}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold"
                  >
                    {clubs.map((c) => (
                      <option key={c.id} value={String(c.id)}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-bold uppercase text-muted-foreground">Type d’activité *</span>
                  <select
                    value={newAct.type}
                    onChange={(e) => setNewAct({ ...newAct, type: e.target.value })}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold"
                  >
                    {ACTIVITY_TYPES.map((t) => (
                      <option key={t} value={t}>
                        {t}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase text-muted-foreground">Intitulé de l’activité *</span>
                <input
                  type="text"
                  required
                  value={newAct.title}
                  onChange={(e) => setNewAct({ ...newAct, title: e.target.value })}
                  placeholder="Ex : Forum ENCG Entreprises 2026"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold"
                />
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] font-bold uppercase text-muted-foreground">Date *</span>
                  <input
                    type="date"
                    required
                    value={newAct.event_date}
                    onChange={(e) => setNewAct({ ...newAct, event_date: e.target.value })}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-bold uppercase text-muted-foreground">Salle / Lieu *</span>
                  <input
                    type="text"
                    required
                    value={newAct.location}
                    onChange={(e) => setNewAct({ ...newAct, location: e.target.value })}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-semibold"
                  />
                </label>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-[11px] font-bold uppercase text-muted-foreground">Budget prévisionnel (DH)</span>
                  <input
                    type="number"
                    min={0}
                    value={newAct.estimated_budget_dh}
                    onChange={(e) => setNewAct({ ...newAct, estimated_budget_dh: e.target.value })}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono font-bold"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[11px] font-bold uppercase text-muted-foreground">Participants attendus</span>
                  <input
                    type="number"
                    min={0}
                    value={newAct.expected_participants}
                    onChange={(e) => setNewAct({ ...newAct, expected_participants: e.target.value })}
                    className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono font-bold"
                  />
                </label>
              </div>
              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase text-muted-foreground">
                  Intervenants (1 par ligne : Nom | Fonction | Organisme)
                </span>
                <textarea
                  rows={2}
                  value={newAct.speakersText}
                  onChange={(e) => setNewAct({ ...newAct, speakersText: e.target.value })}
                  placeholder="Ex : M. Amine Tazi | DRH | Attijariwafa Bank"
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowCreateModal(false)} className="rounded-lg border border-border px-4 py-2 text-xs font-semibold cursor-pointer">
                  Annuler
                </button>
                <button type="submit" disabled={busy} className="rounded-lg bg-[#133A72] hover:bg-[#0B1F3F] text-white px-4 py-2 text-xs font-bold cursor-pointer disabled:opacity-60">
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        )}

        {/* MODAL: ACTIVITY DETAIL (PARTICIPANTS, SPEAKERS, EXPENSES & PHOTO GALLERY) */}
        {selectedActivity && (
          <div className="fixed inset-0 z-50 bg-black/55 backdrop-blur-xs flex items-center justify-center p-4">
            <div className="w-full max-w-3xl rounded-2xl bg-card border border-border p-5 space-y-5 shadow-xl max-h-[92vh] overflow-y-auto">
              <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
                <div>
                  <div className="text-[11px] font-bold uppercase text-[#133A72] dark:text-[#DFA642]">
                    {selectedActivity.club_name} · {selectedActivity.event_date}
                  </div>
                  <h2 className="text-base font-extrabold text-foreground">{selectedActivity.title}</h2>
                </div>
                <button type="button" onClick={() => setSelectedActivityId(null)} className="p-1.5 rounded-lg hover:bg-muted cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* 1. Participants & Speakers */}
              <form onSubmit={handleSaveBilan} className="space-y-3 rounded-xl border border-border p-4 bg-muted/15">
                <div className="text-xs font-extrabold uppercase text-foreground">1. Bilan Participants &amp; Partenaires</div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <label className="space-y-1">
                    <span className="text-[11px] font-bold text-muted-foreground">Participants Étudiants</span>
                    <input
                      type="number"
                      min={0}
                      value={bilanForm.participants_count}
                      onChange={(e) => setBilanForm({ ...bilanForm, participants_count: e.target.value })}
                      className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-mono font-bold"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-bold text-muted-foreground">Invités Externes</span>
                    <input
                      type="number"
                      min={0}
                      value={bilanForm.external_guests_count}
                      onChange={(e) => setBilanForm({ ...bilanForm, external_guests_count: e.target.value })}
                      className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-mono font-bold"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[11px] font-bold text-muted-foreground">Sponsors / Partenaires</span>
                    <input
                      type="text"
                      value={bilanForm.sponsors}
                      onChange={(e) => setBilanForm({ ...bilanForm, sponsors: e.target.value })}
                      placeholder="Ex : Bank of Africa, OCP…"
                      className="w-full rounded-lg border border-border bg-background px-3 py-1.5 text-xs"
                    />
                  </label>
                </div>
                <div className="flex justify-end">
                  <button type="submit" disabled={busy} className="rounded-lg bg-[#006233] hover:bg-[#004d28] text-white px-3.5 py-1.5 text-xs font-bold cursor-pointer">
                    Enregistrer le bilan
                  </button>
                </div>

                {/* Intervenants */}
                <div className="pt-2 border-t border-border space-y-2">
                  <div className="text-[11px] font-bold uppercase text-muted-foreground">
                    Intervenants ({selectedActivity.speakers.length})
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {selectedActivity.speakers.map((sp, i) => (
                      <span
                        key={i}
                        className="inline-flex items-center gap-1.5 rounded-full bg-background border border-border px-2.5 py-1 text-[11px]"
                      >
                        <strong>{sp.name}</strong>
                        {sp.organization && <span className="text-muted-foreground">({sp.organization})</span>}
                        <button type="button" onClick={() => void handleRemoveSpeaker(i)} className="text-rose-500 cursor-pointer">
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                    <input
                      type="text"
                      placeholder="Nom intervenant"
                      value={bilanForm.speakerName}
                      onChange={(e) => setBilanForm({ ...bilanForm, speakerName: e.target.value })}
                      className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Fonction"
                      value={bilanForm.speakerRole}
                      onChange={(e) => setBilanForm({ ...bilanForm, speakerRole: e.target.value })}
                      className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                    />
                    <input
                      type="text"
                      placeholder="Entreprise / Organisme"
                      value={bilanForm.speakerOrg}
                      onChange={(e) => setBilanForm({ ...bilanForm, speakerOrg: e.target.value })}
                      className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => void handleAddSpeaker()}
                      className="rounded-lg bg-[#133A72] text-white px-3 py-1.5 text-xs font-bold cursor-pointer"
                    >
                      + Intervenant
                    </button>
                  </div>
                </div>
              </form>

              {/* 2. Dépenses par événement */}
              <div className="space-y-3 rounded-xl border border-border p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase text-foreground">
                    2. Dépenses de l’événement ({fmtDh(selectedActivity.total_spent_dh)})
                  </span>
                </div>
                <form onSubmit={handleAddExpense} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
                  <select
                    value={expenseForm.category}
                    onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                    className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                  >
                    {EXPENSE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    required
                    placeholder="Libellé (ex : Affiches A3)"
                    value={expenseForm.label}
                    onChange={(e) => setExpenseForm({ ...expenseForm, label: e.target.value })}
                    className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    required
                    min={1}
                    placeholder="Montant (DH)"
                    value={expenseForm.amount_dh}
                    onChange={(e) => setExpenseForm({ ...expenseForm, amount_dh: e.target.value })}
                    className="rounded-lg border border-border bg-background px-2.5 py-1.5 text-xs font-mono"
                  />
                  <button type="submit" disabled={busy} className="rounded-lg bg-[#133A72] text-white px-3 py-1.5 text-xs font-bold cursor-pointer">
                    + Ajouter dépense
                  </button>
                </form>

                {selectedActivity.expenses.length > 0 && (
                  <div className="divide-y divide-border rounded-lg border border-border overflow-hidden text-xs">
                    {selectedActivity.expenses.map((exp) => (
                      <div key={exp.id} className="flex items-center justify-between px-3 py-2 bg-background">
                        <div>
                          <span className="font-bold text-foreground">{exp.label}</span>
                          <span className="text-[11px] text-muted-foreground ml-2">({exp.category})</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <span className="font-mono font-bold text-[#C1272D]">{fmtDh(exp.amount_dh)}</span>
                          <button
                            type="button"
                            onClick={() => void handleDeleteExpense(exp.id)}
                            className="text-muted-foreground hover:text-rose-600 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* 3. Galerie Photos */}
              <div className="space-y-3 rounded-xl border border-border p-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold uppercase text-foreground">
                    3. Galerie Photos Communication ({selectedActivity.photos.length})
                  </span>
                  <label className="inline-flex items-center gap-1.5 rounded-lg bg-[#006233] hover:bg-[#004d28] text-white px-3 py-1.5 text-xs font-bold cursor-pointer">
                    {uploadingPhoto ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Camera className="w-3.5 h-3.5" />}
                    <span>Ajouter photo</span>
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="hidden" onChange={handleUploadPhoto} />
                  </label>
                </div>
                {selectedActivity.photos.length > 0 && (
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {selectedActivity.photos.map((ph) => (
                      <div key={ph.id} className="relative group rounded-lg overflow-hidden border border-border aspect-[4/3] bg-muted">
                        <img src={ph.url} alt={ph.caption || 'Photo événement'} className="w-full h-full object-cover" />
                        <button
                          type="button"
                          onClick={() => void handleDeletePhoto(ph.id)}
                          className="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* MODAL: EDIT CLUB BUDGET */}
        {budgetModalClub && (
          <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
            <form onSubmit={handleSaveClubBudget} className="w-full max-w-md rounded-2xl bg-card border border-border p-5 space-y-3.5 shadow-xl">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <h2 className="text-sm font-extrabold text-foreground">Budget Annuel — {budgetModalClub.name}</h2>
                <button type="button" onClick={() => setBudgetModalClub(null)} className="p-1 rounded-lg hover:bg-muted cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase text-muted-foreground">Subvention ENCG (DH)</span>
                <input
                  type="number"
                  min={0}
                  required
                  value={budgetForm.allocated_budget_dh}
                  onChange={(e) => setBudgetForm({ ...budgetForm, allocated_budget_dh: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono font-bold"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase text-muted-foreground">Sponsoring / Partenariats (DH)</span>
                <input
                  type="number"
                  min={0}
                  value={budgetForm.sponsoring_dh}
                  onChange={(e) => setBudgetForm({ ...budgetForm, sponsoring_dh: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs font-mono font-bold"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-[11px] font-bold uppercase text-muted-foreground">Notes budgétaires</span>
                <textarea
                  rows={2}
                  value={budgetForm.notes}
                  onChange={(e) => setBudgetForm({ ...budgetForm, notes: e.target.value })}
                  className="w-full rounded-lg border border-border bg-background px-3 py-2 text-xs"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setBudgetModalClub(null)} className="rounded-lg border border-border px-4 py-2 text-xs font-semibold cursor-pointer">
                  Annuler
                </button>
                <button type="submit" disabled={busy} className="rounded-lg bg-[#006233] text-white px-4 py-2 text-xs font-bold cursor-pointer">
                  Enregistrer
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
