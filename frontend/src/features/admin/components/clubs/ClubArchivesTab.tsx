import React, { useMemo, useState } from 'react';
import { Archive, Award, Calendar, Download, FileText, FolderOpen, Search, Users } from 'lucide-react';
import { ClubActivity, ClubStat } from './ClubTypes';
import { openPdfBlobSafe } from './openPdfBlobSafe';

interface Props {
  clubs: ClubStat[];
  activities: ClubActivity[];
  availableYears: string[];
  onSelectActivity: (activityId: string) => void;
}

export const ClubArchivesTab: React.FC<Props> = ({ clubs, activities, availableYears, onSelectActivity }) => {
  const [selectedClubId, setSelectedClubId] = useState<number | 'all'>('all');
  const [yearFilter, setYearFilter] = useState<string>('all');
  const [phaseFilter, setPhaseFilter] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [search, setSearch] = useState<string>('');

  const availableTypes = useMemo(() => {
    return Array.from(new Set(activities.map((a) => a.type).filter(Boolean))).sort();
  }, [activities]);

  const clubSummaries = useMemo(() => {
    return clubs.map((c) => {
      const clubActs = activities.filter((a) => a.club_id === c.id);
      const archivedCount = clubActs.filter((a) => a.is_archived || a.status === 'completed').length;
      const participants = clubActs.reduce((s, a) => s + (a.participants_count || a.checked_in_count || 0), 0);
      return { club: c, total: clubActs.length, archivedCount, participants };
    });
  }, [clubs, activities]);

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

  const realizationRate = useMemo(() => {
    const valid = activities.filter((a) => a.status !== 'rejected').length;
    const done = activities.filter((a) => a.status === 'completed' || a.is_archived).length;
    return valid > 0 ? Math.round((done / valid) * 100) : 0;
  }, [activities]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return activities.filter((a) => {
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
  }, [activities, selectedClubId, yearFilter, typeFilter, phaseFilter, search]);

  const phaseBadge = (a: ClubActivity) => {
    if (a.is_archived) return { label: 'Phase 3 · Archivé ✓', cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300' };
    if (a.status === 'completed') return { label: 'Phase 3 · Clôturé', cls: 'bg-teal-100 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300' };
    if (a.status === 'approved') return { label: 'Phase 2 · En cours / Autorisé', cls: 'bg-sky-100 text-sky-800 dark:bg-sky-950/60 dark:text-sky-300' };
    return { label: 'Phase 1 · Planification', cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' };
  };

  return (
    <div className="space-y-5">
      {/* Visual Statistics Dashboard (Cahier des Charges §5.5) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="text-xs sm:text-sm font-extrabold text-[#0c2340] dark:text-white uppercase tracking-wide">
                Répartition par Typologie d’Événement
              </h3>
              <p className="text-[11px] text-slate-500">Indicateurs institutionnels · {activities.length} activité(s)</p>
            </div>
            <span className="px-2.5 py-1 rounded-full bg-emerald-50 dark:bg-emerald-950/50 text-emerald-700 dark:text-emerald-300 text-[11px] font-extrabold">
              Réalisation : {realizationRate}%
            </span>
          </div>
          {typeStats.length === 0 ? (
            <div className="text-xs text-slate-400 py-4 text-center">Aucune activité enregistrée.</div>
          ) : (
            <div className="space-y-2.5">
              {typeStats.map((st, idx) => {
                const colors = ['bg-[#0c2340]', 'bg-amber-500', 'bg-emerald-500', 'bg-sky-500', 'bg-indigo-500', 'bg-rose-500'];
                return (
                  <div key={st.type} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-700 dark:text-slate-200 truncate">{st.type}</span>
                      <span className="text-slate-500 tabular-nums">{st.count} ({st.pct}%)</span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className={`h-full rounded-full ${colors[idx % colors.length]}`} style={{ width: `${st.pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 shadow-sm space-y-3">
          <div>
            <h3 className="text-xs sm:text-sm font-extrabold text-[#0c2340] dark:text-white uppercase tracking-wide">
              Participation &amp; Impact par Club
            </h3>
            <p className="text-[11px] text-slate-500">Volume cumulé de participants par structure associative</p>
          </div>
          {clubSummaries.length === 0 ? (
            <div className="text-xs text-slate-400 py-4 text-center">Aucun club actif.</div>
          ) : (
            <div className="space-y-2.5">
              {clubSummaries.slice(0, 6).map(({ club, participants, total, archivedCount }) => {
                const pct = Math.max(4, Math.round((participants / maxClubParticipants) * 100));
                return (
                  <div key={club.id} className="space-y-1">
                    <div className="flex items-center justify-between text-xs font-bold gap-2">
                      <span className="text-slate-700 dark:text-slate-200 truncate">{club.name}</span>
                      <span className="text-slate-500 shrink-0 tabular-nums">
                        {participants} part. · {archivedCount}/{total} clôturés
                      </span>
                    </div>
                    <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div className="h-full rounded-full bg-gradient-to-r from-[#0c2340] to-amber-500" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* Club Dossiers Grid */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 sm:p-5 space-y-3 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm sm:text-base font-extrabold text-[#0c2340] dark:text-white flex items-center gap-2">
              <Archive className="w-4 h-4 text-amber-500" /> Dossiers d’Archivage Numérique par Club
            </h2>
            <p className="text-xs text-slate-500">
              Sélectionnez un club pour consulter son historique complet d’activités, rapports post-événement et pièces archivées.
            </p>
          </div>
          {selectedClubId !== 'all' && (
            <button
              type="button"
              onClick={() => setSelectedClubId('all')}
              className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:bg-slate-200"
            >
              Afficher tous les clubs ({activities.length})
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {clubSummaries.map(({ club, total, archivedCount, participants }) => {
            const active = selectedClubId === club.id;
            return (
              <button
                key={club.id}
                type="button"
                onClick={() => setSelectedClubId(active ? 'all' : club.id)}
                className={`text-left p-4 rounded-2xl border transition flex items-start justify-between gap-3 ${
                  active
                    ? 'bg-[#0c2340] text-white border-[#0c2340] ring-2 ring-amber-400'
                    : 'bg-slate-50/70 dark:bg-slate-800/40 border-slate-200 dark:border-slate-700 hover:border-amber-400'
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2">
                    <FolderOpen className={`w-4 h-4 shrink-0 ${active ? 'text-amber-300' : 'text-amber-500'}`} />
                    <span className="font-extrabold text-xs sm:text-sm truncate">{club.name}</span>
                  </div>
                  <div className={`text-[11px] mt-1 ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                    {total} activité(s) · {archivedCount} clôturée(s) · {participants} participants
                  </div>
                </div>
                <span className={`px-2 py-0.5 rounded-full text-[10px] font-extrabold shrink-0 ${
                  active ? 'bg-amber-400 text-[#0c2340]' : 'bg-white dark:bg-slate-900 text-slate-700 dark:text-slate-200 border border-slate-200 dark:border-slate-700'
                }`}>
                  {total}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Multicriteria Search Bar (Cahier des Charges §5.4) */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-4 shadow-sm space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          <div className="lg:col-span-2 relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Rechercher par titre, thème, intervenant, encadrant, sponsor..."
              className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 text-xs"
            />
          </div>
          <select
            value={yearFilter}
            onChange={(e) => setYearFilter(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold"
          >
            <option value="all">Toutes les années</option>
            {availableYears.map((y) => (
              <option key={y} value={y}>{y}</option>
            ))}
          </select>
          <select
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold"
          >
            <option value="all">Tous les types</option>
            {availableTypes.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
          <select
            value={phaseFilter}
            onChange={(e) => setPhaseFilter(e.target.value)}
            className="rounded-xl border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-xs font-semibold"
          >
            <option value="all">Toutes les phases</option>
            <option value="avant">Phase 1 · Avant (Planification)</option>
            <option value="pendant">Phase 2 · Pendant (En cours)</option>
            <option value="apres">Phase 3 · Après (Bilan)</option>
            <option value="archived">Uniquement Archivées / Clôturées</option>
          </select>
        </div>

        {/* Results */}
        {filtered.length === 0 ? (
          <div className="py-10 text-center text-xs text-slate-500">
            Aucun dossier d’activité ne correspond à ces critères de recherche.
          </div>
        ) : (
          <div className="space-y-2.5 pt-1">
            {filtered.map((act) => {
              const pb = phaseBadge(act);
              return (
                <div
                  key={act.id}
                  className="p-4 rounded-2xl border border-slate-200 dark:border-slate-800 bg-slate-50/50 dark:bg-slate-800/30 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="space-y-1 min-w-0">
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
                    <h3 className="text-sm font-extrabold text-slate-900 dark:text-white truncate">{act.title}</h3>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                      <span className="inline-flex items-center gap-1"><Calendar className="w-3 h-3" /> {act.event_date}</span>
                      <span className="inline-flex items-center gap-1"><Users className="w-3 h-3" /> {act.participants_count || act.checked_in_count || 0} participants</span>
                      <span>Photos : <strong>{act.photos_count}</strong></span>
                      <span>Dépenses : <strong>{act.total_spent_dh.toLocaleString('fr-FR')} DH</strong></span>
                      {act.supervisor_name && <span>Encadrant : <strong>{act.supervisor_name}</strong></span>}
                    </div>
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
                      className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold"
                    >
                      <Award className="w-3.5 h-3.5" /> Rapport PDF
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
