import React, { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  IdCard,
  Search,
  ShieldAlert,
  CheckCircle,
  RefreshCw,
  Printer,
  Check,
  X,
  ShieldOff,
  ImageOff,
  Upload,
  RotateCcw,
  Stamp,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '@/shared/lib/api';
import { Button } from '@/shared/components/ui/Button';
import { toast } from 'sonner';
import CustomSelect from '@/shared/components/ui/CustomSelect';
import QRCode from 'react-qr-code';
import { ZelligeCornerWatermark, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';
import type { DirectorStampData } from '@features/admin/components/DirectorStampPanel';

interface StudentCardItem {
  id: number | null;
  student_id: number;
  card_number: string;
  qr_token: string | null;
  status: string;
  expires_at: string | null;
  academic_year: string | null;
  photo_url: string | null;
  student: {
    id: number;
    name: string;
    email: string;
    cne: string;
    cin: string;
    filiere: string;
    group: string;
  };
  institution: {
    name: string;
  };
}

export default function AdminStudentCardsPage() {
  const queryClient = useQueryClient();

  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('all');
  const [filiereId, setFiliereId] = useState('all');
  const [groupId, setGroupId] = useState('all');
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);
  const [photoFilter, setPhotoFilter] = useState<'all' | 'with_photo' | 'without_photo'>('all');
  const [printMode, setPrintMode] = useState<'full' | 'verso_only'>('full');
  const [excludedCnesText, setExcludedCnesText] = useState('');

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [selectedCards, setSelectedCards] = useState<StudentCardItem[]>([]);
  const [bulkExpiresAt, setBulkExpiresAt] = useState('');
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [, setIsPrinting] = useState(false);

  const { data: directorStamp } = useQuery<DirectorStampData>({
    queryKey: ['admin-director-stamp'],
    queryFn: () => api.get('/admin/director-stamp', { suppressToast: true } as any).then((res) => res.data.data),
    staleTime: 5 * 60 * 1000,
    refetchOnWindowFocus: false,
  });

  const excludedCneSet = useMemo(() => {
    const tokens = excludedCnesText
      .split(/[\s,;|\r\n]+/)
      .map((item) => item.trim().toUpperCase())
      .filter((item) => item.length >= 4 && item !== 'CNE');
    return new Set(tokens);
  }, [excludedCnesText]);

  const { data: filieres } = useQuery({
    queryKey: ['filieres-list'],
    queryFn: () => api.get('/filieres').then((res) => res.data.data),
  });

  const { data: groups } = useQuery({
    queryKey: ['groups-list'],
    queryFn: () => api.get('/groups').then((res) => res.data.data),
  });

  const { data: cardResponse, isLoading, refetch } = useQuery({
    queryKey: ['admin-student-cards', search, status, filiereId, groupId, page, perPage],
    queryFn: () => {
      const params: Record<string, any> = { page, per_page: perPage };
      if (search) params.search = search;
      if (status !== 'all') params.status = status;
      if (filiereId !== 'all') params.filiere_id = filiereId;
      if (groupId !== 'all') params.group_id = groupId;
      return api.get('/student-cards', { params }).then((res) => res.data);
    },
  });

  const rawCardsData: StudentCardItem[] = useMemo(
    () => (cardResponse?.data || []) as StudentCardItem[],
    [cardResponse?.data]
  );
  const withoutPhotoCount = rawCardsData.filter((c) => !c.photo_url).length;
  const cardsData: StudentCardItem[] = useMemo(() => {
    return rawCardsData.filter((c) => {
      const cneUpper = String(c.student?.cne || '').trim().toUpperCase();
      if (cneUpper && excludedCneSet.has(cneUpper)) return false;
      if (photoFilter === 'with_photo') return Boolean(c.photo_url);
      if (photoFilter === 'without_photo') return !c.photo_url;
      return true;
    });
  }, [rawCardsData, excludedCneSet, photoFilter]);

  const meta = cardResponse?.meta || { total: 0, current_page: 1, last_page: 1 };

  const printableCards = useMemo(() => {
    return selectedCards.filter((c) => {
      const cneUpper = String(c.student?.cne || '').trim().toUpperCase();
      return !cneUpper || !excludedCneSet.has(cneUpper);
    });
  }, [selectedCards, excludedCneSet]);

  const handleImportExclusionFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const lines = text
      .split(/\r?\n/)
      .map((line) => line.split(/[;,]/)[0]?.trim())
      .filter(Boolean) as string[];
    const cleaned = lines.filter((item) => item.toUpperCase() !== 'CNE');
    setExcludedCnesText((prev) => [prev.trim(), ...cleaned].filter(Boolean).join('\n'));
    toast.success(`${cleaned.length} CNE ajouté(s) à la liste d’exclusion d’impression.`);
    e.target.value = '';
  };

  const updateStatusMutation = useMutation({
    mutationFn: ({ cardId, newStatus }: { cardId: number; newStatus: string }) => {
      return api.patch(`/student-cards/${cardId}/status`, { status: newStatus });
    },
    onSuccess: () => {
      toast.success('Statut de la carte mis à jour.');
      queryClient.invalidateQueries({ queryKey: ['admin-student-cards'] });
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Erreur lors de la mise à jour.');
    },
  });

  const bulkGenerateMutation = useMutation({
    mutationFn: (payload: { student_ids: number[]; expires_at?: string }) => {
      return api.post('/student-cards/bulk', payload);
    },
    onSuccess: (res) => {
      toast.success(res.data.message || 'Cartes générées avec succès.');
      setSelectedIds([]);
      setSelectedCards([]);
      setShowBulkModal(false);
      queryClient.invalidateQueries({ queryKey: ['admin-student-cards'] });
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Erreur de génération en masse.');
    },
  });

  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(cardsData.map((item) => item.student_id));
      setSelectedCards(cardsData);
    } else {
      setSelectedIds([]);
      setSelectedCards([]);
    }
  };

  const handleSelectRow = (item: StudentCardItem) => {
    if (selectedIds.includes(item.student_id)) {
      setSelectedIds((prev) => prev.filter((id) => id !== item.student_id));
      setSelectedCards((prev) => prev.filter((c) => c.student_id !== item.student_id));
    } else {
      setSelectedIds((prev) => [...prev, item.student_id]);
      setSelectedCards((prev) => [...prev, item]);
    }
  };

  const handlePrintSelected = () => {
    if (printableCards.length === 0) {
      toast.error('Veuillez sélectionner au moins un étudiant (non exclu) à imprimer.');
      return;
    }
    setIsPrinting(true);
    setTimeout(() => {
      window.print();
      setIsPrinting(false);
    }, 300);
  };

  const handleBulkGenerate = () => {
    const studentIdsToGenerate = printableCards
      .filter((c) => c.status === 'not_generated')
      .map((c) => c.student_id);

    if (studentIdsToGenerate.length === 0) {
      toast.error('Aucun étudiant sans carte dans la sélection.');
      return;
    }

    bulkGenerateMutation.mutate({
      student_ids: studentIdsToGenerate,
      expires_at: bulkExpiresAt || undefined,
    });
  };

  const renderStatus = (item: StudentCardItem) => {
    const configs: Record<string, { label: string; classes: string }> = {
      active: { label: 'Active', classes: 'bg-emerald-500/10 text-emerald-600 border border-emerald-500/20' },
      suspended: { label: 'Suspendue', classes: 'bg-amber-500/10 text-amber-600 border border-amber-500/20' },
      lost: { label: 'Perdue', classes: 'bg-rose-500/10 text-rose-600 border border-rose-500/20' },
      stolen: { label: 'Volée', classes: 'bg-red-500/10 text-red-600 border border-red-500/20' },
      revoked: { label: 'Révoquée', classes: 'bg-gray-500/10 text-gray-500 border border-gray-500/20' },
      expired: { label: 'Expirée', classes: 'bg-slate-500/10 text-slate-500 border border-slate-500/20' },
      not_generated: { label: 'Non Générée', classes: 'bg-muted text-muted-foreground border border-border' },
    };
    const config = configs[item.status] || configs.not_generated;
    return (
      <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${config.classes}`}>
        {config.label}
      </span>
    );
  };

  return (
    <>
      <style>{`
        @media print {
          @page { size: A4 portrait; margin: 8mm; }
          body * { visibility: hidden !important; }
          .print-cards-grid, .print-cards-grid * { visibility: visible !important; }
          .print-cards-grid {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 100vw !important;
            background: white !important;
            z-index: 99999999 !important;
            display: grid !important;
            grid-template-columns: repeat(2, 86mm) !important;
            gap: 6mm !important;
            padding: 6mm !important;
            align-content: start !important;
            justify-content: start !important;
          }
        }
      `}</style>

      <div className="space-y-6 p-4 md:p-6 max-w-7xl mx-auto no-print font-sans pb-24">
        {/* Hero Header */}
        <div className="relative overflow-hidden rounded-2xl erp-page-banner !border-t-0 text-white">
          <ZelligeFrieze height={5} className="relative z-20" />
          <ZelligeCornerWatermark side="end" inverted />

          <div className="relative z-10 p-6 md:p-8 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="flex items-center gap-5">
              <div className="w-16 h-16 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center text-[#DFA642] shrink-0">
                <IdCard className="w-8 h-8" />
              </div>
              <div>
                <div className="inline-flex items-center gap-2 bg-white/10 text-[#DFA642] px-3 py-1 rounded-md text-[10px] font-bold uppercase tracking-widest mb-2 border border-white/15">
                  <ShieldAlert className="w-3.5 h-3.5" /> Cartes PVC Recto / Verso · Standard Officiel ENCG Fès
                </div>
                <h1 className="text-white erp-page-title">Cartes Étudiants — Impression par Lot</h1>
                <p className="text-blue-100/85 text-xs sm:text-sm max-w-2xl font-medium mt-1">
                  La première inscription crée une carte complète Recto/Verso ; une réinscription imprime uniquement la nouvelle case académique au verso (7 cases AP / DENCG).
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap shrink-0">
              <Link
                to="/admin/settings#director-stamp"
                className="flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl font-semibold border border-white/15 transition-colors text-xs"
              >
                <Stamp className="w-4 h-4 text-[#DFA642]" /> Cachet Directeur
              </Link>
              <button
                type="button"
                onClick={() => refetch()}
                className="flex items-center gap-2 px-4 py-2.5 bg-white/10 hover:bg-white/20 text-white rounded-xl font-semibold border border-white/15 transition-colors text-xs cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 text-[#DFA642]" /> Actualiser
              </button>
            </div>
          </div>
        </div>

        {/* 5 Operational KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-card border border-border p-4 rounded-xl flex items-center gap-4">
            <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
              <IdCard className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-semibold">Étudiants Inscrits</p>
              <p className="text-xl font-bold tabular-nums">{meta.total}</p>
            </div>
          </div>

          <div className="bg-card border border-border p-4 rounded-xl flex items-center gap-4">
            <div className="w-10 h-10 bg-emerald-500/10 rounded-lg flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-semibold">Cartes Sélectionnées</p>
              <p className="text-xl font-bold tabular-nums">{printableCards.length}</p>
            </div>
          </div>

          <div className="bg-card border border-border p-4 rounded-xl flex items-center gap-4">
            <div className="w-10 h-10 bg-[#2A7B76]/12 rounded-lg flex items-center justify-center">
              <Check className="w-5 h-5 text-[#2A7B76]" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-semibold">Cartes Actives</p>
              <p className="text-xl font-bold tabular-nums">
                {rawCardsData.filter((c) => c.status === 'active').length}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setPhotoFilter((prev) => (prev === 'without_photo' ? 'all' : 'without_photo'))}
            className={`bg-card border p-4 rounded-xl flex items-center gap-4 text-start transition-colors cursor-pointer ${
              photoFilter === 'without_photo'
                ? 'border-[#A31F24] ring-2 ring-[#A31F24]/20'
                : 'border-border hover:border-primary/40'
            }`}
          >
            <div className="w-10 h-10 bg-[#A31F24]/10 rounded-lg flex items-center justify-center">
              <ImageOff className="w-5 h-5 text-[#A31F24]" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-semibold">Sans photo</p>
              <p className="text-xl font-bold tabular-nums">{withoutPhotoCount}</p>
            </div>
          </button>

          <div className="bg-card border border-border p-4 rounded-xl flex items-center gap-4">
            <div className="w-10 h-10 bg-amber-500/10 rounded-lg flex items-center justify-center">
              <ShieldOff className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-semibold">CNE Exclus</p>
              <p className="text-xl font-bold tabular-nums">{excludedCneSet.size}</p>
            </div>
          </div>
        </div>

        {/* Print Mode + Batch Size + CNE Exclusion Panel */}
        <div className="bg-card border border-border p-5 rounded-xl space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border pb-3.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground me-1">
                Mode d’impression :
              </span>
              <button
                type="button"
                onClick={() => setPrintMode('full')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  printMode === 'full'
                    ? 'bg-[#133A72] text-white border-[#133A72]'
                    : 'bg-muted/40 text-foreground border-border hover:bg-muted'
                }`}
              >
                Carte complète Recto / Verso (1re inscription)
              </button>
              <button
                type="button"
                onClick={() => setPrintMode('verso_only')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  printMode === 'verso_only'
                    ? 'bg-[#2A7B76] text-white border-[#2A7B76]'
                    : 'bg-muted/40 text-foreground border-border hover:bg-muted'
                }`}
              >
                Case verso uniquement (Réinscription)
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filtre photo"
                value={photoFilter}
                onChange={(e) => setPhotoFilter(e.target.value as 'all' | 'with_photo' | 'without_photo')}
                className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold"
              >
                <option value="all">Toutes les photos</option>
                <option value="with_photo">Avec photo uniquement</option>
                <option value="without_photo">Sans photo uniquement</option>
              </select>
              <select
                aria-label="Cartes par lot"
                value={perPage}
                onChange={(e) => {
                  setPerPage(Number(e.target.value));
                  setPage(1);
                }}
                className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold"
              >
                <option value={15}>15 cartes / lot</option>
                <option value={25}>25 cartes / lot</option>
                <option value={50}>50 cartes / lot</option>
              </select>
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-xs font-bold text-foreground">CNE à exclure de l’impression</h3>
                <p className="text-[11px] text-muted-foreground">
                  Exclusion automatique dès la saisie (un CNE par ligne, ou séparés par espaces/virgules/points-virgules, ou import CSV).
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-muted/40 hover:bg-muted px-3 py-1.5 text-xs font-semibold cursor-pointer transition-colors">
                  <Upload className="w-3.5 h-3.5 text-primary" />
                  <span>Importer CSV</span>
                  <input type="file" accept=".csv,.txt" className="sr-only" onChange={handleImportExclusionFile} />
                </label>
                {excludedCnesText.trim() && (
                  <button
                    type="button"
                    onClick={() => setExcludedCnesText('')}
                    className="inline-flex items-center gap-1 rounded-lg border border-border bg-background hover:bg-muted px-3 py-1.5 text-xs font-semibold text-muted-foreground cursor-pointer"
                  >
                    <RotateCcw className="w-3.5 h-3.5" /> Effacer
                  </button>
                )}
              </div>
            </div>
            <textarea
              rows={2}
              value={excludedCnesText}
              onChange={(e) => setExcludedCnesText(e.target.value)}
              placeholder="Exemple : N134364000, N133351756"
              className="w-full rounded-lg border border-border bg-muted/20 px-3 py-2 font-mono text-xs text-foreground focus:outline-none focus:ring-2 focus:ring-primary/30"
            />
          </div>
        </div>

        {/* Filters Area */}
        <div className="bg-card border border-border p-4 rounded-xl flex flex-col md:flex-row gap-4 items-stretch md:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              type="text"
              placeholder="Rechercher par nom, email, CNE, CNIE ou N° de carte..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
              className="w-full pl-10 pr-3 py-2 text-sm bg-muted/30 border border-border focus:outline-none focus:ring-2 focus:ring-primary text-foreground rounded-[var(--control-radius)]"
            />
          </div>

          <div className="w-full md:w-[220px]">
            <CustomSelect
              value={filiereId}
              onChange={(val) => {
                setFiliereId(val);
                setPage(1);
              }}
              placeholder="Toutes Filières"
              options={[
                { value: 'all', label: 'Toutes Filières', badge: 'TOUTES' },
                ...(filieres || []).map((f: any) => ({
                  value: String(f.id),
                  label: f.name,
                  badge: f.code || 'FILIÈRE',
                })),
              ]}
            />
          </div>

          <div className="w-full md:w-[200px]">
            <CustomSelect
              value={groupId}
              onChange={(val) => {
                setGroupId(val);
                setPage(1);
              }}
              placeholder="Tous Groupes"
              options={[
                { value: 'all', label: 'Tous Groupes', badge: 'TOUS' },
                ...(groups || []).map((g: any) => ({
                  value: String(g.id),
                  label: g.name,
                  badge: 'GROUPE',
                })),
              ]}
            />
          </div>

          <div className="w-full md:w-[200px]">
            <CustomSelect
              value={status}
              onChange={(val) => {
                setStatus(val);
                setPage(1);
              }}
              placeholder="Tous Statuts"
              options={[
                { value: 'all', label: 'Tous Statuts', badge: 'TOUS' },
                { value: 'not_generated', label: 'Non Générée', badge: 'NEW' },
                { value: 'active', label: 'Active', badge: 'ACTIF' },
                { value: 'suspended', label: 'Suspendue', badge: 'SUSPEND' },
                { value: 'lost', label: 'Perdue', badge: 'PERDU' },
                { value: 'stolen', label: 'Volée', badge: 'VOL' },
                { value: 'revoked', label: 'Révoquée', badge: 'RÉVOQ' },
                { value: 'expired', label: 'Expirée', badge: 'EXPIRÉ' },
              ]}
            />
          </div>
        </div>

        {/* Floating Bulk Actions Bar */}
        {printableCards.length > 0 && (
          <div className="bg-primary/5 border border-primary/20 p-3.5 rounded-xl flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex px-2 py-0.5 rounded bg-primary text-primary-foreground text-xs font-bold font-mono">
                {printableCards.length}
              </span>
              <span className="text-sm font-semibold text-foreground">
                carte(s) prête(s) pour impression ({printMode === 'full' ? 'Recto + Verso' : 'Case verso uniquement'})
              </span>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setShowBulkModal(true)}
                className="flex items-center gap-2 border-primary/30 text-primary hover:bg-primary/10"
              >
                <Check className="w-4 h-4" /> Générer/Activer en masse
              </Button>
              <Button
                variant="outline"
                onClick={handlePrintSelected}
                className="flex items-center gap-2 bg-card hover:bg-muted"
              >
                <Printer className="w-4 h-4" /> Imprimer le lot ({printableCards.length})
              </Button>
            </div>
          </div>
        )}

        {/* Main Table */}
        <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="py-20 text-center text-muted-foreground flex flex-col items-center justify-center">
              <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin mb-3" />
              <span>Chargement des données…</span>
            </div>
          ) : cardsData.length === 0 ? (
            <div className="py-20 text-center text-muted-foreground">
              Aucun étudiant correspondant aux critères (ou tous les CNE sont exclus).
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/40 text-xs font-bold uppercase tracking-wider text-muted-foreground border-b border-border">
                  <tr>
                    <th className="px-6 py-4 w-10">
                      <input
                        type="checkbox"
                        checked={cardsData.length > 0 && selectedIds.length === cardsData.length}
                        onChange={handleSelectAll}
                        className="rounded border-border text-primary focus:ring-primary w-4 h-4"
                      />
                    </th>
                    <th className="px-6 py-4">Étudiant</th>
                    <th className="px-6 py-4">Filière / Groupe</th>
                    <th className="px-6 py-4">Numéro Carte</th>
                    <th className="px-6 py-4">Expiration</th>
                    <th className="px-6 py-4">Statut</th>
                    <th className="px-6 py-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {cardsData.map((item) => (
                    <tr key={item.student_id} className="hover:bg-muted/20 transition-colors">
                      <td className="px-6 py-4">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(item.student_id)}
                          onChange={() => handleSelectRow(item)}
                          className="rounded border-border text-primary focus:ring-primary w-4 h-4"
                        />
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-full bg-primary/10 border border-border flex items-center justify-center shrink-0 overflow-hidden font-bold text-primary">
                            {item.photo_url ? (
                              <img src={item.photo_url} alt="Photo" className="w-full h-full object-cover" />
                            ) : (
                              item.student.name.charAt(0)
                            )}
                          </div>
                          <div>
                            <p className="font-bold text-foreground leading-tight">{item.student.name}</p>
                            <p className="text-xs text-muted-foreground mt-0.5 font-mono">{item.student.cne}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <p className="font-semibold text-foreground">{item.student.filiere}</p>
                        <p className="text-xs text-muted-foreground mt-0.5">{item.student.group}</p>
                      </td>
                      <td className="px-6 py-4">
                        <span className="font-mono text-xs font-bold text-foreground">{item.card_number}</span>
                      </td>
                      <td className="px-6 py-4 text-xs">
                        {item.expires_at ? (
                          new Date(item.expires_at).toLocaleDateString('fr-FR')
                        ) : (
                          <span className="text-muted-foreground">—</span>
                        )}
                      </td>
                      <td className="px-6 py-4">{renderStatus(item)}</td>
                      <td className="px-6 py-4 text-right">
                        {item.status !== 'not_generated' ? (
                          <select
                            value={item.status}
                            onChange={(e) =>
                              updateStatusMutation.mutate({ cardId: item.id!, newStatus: e.target.value })
                            }
                            className="px-2 py-1 text-xs bg-muted border border-border focus:outline-none focus:ring-2 focus:ring-primary text-foreground rounded-[var(--control-radius)]"
                          >
                            <option value="active">Activer</option>
                            <option value="suspended">Suspendre</option>
                            <option value="lost">Déclarer Perdue</option>
                            <option value="stolen">Déclarer Volée</option>
                            <option value="revoked">Révoquer</option>
                            <option value="expired">Marquer Expirée</option>
                          </select>
                        ) : (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => bulkGenerateMutation.mutate({ student_ids: [item.student_id] })}
                          >
                            <Check className="w-3.5 h-3.5 mr-1" /> Générer
                          </Button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {!isLoading && meta.last_page > 1 && (
            <div className="bg-muted/10 px-6 py-4 border-t border-border flex justify-between items-center text-xs">
              <span className="text-muted-foreground">
                Page {meta.current_page} sur {meta.last_page} • Total {meta.total} étudiants
              </span>
              <div className="flex gap-1">
                <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage((p) => p - 1)}>
                  Précédent
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={page === meta.last_page}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Suivant
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Bulk Generation Modal */}
        {showBulkModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
            <div className="bg-card border border-border w-full max-w-md rounded-2xl p-6 shadow-sm space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <h3 className="text-lg font-bold text-foreground">Génération de cartes en masse</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Vous allez générer {printableCards.length} carte(s) d’étudiant.
                  </p>
                </div>
                <button type="button" onClick={() => setShowBulkModal(false)} className="p-1 hover:bg-muted rounded-lg">
                  <X className="w-5 h-5 text-muted-foreground" />
                </button>
              </div>

              <div className="space-y-3">
                <label className="block text-xs font-semibold text-muted-foreground">
                  Date d’expiration personnalisée (Optionnel)
                </label>
                <input
                  type="date"
                  value={bulkExpiresAt}
                  onChange={(e) => setBulkExpiresAt(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-muted/40 border border-border focus:outline-none focus:ring-2 focus:ring-primary text-foreground rounded-[var(--control-radius)]"
                />
              </div>

              <div className="flex gap-2 justify-end pt-2">
                <Button variant="outline" onClick={() => setShowBulkModal(false)}>
                  Annuler
                </Button>
                <Button variant="primary" onClick={handleBulkGenerate} isLoading={bulkGenerateMutation.isPending}>
                  Générer les cartes
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Official ENCG Fès Recto / Verso PVC Print Grid (ISO CR80 86mm x 54mm) */}
      {printableCards.length > 0 && (
        <div className="print-cards-grid hidden print:grid print:grid-cols-2 print:gap-4 print:p-2">
          {printableCards.map((cardData) => {
            const qrToken = cardData.qr_token || `STUDENT-${cardData.student_id}-${cardData.student.cne}`;
            const verificationUrl = `${window.location.origin}/verify/${encodeURIComponent(qrToken)}`;
            const academicYear = cardData.academic_year || '2026-2027';
            const nameParts = (cardData.student.name || '').trim().split(/\s+/);
            const lastName = (nameParts[0] || '').toUpperCase();
            const firstName = nameParts.slice(1).join(' ').toUpperCase() || lastName;
            const directorLabel = directorStamp?.director_title || 'Le Directeur';
            const directorName = directorStamp?.director_name || 'Pr. EDDAKIR ABDELLATIF';

            return (
              <React.Fragment key={cardData.student_id}>
                {printMode === 'full' && (
                  <div
                    className="relative bg-white border border-slate-300 rounded-[8px] overflow-hidden flex flex-col justify-between font-sans mx-auto box-border text-[#0f213d]"
                    style={{ pageBreakInside: 'avoid', width: '86mm', height: '54mm' }}
                  >
                    <div className="px-2 pt-1.5 pb-1 border-b-2 border-[#0e6091] flex items-center justify-center bg-white">
                      <img src="/logo-encg.png" alt="USMBA ENCG Fès" className="h-6 w-auto object-contain" />
                    </div>
                    <div className="text-center text-[7px] font-extrabold text-[#133A72] tracking-wide py-0.5 bg-[#f4f7fb] border-b border-[#0e6091]/30">
                      CARTE D’ÉTUDIANT · بطاقة الطالب
                    </div>

                    <div className="px-2 py-1 flex items-center gap-2 flex-1 min-h-0">
                      <div className="flex flex-col items-center gap-1 shrink-0 bg-[#0e6091] p-1 rounded">
                        <div className="w-[14mm] h-[17mm] bg-white rounded-xs overflow-hidden flex items-center justify-center">
                          {cardData.photo_url ? (
                            <img src={cardData.photo_url} alt="Photo" className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-[10px] font-bold text-[#133A72]">{lastName.charAt(0)}</span>
                          )}
                        </div>
                        <div className="bg-white p-0.5 rounded-xs">
                          <QRCode value={verificationUrl} size={26} level="M" />
                        </div>
                      </div>

                      <div className="flex-1 min-w-0 flex flex-col justify-between h-full py-0.5">
                        <div className="space-y-0.5 text-[6.5px] leading-tight">
                          <div className="flex justify-between gap-1">
                            <span>
                              Nom : <strong>{lastName}</strong>
                            </span>
                            <span dir="rtl" className="text-[#133A72]">
                              النسب
                            </span>
                          </div>
                          <div className="flex justify-between gap-1">
                            <span>
                              Prénom : <strong>{firstName}</strong>
                            </span>
                            <span dir="rtl" className="text-[#133A72]">
                              الاسم
                            </span>
                          </div>
                          <div className="flex justify-between gap-1">
                            <span>
                              CNIE : <strong className="font-mono">{cardData.student.cin || '—'}</strong>
                            </span>
                            <span dir="rtl" className="text-[#133A72]">
                              ب.و.ت.إ
                            </span>
                          </div>
                          <div className="flex justify-between gap-1">
                            <span>
                              CNE : <strong className="font-mono">{cardData.student.cne}</strong>
                            </span>
                            <span dir="rtl" className="text-[#133A72]">
                              ر.و.ط
                            </span>
                          </div>
                        </div>

                        <div className="my-0.5 rounded-full border border-[#0e6091]/40 bg-[#f1f6fa] px-2 py-0.5 text-center text-[5.5px] font-bold text-[#0f213d]">
                          Première inscription à l’ENCG : {academicYear}
                        </div>

                        <div className="flex items-center justify-end gap-1.5">
                          {directorStamp?.stamp_url && (
                            <img src={directorStamp.stamp_url} alt="" className="h-6 w-6 object-contain opacity-85" />
                          )}
                          <div className="text-center leading-none">
                            <div className="text-[5px] italic text-[#133A72]">{directorLabel}</div>
                            {directorStamp?.signature_url && (
                              <img
                                src={directorStamp.signature_url}
                                alt=""
                                className="h-3.5 w-auto mx-auto object-contain"
                              />
                            )}
                            <div className="text-[5px] font-extrabold uppercase text-[#133A72]">{directorName}</div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                {/* VERSO — 7-Cell Academic Stamp Grid */}
                <div
                  className="relative bg-white border border-slate-300 rounded-[8px] overflow-hidden flex flex-col justify-between font-sans mx-auto box-border text-[#0f213d]"
                  style={{ pageBreakInside: 'avoid', width: '86mm', height: '54mm' }}
                >
                  <div className="pointer-events-none absolute inset-0 flex items-center justify-center opacity-[0.07] -rotate-12 text-[22px] font-black tracking-widest text-[#133A72]">
                    ENCG-Fès
                  </div>

                  <div className="relative z-10 p-2.5 flex-1 flex flex-col justify-center gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <span className="w-[16mm] text-[6px] font-bold text-[#0f213d] shrink-0">Filières AP :</span>
                      <div className="grid grid-cols-3 flex-1 border border-slate-800">
                        <div className="h-[13mm] border-r border-slate-800 flex flex-col items-center justify-center text-center text-[5.5px] font-bold leading-tight px-0.5">
                          <span>{academicYear}</span>
                          <span className="truncate max-w-full">{cardData.student.group || '1ère année'}</span>
                        </div>
                        <div className="h-[13mm] border-r border-slate-800" />
                        <div className="h-[13mm]" />
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <span className="w-[16mm] text-[6px] font-bold text-[#0f213d] shrink-0">Filières DENCG :</span>
                      <div className="grid grid-cols-4 flex-1 border border-slate-800">
                        <div className="h-[13mm] border-r border-slate-800 flex items-center justify-center text-center text-[5px] font-semibold px-0.5">
                          {cardData.student.filiere && !cardData.student.filiere.toLowerCase().includes('prépa')
                            ? academicYear
                            : ''}
                        </div>
                        <div className="h-[13mm] border-r border-slate-800" />
                        <div className="h-[13mm] border-r border-slate-800" />
                        <div className="h-[13mm]" />
                      </div>
                    </div>
                  </div>

                  <div className="relative z-10 px-2.5 pb-1 flex items-center justify-between text-[6px] font-bold text-[#0f213d]">
                    <span>VA : TAFEM / CNAEM</span>
                    <span className="font-mono text-[5.5px] text-slate-600">{cardData.student.cne}</span>
                  </div>

                  <div className="relative z-10 bg-[#0e6091] text-white py-1 text-center text-[6px] font-bold tracking-wide">
                    www.encg.usmba.ac.ma
                  </div>
                </div>
              </React.Fragment>
            );
          })}
        </div>
      )}
    </>
  );
}
