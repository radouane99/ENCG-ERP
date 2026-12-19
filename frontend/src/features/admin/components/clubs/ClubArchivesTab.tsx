import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Archive,
  ArrowUpDown,
  Award,
  BarChart3,
  BellRing,
  Calendar,
  CheckCircle2,
  Download,
  FileArchive,
  FileSpreadsheet,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  Layers,
  MapPin,
  RotateCcw,
  Search,
  Sparkles,
  Tag,
  TrendingUp,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import api from '@shared/lib/api';
import { ClubSelect } from './ClubSelect';
import { ClubActivity, ClubStat } from './ClubTypes';
import { openPdfBlobSafe } from './openPdfBlobSafe';

interface Props {
  clubs: ClubStat[];
  activities: ClubActivity[];
  availableYears: string[];
  onSelectActivity: (activityId: string) => void;
}

type SortKey = 'date_desc' | 'participants_desc' | 'completeness_desc' | 'budget_desc';

function computeArchiveChecklist(a: ClubActivity) {
  const items = [
    { key: 'fiche', label: 'Fiche', done: Boolean(a.title && a.event_date && a.location) },
    { key: 'affiche', label: 'Affiche', done: Boolean(a.poster_url) },
    { key: 'programme', label: 'Programme', done: Boolean((a.program_schedule?.length ?? 0) > 0 || a.program_file_url) },
    { key: 'presences', label: 'Présences', done: (a.checked_in_count || a.participants_count || 0) > 0 },
    { key: 'photos', label: 'Médias', done: (a.photos_count || 0) > 0 },
    { key: 'bilan', label: 'Bilan', done: Boolean(a.status === 'completed' || a.is_archived || a.closure_summary) },
  ];
  const doneCount = items.filter((i) => i.done).length;
  const pct = Math.round((doneCount / items.length) * 100);
  return { items, doneCount, total: items.length, pct };
}

export const ClubArchivesTab: React.FC<Props> = ({ clubs, activities, availableYears, onSelectActivity }) => {
  const [selectedClubId, setSelectedClubId] = useState<number | 'all'>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [phaseFilter, setPhaseFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [sortBy, setSortBy] = useState<SortKey>('date_desc');
  const [search, setSearch] = useState<string>('');
  const [downloadingId, setDownloadingId] = useState<string | null>(null);
  const [remindingId, setRemindingId] = useState<string | null>(null);

  const handleRemindClub = async (act: ClubActivity) => {
    setRemindingId(act.id);
    try {
      const res = await api.post(`/clubs/communication/activities/${act.id}/remind-club`);
      toast.success(res.data?.message || `Relance envoyée au Président de ${act.club_name} !`);
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })?.response?.data?.message;
      toast.error(msg || 'Impossible d’envoyer la relance au club.');
    } finally {
      setRemindingId(null);
    }
  };

  const isOverdueBilan = (a: ClubActivity): boolean => {
    if (a.status === 'completed' || a.is_archived || a.status === 'rejected' || a.status === 'cancelled') return false;
    if (a.status === 'changes_requested') return true;
    if (a.status !== 'approved' || !a.event_date) return false;
    const eventTs = new Date(a.event_date).getTime();
    if (Number.isNaN(eventTs)) return false;
    return Date.now() - eventTs > 7 * 24 * 60 * 60 * 1000;
  };

  // Multi-Year Comparative Stats (§12)
  const yearComparison = useMemo(() => {
    const map: Record<string, { year: string; total: number; done: number; participants: number; photos: number; spent: number }> = {};
    activities.forEach((a) => {
      const y = a.academic_year || '2026/2027';
      if (!map[y]) map[y] = { year: y, total: 0, done: 0, participants: 0, photos: 0, spent: 0 };
      map[y].total += 1;
      if (a.status === 'completed' || a.is_archived) map[y].done += 1;
      map[y].participants += a.participants_count || a.checked_in_count || 0;
      map[y].photos += a.photos_count || 0;
      map[y].spent += a.total_spent_dh || 0;
    });
    return Object.values(map).sort((a, b) => b.year.localeCompare(a.year));
  }, [activities]);

  const availableTypes = useMemo(() => {
    return Array.from(new Set(activities.map((a) => a.type).filter(Boolean))).sort();
  }, [activities]);

  const clubSummaries = useMemo(() => {
    return clubs.map((c) => {
      const clubActs = activities.filter((a) => a.club_id === c.id);
      const archivedCount = clubActs.filter((a) => a.is_archived || a.status === 'completed').length;
      const participants = clubActs.reduce((s, a) => s + (a.participants_count || a.checked_in_count || 0), 0);
      const photos = clubActs.reduce((s, a) => s + (a.photos_count || 0), 0);
      const spent = clubActs.reduce((s, a) => s + (a.total_spent_dh || 0), 0);
      return { club: c, total: clubActs.length, archivedCount, participants, photos, spent };
    });
  }, [clubs, activities]);

  // Global Archive KPIs (§5.5)
  const globalKpis = useMemo(() => {
    const valid = activities.filter((a) => a.status !== 'rejected').length;
    const done = activities.filter((a) => a.status === 'completed' || a.is_archived).length;
    const totalParticipants = activities.reduce((s, a) => s + (a.participants_count || a.checked_in_count || 0), 0);
    const totalSpeakers = activities.reduce((s, a) => s + (a.speakers?.length || 0), 0);
    const totalPhotos = activities.reduce((s, a) => s + (a.photos_count || 0), 0);
    const totalSpent = activities.reduce((s, a) => s + (a.total_spent_dh || 0), 0);
    const realizationRate = valid > 0 ? Math.round((done / valid) * 100) : 0;
    return { done, totalParticipants, totalSpeakers, totalPhotos, totalSpent, realizationRate };
  }, [activities]);

  // Visual Statistics Data (Cahier des Charges §5.5)
  const typeStats = useMemo(() => {
    const counts: Record<string, number> = {};
    activities.forEach((a) => {
      const t = a.type || 'Autre';
      counts[t] = (counts[t] || 0) + 1;
    });
    const total = Math.max(1, activities.length);
    return Object.entries(counts)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 6)
      .map(([type, count]) => ({ type, count, pct: Math.round((count / total) * 100) }));
  }, [activities]);

  const maxClubParticipants = useMemo(() => {
    return Math.max(1, ...clubSummaries.map((c) => c.participants));
  }, [clubSummaries]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = activities.filter((a) => {
      if (selectedClubId !== 'all' && a.club_id !== selectedClubId) return false;
      if (yearFilter !== 'all' && (a.academic_year || '') !== yearFilter) return false;
      if (typeFilter !== 'all' && a.type !== typeFilter) return false;
      if (phaseFilter !== 'all') {
        const ph = a.lifecycle_phase || (a.status === 'completed' || a.is_archived ? 'apres' : a.status === 'approved' ? 'pendant' : 'avant');
        if (phaseFilter === 'archived' && !a.is_archived && a.status !== 'completed') return false;
        if (phaseFilter !== 'archived' && ph !== phaseFilter) return false;
      }
      if (q) {
        const haystack = [
          a.title,
          a.theme,
          a.club_name,
          a.type,
          a.location,
          a.supervisor_name,
          a.sponsors,
          a.target_audience,
          ...(a.speakers || []).map((s) => `${s.name} ${s.organization || ''}`),
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'participants_desc') {
        return (b.participants_count || b.checked_in_count || 0) - (a.participants_count || a.checked_in_count || 0);
      }
      if (sortBy === 'completeness_desc') {
        return computeArchiveChecklist(b).pct - computeArchiveChecklist(a).pct;
      }
      if (sortBy === 'budget_desc') {
        return (b.total_spent_dh || 0) - (a.total_spent_dh || 0);
      }
      return (b.event_date || '').localeCompare(a.event_date || '');
    });
  }, [activities, selectedClubId, yearFilter, typeFilter, phaseFilter, search, sortBy]);

  const hasActiveFilters = selectedClubId !== 'all' || yearFilter !== 'all' || typeFilter !== 'all' || phaseFilter !== 'all' || search.trim() !== '';

  const resetFilters = () => {
    setSelectedClubId('all');
    setYearFilter('all');
    setTypeFilter('all');
    setPhaseFilter('all');
    setSearch('');
    setSortBy('date_desc');
  };

  const downloadBlobFile = async (endpoint: string, filename: string, key: string) => {
    setDownloadingId(key);
    try {
      const res = await api.get(endpoint, { responseType: 'blob' });
      const url = URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      toast.success(`Téléchargement lancé : ${filename}`);
    } catch {
      toast.error('Impossible de télécharger ce fichier pour le moment.');
    } finally {
      setDownloadingId(null);
    }
  };

  const handleExportFilteredCsv = () => {
    if (filtered.length === 0) {
      toast.error('Aucun dossier à exporter.');
      return;
    }
    const headers = ['ID', 'Club', 'Année', 'Titre', 'Type', 'Date', 'Lieu', 'Statut', 'Participants', 'Photos', 'Dépenses (DH)', 'Complétude Archive (%)'];
    const rows = filtered.map((a) => {
      const ck = computeArchiveChecklist(a);
      return [
        a.id,
        `"${(a.club_name || '').replace(/"/g, '""')}"`,
        a.academic_year || '2026/2027',
        `"${(a.title || '').replace(/"/g, '""')}"`,
        `"${(a.type || '').replace(/"/g, '""')}"`,
        a.event_date || '',
        `"${(a.location || '').replace(/"/g, '""')}"`,
        a.is_archived ? 'Archivé' : a.status,
        a.participants_count || a.checked_in_count || 0,
        a.photos_count || 0,
        a.total_spent_dh || 0,
        `${ck.pct}%`,
      ].join(';');
    });
    const csv = '\uFEFF' + [headers.join(';'), ...rows].join('\n');
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `Archives_Clubs_ENCG_Fes_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success(`${filtered.length} dossier(s) exporté(s) en CSV Excel.`);
  };

  const phaseBadge = (a: ClubActivity) => {
    if (a.is_archived) return { label: 'Phase 3 · Archivé ✓', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' };
    if (a.status === 'completed') return { label: 'Phase 3 · Clôturé', cls: 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300' };
    if (a.status === 'approved') return { label: 'Phase 2 · En cours / Autorisé', cls: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300' };
    return { label: 'Phase 1 · Planification', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' };
  };

  const selectedClubObj = selectedClubId !== 'all' ? clubs.find((c) => c.id === selectedClubId) : null;

  return (
    <div className="space-y-5">
      {/* Executive 4-KPI Archive Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-[#0c2340] p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Dossiers Événements</span>
            <Archive className="w-4 h-4 text-[#0c2340] dark:text-amber-300" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-black text-[#0c2340] dark:text-white tabular-nums">{activities.length}</span>
            <span className="text-[11px] font-bold text-emerald-600 dark:text-emerald-400">{globalKpis.done} clôturé(s)</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-emerald-500 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Taux de Réalisation</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-500" />
          </div>
          <div className="mt-1.5 flex items-baseline justify-between">
            <span className="text-2xl font-black text-emerald-700 dark:text-emerald-400 tabular-nums">{globalKpis.realizationRate}%</span>
            <span className="text-[10px] text-slate-500 font-semibold">Clôturés / Validés</span>
          </div>
          <div className="mt-2 h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
            <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${globalKpis.realizationRate}%` }} />
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-amber-500 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Participants Cumulés</span>
            <Users className="w-4 h-4 text-amber-500" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">{globalKpis.totalParticipants.toLocaleString('fr-FR')}</span>
            <span className="text-[11px] font-semibold text-slate-500">{globalKpis.totalSpeakers} intervenant(s)</span>
          </div>
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 border-t-4 border-t-sky-500 p-4 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">Médias &amp; Budget</span>
            <ImageIcon className="w-4 h-4 text-sky-500" />
          </div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">{globalKpis.totalPhotos}</span>
            <span className="text-[11px] font-semibold text-slate-500">photo(s) · {globalKpis.totalSpent.toLocaleString('fr-FR')} DH</span>
          </div>
        </div>
      </div>

      {/* Visual Statistics Dashboard (Cahier des Charges §5.5) — Click bars to filter */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[#0c2340]/10 dark:bg-amber-400/10 flex items-center justify-center">
                <BarChart3 className="w-4 h-4 text-[#0c2340] dark:text-amber-300" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-extrabold text-[#0c2340] dark:text-white uppercase tracking-wide">
                  Répartition par Typologie
                </h3>
                <p className="text-[11px] text-slate-500">Cliquez sur une barre pour filtrer les archives</p>
              </div>
            </div>
            {typeFilter !== 'all' && (
              <button
                type="button"
                onClick={() => setTypeFilter('all')}
                className="text-[11px] font-bold text-amber-700 hover:underline"
              >
                Tout voir
              </button>
            )}
          </div>
          {typeStats.length === 0 ? (
            <div className="text-xs text-slate-400 py-4 text-center">Aucune activité enregistrée.</div>
          ) : (
            <div className="space-y-2">
              {typeStats.map((st, idx) => {
                const colors = ['bg-[#0c2340]', 'bg-amber-500', 'bg-emerald-500', 'bg-sky-500', 'bg-indigo-500', 'bg-rose-500'];
                const isSelected = typeFilter === st.type;
                return (
                  <button
                    key={st.type}
                    type="button"
                    onClick={() => setTypeFilter(isSelected ? 'all' : st.type)}
                    className={`w-full text-left p-1.5 -mx-1.5 rounded-xl transition ${
                      isSelected ? 'bg-amber-50 dark:bg-amber-950/30 ring-1 ring-amber-300' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold mb-1">
                      <span className="text-slate-700 dark:text-slate-200 truncate">{st.type}</span>
                      <span className="text-slate-500 tabular-nums">{st.count} ({st.pct}%)</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className={`h-full rounded-full ${colors[idx % colors.length]}`} style={{ width: `${st.pct}%` }} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-amber-500/10 flex items-center justify-center">
                <Sparkles className="w-4 h-4 text-amber-600 dark:text-amber-400" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-extrabold text-[#0c2340] dark:text-white uppercase tracking-wide">
                  Participation &amp; Impact par Club
                </h3>
                <p className="text-[11px] text-slate-500">Cliquez sur un club pour ouvrir son dossier d’archives</p>
              </div>
            </div>
          </div>
          {clubSummaries.length === 0 ? (
            <div className="text-xs text-slate-400 py-4 text-center">Aucun club actif.</div>
          ) : (
            <div className="space-y-2">
              {clubSummaries.slice(0, 6).map(({ club, participants, total, archivedCount }) => {
                const pct = Math.max(4, Math.round((participants / maxClubParticipants) * 100));
                const isSelected = selectedClubId === club.id;
                return (
                  <button
                    key={club.id}
                    type="button"
                    onClick={() => setSelectedClubId(isSelected ? 'all' : club.id)}
                    className={`w-full text-left p-1.5 -mx-1.5 rounded-xl transition ${
                      isSelected ? 'bg-amber-50 dark:bg-amber-950/30 ring-1 ring-amber-300' : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-bold gap-2 mb-1">
                      <span className="text-slate-700 dark:text-slate-200 truncate">{club.name}</span>
                      <span className="text-slate-500 shrink-0 tabular-nums">
                        {participants} part. · {archivedCount}/{total} clôturés
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-[#0c2340] to-amber-500" style={{ width: `${pct}%` }} />
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Multi-Year Institutional Comparison Card (§12) */}
      {yearComparison.length > 0 && (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-emerald-500/10 flex items-center justify-center">
                <TrendingUp className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              </div>
              <div>
                <h3 className="text-xs sm:text-sm font-extrabold text-[#0c2340] dark:text-white uppercase tracking-wide">
                  Comparatif Multi-Années Universitaires
                </h3>
                <p className="text-[11px] text-slate-500">Évolution consolidée des événements, participants et budgets pour le rapport Direction</p>
              </div>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-xs text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-[10px] font-extrabold uppercase text-slate-400">
                  <th className="py-2 pr-3">Année Universitaire</th>
                  <th className="py-2 px-3">Événements</th>
                  <th className="py-2 px-3">Clôturés</th>
                  <th className="py-2 px-3">Réalisation</th>
                  <th className="py-2 px-3">Participants</th>
                  <th className="py-2 px-3">Médias</th>
                  <th className="py-2 pl-3 text-right">Budget Engagé</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {yearComparison.map((row) => {
                  const rate = row.total > 0 ? Math.round((row.done / row.total) * 100) : 0;
                  return (
                    <tr key={row.year} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/40">
                      <td className="py-2.5 pr-3 font-extrabold text-[#0c2340] dark:text-amber-300">{row.year}</td>
                      <td className="py-2.5 px-3 font-bold">{row.total}</td>
                      <td className="py-2.5 px-3 font-bold text-emerald-700 dark:text-emerald-400">{row.done}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[10px] font-extrabold">
                          {rate}%
                        </span>
                      </td>
                      <td className="py-2.5 px-3 font-bold tabular-nums">{row.participants.toLocaleString('fr-FR')}</td>
                      <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{row.photos} photo(s)</td>
                      <td className="py-2.5 pl-3 text-right font-extrabold tabular-nums">{row.spent.toLocaleString('fr-FR')} DH</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Rich Club Dossiers Grid */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3.5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-[#0c2340] dark:text-white flex items-center gap-2">
              <Archive className="w-4 h-4 text-amber-500" /> Dossiers d’Archivage Numérique par Club
            </h2>
            <p className="text-xs text-slate-500">
              Sélectionnez un club pour filtrer son historique complet, ses rapports et exporter son dossier.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportFilteredCsv}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800 text-xs font-bold"
            >
              <FileSpreadsheet className="w-3.5 h-3.5" />
              Exporter {selectedClubObj ? `Archive ${selectedClubObj.name}` : 'Excel (CSV)'}
            </button>
            {selectedClubId !== 'all' && (
              <button
                type="button"
                onClick={() => setSelectedClubId('all')}
                className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200"
              >
                Tous les clubs ({activities.length})
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {clubSummaries.map(({ club, total, archivedCount, participants, photos, spent }) => {
            const active = selectedClubId === club.id;
            const completionPct = total > 0 ? Math.round((archivedCount / total) * 100) : 0;
            return (
              <button
                key={club.id}
                type="button"
                onClick={() => setSelectedClubId(active ? 'all' : club.id)}
                className={`text-left p-4 rounded-2xl border transition space-y-3 ${
                  active
                    ? 'bg-[#0c2340] text-white border-[#0c2340] ring-2 ring-amber-400 shadow-md'
                    : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 hover:border-amber-400 hover:bg-white dark:hover:bg-slate-800'
                }`}
              >
                <div className="flex items-start justify-between gap-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    {club.logo_url ? (
                      <img
                        src={club.logo_url}
                        alt={club.name}
                        className="w-9 h-9 rounded-xl object-contain bg-white p-1 border border-slate-200 shrink-0"
                      />
                    ) : (
                      <div
                        className={`w-9 h-9 rounded-xl flex items-center justify-center font-black text-xs shrink-0 ${
                          active ? 'bg-amber-400 text-[#0c2340]' : 'bg-[#0c2340]/10 text-[#0c2340] dark:bg-amber-400/15 dark:text-amber-300'
                        }`}
                      >
                        {club.name.slice(0, 2).toUpperCase()}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="font-extrabold text-xs sm:text-sm truncate">{club.name}</div>
                      <div className={`text-[10px] font-semibold ${active ? 'text-amber-200' : 'text-slate-500'}`}>
                        {archivedCount}/{total} clôturé(s) · {completionPct}%
                      </div>
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                      active
                        ? 'bg-amber-400 text-[#0c2340]'
                        : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
                    }`}
                  >
                    {total}
                  </span>
                </div>

                <div className={`h-1.5 w-full rounded-full overflow-hidden ${active ? 'bg-white/15' : 'bg-slate-200/80 dark:bg-slate-700'}`}>
                  <div
                    className={`h-full rounded-full ${active ? 'bg-amber-400' : 'bg-emerald-500'}`}
                    style={{ width: `${completionPct}%` }}
                  />
                </div>

                <div className={`flex items-center justify-between text-[11px] font-semibold ${active ? 'text-slate-200' : 'text-slate-500'}`}>
                  <span>{participants} part.</span>
                  <span>{photos} photo(s)</span>
                  <span>{spent.toLocaleString('fr-FR')} DH</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Multicriteria Search, Sort & Results (Cahier des Charges §5.4) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher titre, thème, intervenant, encadrant, sponsor..."
              className="w-full h-10 pl-10 pr-3 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50/80 dark:bg-slate-800/80 hover:border-amber-400 focus:border-[#0c2340] focus:ring-2 focus:ring-[#0c2340]/10 outline-none text-xs font-medium transition"
            />
          </div>
          <ClubSelect
            icon={<Calendar className="w-3.5 h-3.5 text-amber-500" />}
            value={yearFilter}
            onChange={setYearFilter}
            options={[
              { value: 'all', label: 'Toutes les années', badge: `${activities.length}` },
              ...availableYears.map((y) => ({
                value: y,
                label: y,
                badge: `${activities.filter((a) => (a.academic_year || '') === y).length}`,
              })),
            ]}
          />
          <ClubSelect
            searchable
            icon={<Tag className="w-3.5 h-3.5 text-sky-500" />}
            value={typeFilter}
            onChange={setTypeFilter}
            options={[
              { value: 'all', label: 'Tous les types', badge: `${activities.length}` },
              ...availableTypes.map((t) => ({
                value: t,
                label: t,
                badge: `${activities.filter((a) => a.type === t).length}`,
              })),
            ]}
          />
          <ClubSelect
            icon={<Layers className="w-3.5 h-3.5 text-emerald-500" />}
            value={phaseFilter}
            onChange={setPhaseFilter}
            options={[
              { value: 'all', label: 'Toutes les phases', badge: `${activities.length}` },
              { value: 'avant', label: 'Phase 1 · Avant', description: 'Planification & validation' },
              { value: 'pendant', label: 'Phase 2 · Pendant', description: 'En cours / Autorisé' },
              { value: 'apres', label: 'Phase 3 · Après', description: 'Bilan & Rapport' },
              { value: 'archived', label: 'Archivées / Clôturées', badge: `${globalKpis.done}` },
            ]}
          />
          <ClubSelect
            icon={<ArrowUpDown className="w-3.5 h-3.5 text-indigo-500" />}
            value={sortBy}
            onChange={(v) => setSortBy(v as SortKey)}
            options={[
              { value: 'date_desc', label: 'Plus récentes' },
              { value: 'participants_desc', label: '+ Participants' },
              { value: 'completeness_desc', label: 'Complétude archive' },
              { value: 'budget_desc', label: 'Budget dépensé' },
            ]}
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 text-xs border-b border-slate-100 dark:border-slate-800 pb-2.5">
          <span className="font-bold text-slate-600 dark:text-slate-300">
            {filtered.length} dossier{filtered.length > 1 ? 's' : ''} affiché{filtered.length > 1 ? 's' : ''}
            {selectedClubObj ? ` · ${selectedClubObj.name}` : ''}
          </span>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetFilters}
              className="inline-flex items-center gap-1 text-[11px] font-bold text-amber-700 dark:text-amber-400 hover:underline"
            >
              <RotateCcw className="w-3 h-3" /> Réinitialiser les filtres
            </button>
          )}
        </div>

        {/* Results */}
        {filtered.length === 0 ? (
          <div className="py-12 text-center space-y-2">
            <Archive className="w-10 h-10 text-slate-300 mx-auto" />
            <div className="text-xs font-bold text-slate-500">
              Aucun dossier d’activité ne correspond à ces critères de recherche.
            </div>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700"
              >
                Afficher tous les dossiers
              </button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {filtered.map((act) => {
              const pb = phaseBadge(act);
              const ck = computeArchiveChecklist(act);
              return (
                <div
                  key={act.id}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 hover:border-amber-300 dark:hover:border-amber-700/60 transition flex flex-col gap-3"
                >
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      {act.poster_url ? (
                        <img
                          src={act.poster_url}
                          alt={act.title}
                          className="w-14 h-18 rounded-xl object-cover border border-slate-200 dark:border-slate-700 shrink-0 shadow-xs"
                        />
                      ) : (
                        <div className="w-14 h-16 rounded-xl bg-[#0c2340]/5 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 flex items-center justify-center shrink-0">
                          <FolderOpen className="w-6 h-6 text-amber-500" />
                        </div>
                      )}
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${pb.cls}`}>
                            {pb.label}
                          </span>
                          <span className="px-2 py-0.5 rounded-full bg-slate-200/80 dark:bg-slate-700 text-[10px] font-bold">
                            {act.club_name}
                          </span>
                          <span className="text-[11px] font-semibold text-slate-500">
                            {act.type} · {act.academic_year || '2026/2027'}
                          </span>
                        </div>
                        <h3 className="text-sm sm:text-base font-extrabold text-slate-900 dark:text-white leading-snug">
                          {act.title}
                        </h3>
                        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                          <span className="inline-flex items-center gap-1"><Calendar className="w-3 h-3" /> {act.event_date}</span>
                          <span className="inline-flex items-center gap-1"><MapPin className="w-3 h-3" /> {act.location}</span>
                          <span className="inline-flex items-center gap-1"><Users className="w-3 h-3" /> <strong>{act.participants_count || act.checked_in_count || 0}</strong> participants</span>
                          <span>Photos : <strong>{act.photos_count}</strong></span>
                          <span>Dépenses : <strong>{act.total_spent_dh.toLocaleString('fr-FR')} DH</strong></span>
                          {act.supervisor_name && <span>Encadrant : <strong>{act.supervisor_name}</strong></span>}
                        </div>
                      </div>
                    </div>

                    {/* Completeness Score Badge + Late Bilan Alert */}
                    <div className="flex lg:flex-col items-center lg:items-end justify-between gap-1.5 shrink-0">
                      <span
                        className={`px-2.5 py-1 rounded-full text-[10px] font-extrabold ${
                          ck.pct >= 80
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                            : ck.pct >= 50
                              ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                              : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                        }`}
                      >
                        Dossier {ck.doneCount}/{ck.total} ({ck.pct}%)
                      </span>
                      {isOverdueBilan(act) && (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 dark:bg-rose-950/60 dark:text-rose-300 text-[10px] font-extrabold">
                          <AlertTriangle className="w-3 h-3" />
                          {act.status === 'changes_requested' ? 'Complément en attente' : 'Bilan en retard (+7j)'}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* 6-Piece Archive Completeness Pills + Action Exports */}
                  <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5 pt-2.5 border-t border-slate-200/70 dark:border-slate-700/70">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-extrabold uppercase text-slate-400 mr-0.5">Pièces :</span>
                      {ck.items.map((item) => (
                        <span
                          key={item.key}
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg text-[10px] font-bold border ${
                            item.done
                              ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                              : 'bg-white dark:bg-slate-900 text-slate-400 border-slate-200 dark:border-slate-700'
                          }`}
                        >
                          {item.done ? '✓' : '○'} {item.label}
                        </span>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => onSelectActivity(act.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#0c2340] hover:bg-[#16365f] text-white text-[11px] font-bold"
                      >
                        <FolderOpen className="w-3.5 h-3.5 text-amber-300" /> Dossier 3 Phases
                      </button>
                      <button
                        type="button"
                        onClick={() => void openPdfBlobSafe(`/clubs/communication/activities/${act.id}/post-report-pdf`, 'Rapport Post-Evenement')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                      >
                        <Award className="w-3.5 h-3.5" /> Rapport PDF
                      </button>
                      <button
                        type="button"
                        disabled={downloadingId === `word-${act.id}`}
                        onClick={() =>
                          void downloadBlobFile(
                            `/clubs/communication/activities/${act.id}/post-report-word`,
                            `Rapport_Post_Evenement_${act.id}.doc`,
                            `word-${act.id}`
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-bold disabled:opacity-50"
                      >
                        <FileText className="w-3.5 h-3.5" /> Word (.doc)
                      </button>
                      <button
                        type="button"
                        disabled={downloadingId === `zip-${act.id}`}
                        onClick={() =>
                          void downloadBlobFile(
                            `/clubs/communication/activities/${act.id}/archive-zip`,
                            `Archive_Complete_${act.id}.zip`,
                            `zip-${act.id}`
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sky-100 hover:bg-sky-200 dark:bg-sky-950/60 text-sky-900 dark:text-sky-200 text-[11px] font-bold disabled:opacity-50"
                      >
                        <FileArchive className="w-3.5 h-3.5" /> ZIP
                      </button>
                      <button
                        type="button"
                        onClick={() => void openPdfBlobSafe(`/clubs/communication/activities/${act.id}/authorization-pdf`, 'Autorisation')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-amber-100 hover:bg-amber-200 text-amber-900 text-[11px] font-bold"
                      >
                        <FileText className="w-3.5 h-3.5" /> Autorisation
                      </button>
                      <button
                        type="button"
                        onClick={() => void openPdfBlobSafe(`/clubs/communication/activities/${act.id}/attendance-pdf`, 'Liste Presences')}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-200 hover:bg-slate-300 dark:bg-slate-700 text-slate-800 dark:text-slate-100 text-[11px] font-bold"
                      >
                        <Download className="w-3.5 h-3.5" /> Présences
                      </button>
                      {act.status !== 'completed' && !act.is_archived && act.status !== 'rejected' && (
                        <button
                          type="button"
                          disabled={remindingId === act.id}
                          onClick={() => void handleRemindClub(act)}
                          title="Envoyer une notification temps réel et un e-mail de relance au Président du club"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-rose-100 hover:bg-rose-200 dark:bg-rose-950/60 text-rose-800 dark:text-rose-200 text-[11px] font-extrabold disabled:opacity-50"
                        >
                          <BellRing className="w-3.5 h-3.5" /> {remindingId === act.id ? 'Envoi...' : 'Relancer Club'}
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
