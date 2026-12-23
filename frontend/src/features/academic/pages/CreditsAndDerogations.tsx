import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { Shield, BookOpen, AlertTriangle, ShieldCheck, Search, Settings2, Users, RefreshCw } from 'lucide-react';
import api from '@shared/lib/api';

export default function CreditsAndDerogations() {
  const [search, setSearch] = useState('');
  const [selectedFiliere, setSelectedFiliere] = useState('all');

  const { data: students = [], isLoading, refetch } = useQuery<any[]>({
    queryKey: ['academic-credits-students'],
    queryFn: async () => {
      const res = await api.get('/students', { params: { per_page: 200 } });
      const raw = res.data?.data?.data ?? res.data?.data ?? res.data ?? [];
      return Array.isArray(raw) ? raw : [];
    },
  });

  const { data: filieres = [] } = useQuery<any[]>({
    queryKey: ['academic-credits-filieres'],
    queryFn: async () => {
      const res = await api.get('/filieres');
      const raw = res.data?.data ?? res.data ?? [];
      return Array.isArray(raw) ? raw : [];
    },
  });

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students.filter((s) => {
      const filiereName = s.filiere?.name || s.latest_pathway?.filiere?.name || '';
      const filiereId = String(s.filiere_id || s.latest_pathway?.filiere_id || '');
      if (selectedFiliere !== 'all' && filiereId !== selectedFiliere) return false;
      if (q) {
        const fullName = s.user?.name || `${s.first_name || ''} ${s.last_name || ''}`;
        const hay = `${fullName} ${s.cne || ''} ${s.student_number || ''} ${s.cin || ''} ${filiereName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [students, search, selectedFiliere]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-10 font-sans">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary text-[#DFA642] flex items-center justify-center">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-foreground erp-page-title">Gestion des Crédits & Cas Spéciaux</h1>
            <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mt-0.5">
              Régulation académique LMD, dérogations et suivi des modules en crédit
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => void refetch()}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl border border-border bg-card hover:bg-muted text-xs font-semibold cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          <span>Actualiser</span>
        </button>
      </div>

      {/* Rules Box */}
      <div className="bg-gradient-to-r from-[#133A72] to-[#1d4f99] rounded-2xl p-6 text-white shadow-sm">
        <div className="inline-flex items-center gap-2 bg-white/15 px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest mb-3">
          <Shield className="w-3 h-3 text-[#DFA642]" /> Cadre Réglementaire LMD (ENCG Fès)
        </div>
        <h2 className="text-lg font-bold mb-3">Règles Nationales de Progression & Cas Exceptionnels</h2>
        <ul className="space-y-2 text-xs sm:text-sm text-blue-100 leading-relaxed">
          <li className="flex items-start gap-2">
            <span className="mt-1.5 w-1.5 h-1.5 bg-[#DFA642] rounded-full shrink-0" />
            <p>
              <strong>Crédit de Module :</strong> Un étudiant n'ayant pas validé un ou plusieurs modules (note &lt; 10) mais ayant une moyenne générale ≥ 10/20 (sans note éliminatoire) est autorisé à s'inscrire en année supérieure avec crédit des modules restants.
            </p>
          </li>
          <li className="flex items-start gap-2">
            <span className="mt-1.5 w-1.5 h-1.5 bg-[#DFA642] rounded-full shrink-0" />
            <p>
              <strong>Dérogation Spéciale :</strong> Une dérogation administrative exceptionnelle peut être accordée par le chef d'établissement suite à la décision du conseil pédagogique.
            </p>
          </li>
        </ul>
      </div>

      {/* KPI Cards Row (100% Real Counts) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card rounded-2xl p-5 border border-border flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Effectif Global</div>
            <div className="text-3xl font-bold text-foreground tabular-nums">{students.length}</div>
          </div>
          <div className="p-3 bg-primary/10 rounded-xl text-primary">
            <Users className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card rounded-2xl p-5 border border-border flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Affichés</div>
            <div className="text-3xl font-bold text-primary tabular-nums">{filtered.length}</div>
          </div>
          <div className="p-3 bg-blue-500/10 rounded-xl text-blue-600">
            <BookOpen className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card rounded-2xl p-5 border border-border flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">Actifs Réguliers</div>
            <div className="text-3xl font-bold text-emerald-600 tabular-nums">
              {students.filter((s) => s.status === 'active').length}
            </div>
          </div>
          <div className="p-3 bg-emerald-500/10 rounded-xl text-emerald-600">
            <ShieldCheck className="w-5 h-5" />
          </div>
        </div>

        <div className="bg-card rounded-2xl p-5 border border-border flex items-center justify-between">
          <div>
            <div className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground mb-1">En Attente / Autres</div>
            <div className="text-3xl font-bold text-amber-600 tabular-nums">
              {students.filter((s) => s.status !== 'active').length}
            </div>
          </div>
          <div className="p-3 bg-amber-500/10 rounded-xl text-amber-600">
            <AlertTriangle className="w-5 h-5" />
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="bg-card rounded-2xl p-4 border border-border flex flex-wrap items-center gap-3">
        <div className="flex-1 min-w-[220px] relative">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Nom, CNE, Matricule, CIN..."
            className="w-full pl-10 pr-4 py-2 bg-muted/40 border border-border text-sm focus:outline-none focus:border-primary rounded-[var(--control-radius)]"
          />
        </div>
        <select
          value={selectedFiliere}
          onChange={(e) => setSelectedFiliere(e.target.value)}
          className="border border-border bg-muted/40 px-4 py-2 text-sm text-foreground outline-none rounded-[var(--control-radius)]"
        >
          <option value="all">Toutes les Filières</option>
          {filieres.map((f: any) => (
            <option key={f.id} value={String(f.id)}>
              {f.code ? `${f.code} — ${f.name}` : f.name}
            </option>
          ))}
        </select>
        {(search || selectedFiliere !== 'all') && (
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setSelectedFiliere('all');
            }}
            className="text-xs font-semibold text-muted-foreground hover:text-foreground px-3 py-2 cursor-pointer"
          >
            Réinitialiser
          </button>
        )}
      </div>

      {/* Table */}
      <div className="bg-card rounded-2xl border border-border overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-[11px] text-muted-foreground font-bold uppercase tracking-wider bg-muted/50 border-b border-border">
              <tr>
                <th className="px-6 py-3.5">Étudiant</th>
                <th className="px-6 py-3.5">Filière & Semestre</th>
                <th className="px-6 py-3.5">Statut</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {isLoading ? (
                <tr>
                  <td colSpan={4} className="px-6 py-10 text-center text-xs text-muted-foreground">
                    Chargement des dossiers étudiants…
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-6 py-10 text-center text-xs text-muted-foreground">
                    Aucun étudiant trouvé pour ce filtre.
                  </td>
                </tr>
              ) : (
                filtered.map((s) => {
                  const fullName = s.user?.name || `${s.first_name || ''} ${s.last_name || ''}`.trim() || `Étudiant #${s.id}`;
                  const filiere = s.filiere?.name || s.latest_pathway?.filiere?.name || 'Non affecté';
                  const sem = s.latest_pathway?.current_semester ? `S${s.latest_pathway.current_semester}` : '';
                  return (
                    <tr key={s.id} className="hover:bg-muted/40 transition-colors">
                      <td className="px-6 py-3.5">
                        <div className="font-bold text-foreground">{fullName}</div>
                        <div className="text-xs text-muted-foreground font-mono">{s.cne || s.student_number || `#${s.id}`}</div>
                      </td>
                      <td className="px-6 py-3.5">
                        <span className="font-medium text-foreground">{filiere}</span>
                        {sem && <span className="ml-2 px-1.5 py-0.5 rounded bg-primary/10 text-primary text-[10px] font-bold">{sem}</span>}
                      </td>
                      <td className="px-6 py-3.5">
                        <span className="px-2.5 py-1 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-800">
                          {s.status === 'active' ? 'Régulier / Actif' : s.status || '—'}
                        </span>
                      </td>
                      <td className="px-6 py-3.5 text-right">
                        <Link
                          to={`/admin/students-credits/${s.id}/manage`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:bg-primary/90"
                        >
                          <Settings2 className="w-3.5 h-3.5" />
                          <span>Gérer</span>
                        </Link>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
