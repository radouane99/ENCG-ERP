import React, { useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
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
  Eye,
  Camera,
  RotateCw,
  FileDown,
  AlertTriangle,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import api from '@/shared/lib/api';
import { Button } from '@/shared/components/ui/Button';
import { toast } from 'sonner';
import CustomSelect from '@/shared/components/ui/CustomSelect';
import PhotoCropperModal from '@/shared/components/ui/PhotoCropperModal';
import { ZelligeCornerWatermark, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs';
import type { DirectorStampData } from '@features/admin/components/DirectorStampPanel';
import {
  OfficialEncgCardRecto,
  OfficialEncgCardVerso,
  type OfficialCardStudent,
} from '../components/OfficialEncgStudentCard';

interface StudentCardItem {
  id: number | null;
  student_id: number;
  card_number: string;
  qr_token: string | null;
  status: string;
  expires_at: string | null;
  academic_year: string | null;
  photo_url: string | null;
  photo_check?: {
    has_photo: boolean;
    is_conforme: boolean;
    status: 'conforme' | 'non_conforme' | 'missing';
    width: number | null;
    height: number | null;
    issues: string[];
  };
  print_status?: {
    is_printed: boolean;
    print_count: number;
    printed_at: string | null;
    last_mode: string | null;
  };
  student: OfficialCardStudent & { id: number };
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
  const [printFilter, setPrintFilter] = useState<'all' | 'unprinted' | 'printed'>('all');
  const [printMode, setPrintMode] = useState<'full' | 'verso_only'>('full');
  const [printLayout, setPrintLayout] = useState<'cr80_duplex' | 'a4_sheet'>('cr80_duplex');
  const [excludedCnesText, setExcludedCnesText] = useState('');

  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [selectedCards, setSelectedCards] = useState<StudentCardItem[]>([]);
  const [bulkExpiresAt, setBulkExpiresAt] = useState('');
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [previewCard, setPreviewCard] = useState<StudentCardItem | null>(null);
  const [previewFlipped, setPreviewFlipped] = useState(false);
  const [cropTarget, setCropTarget] = useState<{ studentId: number; name: string; file: File } | null>(null);
  const [singlePrintCards, setSinglePrintCards] = useState<StudentCardItem[] | null>(null);
  const [exportingPdf, setExportingPdf] = useState(false);

  const { data: directorStamp } = useQuery<DirectorStampData>({
    queryKey: ['admin-director-stamp'],
    queryFn: () =>
      api.get('/admin/director-stamp', { suppressToast: true } as any).then((res) => res.data.data),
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
    queryKey: ['admin-student-cards', search, status, filiereId, groupId, photoFilter, printFilter, page, perPage],
    queryFn: () => {
      const params: Record<string, any> = { page, per_page: perPage };
      if (search) params.search = search;
      if (status !== 'all') params.status = status;
      if (filiereId !== 'all') params.filiere_id = filiereId;
      if (groupId !== 'all') params.group_id = groupId;
      if (photoFilter !== 'all') params.photo_filter = photoFilter;
      if (printFilter !== 'all') params.print_filter = printFilter;
      return api.get('/student-cards', { params }).then((res) => res.data);
    },
  });

  const rawCardsData: StudentCardItem[] = useMemo(
    () => (cardResponse?.data || []) as StudentCardItem[],
    [cardResponse?.data]
  );

  const serverStats = cardResponse?.stats || {
    total_students: cardResponse?.meta?.total || 0,
    active_count: rawCardsData.filter((c) => c.status === 'active').length,
    not_generated_count: rawCardsData.filter((c) => c.status === 'not_generated').length,
    without_photo_count: rawCardsData.filter((c) => !c.photo_url).length,
  };

  const cardsData: StudentCardItem[] = useMemo(() => {
    return rawCardsData.filter((c) => {
      const cneUpper = String(c.student?.cne || '').trim().toUpperCase();
      return !cneUpper || !excludedCneSet.has(cneUpper);
    });
  }, [rawCardsData, excludedCneSet]);

  const meta = cardResponse?.meta || { total: 0, current_page: 1, last_page: 1 };

  const printableCards = useMemo(() => {
    return selectedCards.filter((c) => {
      const cneUpper = String(c.student?.cne || '').trim().toUpperCase();
      return !cneUpper || !excludedCneSet.has(cneUpper);
    });
  }, [selectedCards, excludedCneSet]);

  const activePrintQueue = singlePrintCards ?? printableCards;
  const featuredCard = previewCard || printableCards[0] || cardsData[0] || null;

  // Pre-Print Quality Control Gate for selected batch
  const batchQc = useMemo(() => {
    const missingPhoto = printableCards.filter((c) => !(c.photo_check?.has_photo ?? Boolean(c.photo_url)));
    const nonConformePhoto = printableCards.filter((c) => c.photo_check?.status === 'non_conforme');
    const alreadyPrinted = printableCards.filter((c) => Boolean(c.print_status?.is_printed));
    const missingArabic = printableCards.filter(
      (c) => !c.student.first_name_ar?.trim() || !c.student.last_name_ar?.trim()
    );
    const missingCin = printableCards.filter(
      (c) => !c.student.cin || c.student.cin === 'N/A' || c.student.cin === '—'
    );
    return {
      missingPhoto,
      nonConformePhoto,
      alreadyPrinted,
      missingArabic,
      missingCin,
      isClean:
        missingPhoto.length === 0 &&
        nonConformePhoto.length === 0 &&
        alreadyPrinted.length === 0 &&
        missingArabic.length === 0 &&
        missingCin.length === 0,
    };
  }, [printableCards]);

  const handleExportCalibratedPdf = async (cards: StudentCardItem[]) => {
    if (cards.length === 0) {
      toast.error('Sélectionnez au moins une carte à exporter en PDF.');
      return;
    }
    setExportingPdf(true);
    try {
      const res = await api.post(
        '/student-cards/export-pdf',
        {
          student_ids: cards.map((c) => c.student_id),
          print_mode: printMode,
          layout: printLayout,
        },
        { responseType: 'blob' }
      );
      const url = URL.createObjectURL(res.data);
      const link = document.createElement('a');
      link.href = url;
      link.download =
        printLayout === 'cr80_duplex'
          ? `cartes-pvc-cr80-paysage-${printMode}.pdf`
          : `planche-a4-paysage-cartes-${printMode}.pdf`;
      link.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 30000);
      toast.success(
        printLayout === 'cr80_duplex'
          ? `PDF Imprimante PVC généré (${cards.length} carte(s) · marquées comme imprimées).`
          : `Planche PDF A4 Paysage générée (${cards.length} carte(s) · marquées comme imprimées).`
      );
      void refetch();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erreur lors de la génération de la planche PDF.');
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExcludeMissingPhotos = () => {
    const cnesToExclude = batchQc.missingPhoto
      .map((c) => c.student.cne)
      .filter((cne) => cne && cne !== 'N/A');
    if (cnesToExclude.length === 0) return;
    setExcludedCnesText((prev) => [prev.trim(), ...cnesToExclude].filter(Boolean).join('\n'));
    toast.info(`${cnesToExclude.length} dossier(s) sans photo exclu(s) du lot d’impression.`);
  };

  const handleExcludeAlreadyPrinted = () => {
    const cnesToExclude = batchQc.alreadyPrinted
      .map((c) => c.student.cne)
      .filter((cne) => cne && cne !== 'N/A');
    if (cnesToExclude.length === 0) return;
    setExcludedCnesText((prev) => [prev.trim(), ...cnesToExclude].filter(Boolean).join('\n'));
    toast.info(`${cnesToExclude.length} carte(s) déjà imprimée(s) exclue(s) du lot.`);
  };

  const handleTogglePrinted = async (item: StudentCardItem) => {
    const nextPrinted = !item.print_status?.is_printed;
    try {
      await api.post('/student-cards/mark-printed', {
        student_ids: [item.student_id],
        printed: nextPrinted,
        mode: printMode,
      });
      toast.success(nextPrinted ? 'Carte marquée comme imprimée.' : 'Statut d’impression remis à « Non imprimée ».');
      void refetch();
    } catch {
      toast.error('Impossible de mettre à jour le statut d’impression.');
    }
  };

  const uploadPhotoMutation = useMutation({
    mutationFn: async ({ studentId, file }: { studentId: number; file: File }) => {
      const fd = new FormData();
      fd.append('photo', file);
      const res = await api.post(`/student-cards/${studentId}/photo`, fd, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return res.data;
    },
    onSuccess: (res, vars) => {
      toast.success(res.message || 'Photo 35×45 mm enregistrée.');
      queryClient.invalidateQueries({ queryKey: ['admin-student-cards'] });
      if (previewCard && previewCard.student_id === vars.studentId && res.data?.photo_url) {
        setPreviewCard((prev) => (prev ? { ...prev, photo_url: res.data.photo_url } : null));
      }
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Impossible d’enregistrer la photo.');
    },
  });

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
    mutationFn: ({ cardId, newStatus }: { cardId: number; newStatus: string }) =>
      api.patch(`/student-cards/${cardId}/status`, { status: newStatus }),
    onSuccess: () => {
      toast.success('Statut de la carte mis à jour.');
      queryClient.invalidateQueries({ queryKey: ['admin-student-cards'] });
    },
    onError: (err: any) => {
      toast.error(err.response?.data?.message || 'Erreur lors de la mise à jour.');
    },
  });

  const bulkGenerateMutation = useMutation({
    mutationFn: (payload: { student_ids: number[]; expires_at?: string }) =>
      api.post('/student-cards/bulk', payload),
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

  const triggerPrint = (cards: StudentCardItem[]) => {
    if (cards.length === 0) {
      toast.error('Veuillez sélectionner au moins un étudiant (non exclu) à imprimer.');
      return;
    }
    void api
      .post(
        '/student-cards/mark-printed',
        { student_ids: cards.map((c) => c.student_id), printed: true, mode: printMode },
        { suppressToast: true } as any
      )
      .then(() => void refetch())
      .catch(() => {});
    setSinglePrintCards(cards);
    // Wait for portal render + any image load/error fallback before opening print dialog
    window.setTimeout(() => {
      const deck = document.querySelector('.print-cards-deck');
      const imgs = deck ? Array.from(deck.querySelectorAll('img')) : [];
      const waitImg = (img: HTMLImageElement) =>
        img.complete
          ? Promise.resolve()
          : new Promise<void>((resolve) => {
              const done = () => resolve();
              img.addEventListener('load', done, { once: true });
              img.addEventListener('error', done, { once: true });
              window.setTimeout(done, 800);
            });
      Promise.all(imgs.map(waitImg)).then(() => {
        window.requestAnimationFrame(() => {
          window.setTimeout(() => {
            window.print();
            setSinglePrintCards(null);
          }, 80);
        });
      });
    }, 120);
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
      active: { label: 'Active', classes: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/25' },
      suspended: { label: 'Suspendue', classes: 'bg-amber-500/10 text-amber-700 dark:text-amber-400 border border-amber-500/25' },
      lost: { label: 'Perdue', classes: 'bg-rose-500/10 text-rose-700 dark:text-rose-400 border border-rose-500/25' },
      stolen: { label: 'Volée', classes: 'bg-red-500/10 text-red-700 dark:text-red-400 border border-red-500/25' },
      revoked: { label: 'Révoquée', classes: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/25' },
      expired: { label: 'Expirée', classes: 'bg-slate-500/10 text-slate-600 dark:text-slate-400 border border-slate-500/25' },
      not_generated: { label: 'Non Générée', classes: 'bg-muted text-muted-foreground border border-border' },
    };
    const config = configs[item.status] || configs.not_generated;
    return (
      <span className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold border ${config.classes}`}>
        {config.label}
      </span>
    );
  };

  const buildCardProps = (cardData: StudentCardItem) => {
    const cardNumber =
      cardData.card_number && cardData.card_number !== 'Non générée'
        ? cardData.card_number
        : `ENCG-2026-${String(cardData.student_id).padStart(5, '0')}`;
    const qrToken = cardData.qr_token || `STUDENT-${cardData.student_id}-${cardData.student.cne}`;
    return {
      cardNumber,
      qrUrl: `${window.location.origin}/verify/${encodeURIComponent(qrToken)}`,
      academicYear: cardData.academic_year || '2026-2027',
      photoUrl: cardData.photo_url,
      status: cardData.status,
      expiresAt: cardData.expires_at,
      student: cardData.student,
      directorStamp,
    };
  };

  return (
    <>
      <style>{`
        @media print {
          ${
            printLayout === 'cr80_duplex'
              ? `@page { size: 85.6mm 54mm; margin: 0 !important; }`
              : `@page { size: A4 landscape; margin: 10mm !important; }`
          }
          html, body {
            margin: 0 !important;
            padding: 0 !important;
            width: auto !important;
            height: auto !important;
            overflow: visible !important;
            background: #ffffff !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          #root {
            display: none !important;
          }
          .print-cards-deck, .print-cards-deck * {
            visibility: visible !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .print-cards-deck {
            position: static !important;
            background: #ffffff !important;
            ${
              printLayout === 'cr80_duplex'
                ? `
                  width: 85.6mm !important;
                  display: block !important;
                  margin: 0 !important;
                  padding: 0 !important;
                `
                : `
                  width: 100% !important;
                  display: grid !important;
                  grid-template-columns: repeat(2, 85.6mm) !important;
                  gap: 8mm !important;
                  justify-content: center !important;
                  align-content: start !important;
                `
            }
          }
          .pvc-print-face {
            width: 85.6mm !important;
            height: 54mm !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow: hidden !important;
            break-inside: avoid !important;
            page-break-inside: avoid !important;
            ${
              printLayout === 'cr80_duplex'
                ? `
                  break-after: page !important;
                  page-break-after: always !important;
                `
                : `
                  border: 0.25mm dashed #94A3B8 !important;
                `
            }
          }
          .pvc-print-face:last-child {
            break-after: auto !important;
            page-break-after: auto !important;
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
                  <ShieldAlert className="w-3.5 h-3.5" /> Studio Cartes PVC · Zellige Fassi &amp; ISO CR80
                </div>
                <h1 className="text-white erp-page-title">Gestion &amp; Studio des Cartes Étudiants</h1>
                <p className="text-blue-100/85 text-xs sm:text-sm max-w-2xl font-medium mt-1">
                  Aperçu haute définition Recto/Verso avec filigrane Zellige, recadrage photo 35×45 mm intégré, cachet du Directeur et impression par lot (1re inscription ou réinscription).
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2.5 flex-wrap shrink-0">
              <Link
                to="/admin/staff-cards"
                className="flex items-center gap-2 px-4 py-2.5 bg-[#006233]/85 hover:bg-[#006233] text-white rounded-xl font-semibold border border-emerald-400/30 transition-colors text-xs"
              >
                <IdCard className="w-4 h-4 text-[#DFA642]" /> Cartes Pro (Personnel)
              </Link>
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

        {/* 5 Global KPI Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <div className="bg-card border border-border p-4 rounded-xl flex items-center gap-4">
            <div className="w-10 h-10 bg-primary/10 rounded-lg flex items-center justify-center">
              <IdCard className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-semibold">Étudiants Inscrits</p>
              <p className="text-xl font-bold tabular-nums">{serverStats.total_students}</p>
            </div>
          </div>

          <div className="bg-card border border-border p-4 rounded-xl flex items-center gap-4">
            <div className="w-10 h-10 bg-emerald-500/10 rounded-lg flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-emerald-600" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-semibold">Sélectionnées (Lot)</p>
              <p className="text-xl font-bold tabular-nums">{printableCards.length}</p>
            </div>
          </div>

          <div className="bg-card border border-border p-4 rounded-xl flex items-center gap-4">
            <div className="w-10 h-10 bg-[#2A7B76]/12 rounded-lg flex items-center justify-center">
              <Check className="w-5 h-5 text-[#2A7B76]" />
            </div>
            <div>
              <p className="text-xs text-muted-foreground font-semibold">Cartes Actives</p>
              <p className="text-xl font-bold tabular-nums">{serverStats.active_count}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              setPhotoFilter((prev) => (prev === 'without_photo' ? 'all' : 'without_photo'));
              setPage(1);
            }}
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
              <p className="text-xl font-bold tabular-nums">{serverStats.without_photo_count}</p>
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

        {/* Live Studio Preview Strip (Recto + Verso Zellige Specimen) */}
        {featuredCard && (
          <section className="rounded-2xl border border-border bg-card overflow-hidden">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-muted/30 px-5 py-3.5">
              <div>
                <h2 className="text-sm font-bold text-foreground">
                  Aperçu Studio en direct — {featuredCard.student.name} ({featuredCard.student.cne})
                </h2>
                <p className="text-xs text-muted-foreground">
                  Modèle officiel PVC ENCG Fès (86 × 54 mm) avec frise Zellige Fassi, filigrane de sécurité 12 branches et cachet du Directeur.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={exportingPdf}
                  onClick={() => handleExportCalibratedPdf([featuredCard])}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#133A72] hover:bg-[#0B1F3F] px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-60"
                >
                  {exportingPdf ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin text-[#DFA642]" />
                  ) : (
                    <FileDown className="h-3.5 w-3.5 text-[#DFA642]" />
                  )}
                  <span>Télécharger PDF Paysage (P1 Recto · P2 Verso)</span>
                </button>
                <button
                  type="button"
                  onClick={() => triggerPrint([featuredCard])}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-card hover:bg-muted px-3.5 py-2 text-xs font-semibold text-foreground transition-colors cursor-pointer"
                >
                  <Printer className="h-3.5 w-3.5 text-[#133A72]" />
                  <span>Imprimer direct</span>
                </button>
              </div>
            </div>
            <div className="p-5 sm:p-6 bg-slate-100/85 dark:bg-[#081222]/85 grid grid-cols-1 lg:grid-cols-2 gap-6 place-items-center">
              <div className="w-full max-w-[468px] space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-1">
                  <span>Recto · Face Identité &amp; QR</span>
                  <span className="text-[#2A7B76]">
                    {printMode === 'full' ? 'Inclus dans l’impression' : 'Masqué (mode réinscription)'}
                  </span>
                </div>
                <div className={printMode === 'verso_only' ? 'opacity-45 grayscale transition-opacity' : ''}>
                  <OfficialEncgCardRecto {...buildCardProps(featuredCard)} size="display" />
                </div>
              </div>

              <div className="w-full max-w-[468px] space-y-2">
                <div className="flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted-foreground px-1">
                  <span>Verso · 7 Cases AP &amp; DENCG</span>
                  <span className="text-[#133A72] dark:text-[#DFA642]">Toujours imprimé</span>
                </div>
                <OfficialEncgCardVerso {...buildCardProps(featuredCard)} size="display" />
              </div>
            </div>
          </section>
        )}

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
              <span className="text-xs font-bold uppercase tracking-wider text-muted-foreground me-1">
                Format PDF / Impression :
              </span>
              <button
                type="button"
                onClick={() => setPrintLayout('cr80_duplex')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  printLayout === 'cr80_duplex'
                    ? 'bg-[#0B1F3F] text-[#F4D37E] border-[#0B1F3F]'
                    : 'bg-muted/40 text-foreground border-border hover:bg-muted'
                }`}
              >
                Imprimante PVC Paysage (P1 Recto · P2 Verso)
              </button>
              <button
                type="button"
                onClick={() => setPrintLayout('a4_sheet')}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-colors cursor-pointer ${
                  printLayout === 'a4_sheet'
                    ? 'bg-[#133A72] text-white border-[#133A72]'
                    : 'bg-muted/40 text-foreground border-border hover:bg-muted'
                }`}
              >
                Planche A4 Paysage
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filtre photo"
                value={photoFilter}
                onChange={(e) => {
                  setPhotoFilter(e.target.value as 'all' | 'with_photo' | 'without_photo');
                  setPage(1);
                }}
                className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold"
              >
                <option value="all">Toutes les photos</option>
                <option value="with_photo">Avec photo uniquement</option>
                <option value="without_photo">Sans photo uniquement</option>
              </select>
              <select
                aria-label="Filtre impression"
                value={printFilter}
                onChange={(e) => {
                  setPrintFilter(e.target.value as 'all' | 'unprinted' | 'printed');
                  setPage(1);
                }}
                className="rounded-lg border border-border bg-background px-3 py-1.5 text-xs font-semibold"
              >
                <option value="all">Toutes les impressions</option>
                <option value="unprinted">Non imprimées uniquement</option>
                <option value="printed">Déjà imprimées</option>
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

        {/* Floating Bulk Actions Bar + Pre-Print Quality Control Gate */}
        {printableCards.length > 0 && (
          <div className="bg-primary/5 border border-primary/20 p-4 rounded-xl space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <span className="inline-flex px-2 py-0.5 rounded bg-primary text-primary-foreground text-xs font-bold font-mono">
                  {printableCards.length}
                </span>
                <span className="text-sm font-semibold text-foreground">
                  carte(s) prête(s) ({printMode === 'full' ? 'Recto + Verso' : 'Case verso uniquement'})
                </span>
              </div>

              <div className="flex flex-wrap gap-2">
                <Button
                  variant="outline"
                  onClick={() => setShowBulkModal(true)}
                  className="flex items-center gap-2 border-primary/30 text-primary hover:bg-primary/10"
                >
                  <Check className="w-4 h-4" /> Générer/Activer
                </Button>
                <button
                  type="button"
                  disabled={exportingPdf}
                  onClick={() => handleExportCalibratedPdf(printableCards)}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#133A72] hover:bg-[#0B1F3F] px-3.5 py-2 text-xs font-semibold text-white transition-colors cursor-pointer disabled:opacity-60"
                >
                  {exportingPdf ? (
                    <Loader2 className="w-4 h-4 animate-spin" />
                  ) : (
                    <FileDown className="w-4 h-4 text-[#DFA642]" />
                  )}
                  <span>
                    {printLayout === 'cr80_duplex'
                      ? 'Exporter PDF PVC Paysage (P1 Recto · P2 Verso)'
                      : 'Exporter Planche PDF A4 Paysage'}
                  </span>
                </button>
                <Button
                  variant="outline"
                  onClick={() => triggerPrint(printableCards)}
                  className="flex items-center gap-2 bg-card hover:bg-muted"
                >
                  <Printer className="w-4 h-4" /> Imprimer ({printableCards.length})
                </Button>
              </div>
            </div>

            {/* Pre-Print Quality Control Gate */}
            <div
              className={`rounded-lg border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs ${
                batchQc.isClean
                  ? 'border-emerald-300 bg-emerald-50/70 text-emerald-800 dark:border-emerald-800 dark:bg-emerald-950/35 dark:text-emerald-300'
                  : 'border-amber-300 bg-amber-50/80 text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/35 dark:text-amber-200'
              }`}
            >
              <div className="flex flex-wrap items-center gap-2">
                {batchQc.isClean ? (
                  <>
                    <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span className="font-semibold">
                      Contrôle Qualité Pré-Impression : Lot 100 % conforme (photos, noms FR/AR et CNIE complets).
                    </span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0" />
                    <span className="font-semibold">Contrôle Qualité Pré-Impression :</span>
                    {batchQc.missingPhoto.length > 0 && (
                      <span className="rounded bg-[#A31F24]/12 px-2 py-0.5 font-semibold text-[#A31F24] dark:text-red-300">
                        {batchQc.missingPhoto.length} sans photo
                      </span>
                    )}
                    {batchQc.nonConformePhoto.length > 0 && (
                      <span className="rounded bg-amber-500/20 px-2 py-0.5 font-semibold text-amber-900 dark:text-amber-200">
                        {batchQc.nonConformePhoto.length} photo(s) non conforme(s)
                      </span>
                    )}
                    {batchQc.alreadyPrinted.length > 0 && (
                      <span className="rounded bg-blue-500/15 px-2 py-0.5 font-semibold text-[#133A72] dark:text-blue-300">
                        {batchQc.alreadyPrinted.length} déjà imprimée(s)
                      </span>
                    )}
                    {batchQc.missingArabic.length > 0 && (
                      <span className="rounded bg-amber-500/15 px-2 py-0.5 font-semibold">
                        {batchQc.missingArabic.length} nom(s) arabe(s) manquant(s)
                      </span>
                    )}
                    {batchQc.missingCin.length > 0 && (
                      <span className="rounded bg-amber-500/15 px-2 py-0.5 font-semibold">
                        {batchQc.missingCin.length} CNIE manquante(s)
                      </span>
                    )}
                  </>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                {batchQc.missingPhoto.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExcludeMissingPhotos}
                    className="rounded-md border border-amber-500/40 bg-card px-2.5 py-1 text-[11px] font-bold text-foreground hover:bg-muted transition-colors cursor-pointer"
                  >
                    Exclure les {batchQc.missingPhoto.length} sans photo
                  </button>
                )}
                {batchQc.alreadyPrinted.length > 0 && (
                  <button
                    type="button"
                    onClick={handleExcludeAlreadyPrinted}
                    className="rounded-md border border-blue-500/40 bg-card px-2.5 py-1 text-[11px] font-bold text-[#133A72] dark:text-blue-300 hover:bg-muted transition-colors cursor-pointer"
                  >
                    Exclure les {batchQc.alreadyPrinted.length} déjà imprimée(s)
                  </button>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Main Table */}
        <div className="bg-card border border-border rounded-2xl shadow-sm overflow-hidden">
          {isLoading ? (
            <div className="py-20 text-center text-muted-foreground flex flex-col items-center justify-center">
              <div className="w-8 h-8 border-4 border-primary/30 border-t-primary rounded-full animate-spin mb-3" />
              <span>Chargement des cartes étudiants…</span>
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
                    <th className="px-5 py-4 w-10">
                      <input
                        type="checkbox"
                        checked={cardsData.length > 0 && selectedIds.length === cardsData.length}
                        onChange={handleSelectAll}
                        className="rounded border-border text-primary focus:ring-primary w-4 h-4"
                      />
                    </th>
                    <th className="px-5 py-4">Étudiant</th>
                    <th className="px-5 py-4">Filière / Groupe</th>
                    <th className="px-5 py-4">Photo &amp; Conformité</th>
                    <th className="px-5 py-4">Impression</th>
                    <th className="px-5 py-4">Statut</th>
                    <th className="px-5 py-4 text-right">Studio &amp; Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {cardsData.map((item) => (
                    <tr key={item.student_id} className="hover:bg-muted/20 transition-colors">
                      <td className="px-5 py-3.5">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(item.student_id)}
                          onChange={() => handleSelectRow(item)}
                          className="rounded border-border text-primary focus:ring-primary w-4 h-4"
                        />
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-11 rounded-md bg-primary/10 border border-border flex items-center justify-center shrink-0 overflow-hidden font-bold text-primary">
                            {item.photo_url ? (
                              <img src={item.photo_url} alt="Photo" className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-xs">{item.student.name.charAt(0)}</span>
                            )}
                          </div>
                          <div>
                            <p className="font-bold text-foreground leading-tight">{item.student.name}</p>
                            <p className="text-xs text-muted-foreground mt-0.5 font-mono">
                              {item.student.cne} {!item.photo_url && '· Sans photo'}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-foreground text-xs">{item.student.filiere}</p>
                        <p className="text-[11px] text-muted-foreground mt-0.5">
                          {item.student.group} {item.student.sub_group ? `· ${item.student.sub_group}` : ''}
                        </p>
                      </td>
                      <td className="px-5 py-3.5">
                        {item.photo_check?.status === 'conforme' ? (
                          <div className="space-y-0.5">
                            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                              <Check className="w-3 h-3" /> Conforme PVC
                            </span>
                            {item.photo_check.width && item.photo_check.height && (
                              <div className="text-[10px] font-mono text-muted-foreground">
                                {item.photo_check.width}×{item.photo_check.height} px
                              </div>
                            )}
                          </div>
                        ) : item.photo_check?.status === 'non_conforme' ? (
                          <div className="space-y-0.5" title={item.photo_check.issues.join(' · ')}>
                            <span className="inline-flex items-center gap-1 rounded-full bg-amber-500/15 border border-amber-500/35 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:text-amber-300">
                              <AlertTriangle className="w-3 h-3" /> Non conforme
                            </span>
                            <div className="text-[10px] text-amber-700 dark:text-amber-300 max-w-[170px] truncate">
                              {item.photo_check.issues[0]}
                            </div>
                          </div>
                        ) : (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/10 border border-rose-500/25 px-2 py-0.5 text-[11px] font-bold text-rose-700 dark:text-rose-300">
                            Sans photo
                          </span>
                        )}
                      </td>
                      <td className="px-5 py-3.5">
                        <button
                          type="button"
                          onClick={() => void handleTogglePrinted(item)}
                          title={
                            item.print_status?.is_printed
                              ? 'Cliquer pour remettre à Non imprimée'
                              : 'Cliquer pour marquer comme déjà imprimée'
                          }
                          className="text-left cursor-pointer group"
                        >
                          {item.print_status?.is_printed ? (
                            <div className="space-y-0.5">
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#133A72]/12 border border-[#133A72]/30 px-2 py-0.5 text-[11px] font-bold text-[#133A72] dark:text-blue-300 group-hover:opacity-80">
                                <Printer className="w-3 h-3" /> Imprimée ({item.print_status.print_count}×)
                              </span>
                              {item.print_status.printed_at && (
                                <div className="text-[10px] font-mono text-muted-foreground">
                                  {new Date(item.print_status.printed_at).toLocaleDateString('fr-FR')}
                                </div>
                              )}
                            </div>
                          ) : (
                            <span className="inline-flex items-center gap-1 rounded-full bg-muted border border-border px-2 py-0.5 text-[11px] font-semibold text-muted-foreground group-hover:border-primary/40">
                              Non imprimée
                            </span>
                          )}
                        </button>
                        <div className="font-mono text-[10px] text-muted-foreground mt-0.5">{item.card_number}</div>
                      </td>
                      <td className="px-5 py-3.5">{renderStatus(item)}</td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => {
                              setPreviewCard(item);
                              setPreviewFlipped(false);
                            }}
                            title="Aperçu carte Zellige Recto/Verso"
                            className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/50 hover:bg-muted px-2.5 py-1.5 text-xs font-semibold text-foreground cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5 text-primary" />
                            <span className="hidden sm:inline">Aperçu</span>
                          </button>

                          <label
                            title="Importer et recadrer une photo 35×45 mm"
                            className="inline-flex items-center gap-1 rounded-lg border border-border bg-muted/50 hover:bg-muted px-2.5 py-1.5 text-xs font-semibold text-foreground cursor-pointer"
                          >
                            <Camera className="w-3.5 h-3.5 text-[#2A7B76]" />
                            <span className="hidden sm:inline">Photo</span>
                            <input
                              type="file"
                              accept="image/jpeg,image/png,image/webp"
                              className="sr-only"
                              onChange={(e) => {
                                const file = e.target.files?.[0];
                                if (file) {
                                  setCropTarget({
                                    studentId: item.student_id,
                                    name: item.student.name,
                                    file,
                                  });
                                }
                                e.target.value = '';
                              }}
                            />
                          </label>

                          {item.status !== 'not_generated' ? (
                            <select
                              aria-label={`Statut carte ${item.student.name}`}
                              value={item.status}
                              onChange={(e) =>
                                updateStatusMutation.mutate({ cardId: item.id!, newStatus: e.target.value })
                              }
                              className="px-2 py-1.5 text-xs bg-muted border border-border focus:outline-none focus:ring-2 focus:ring-primary text-foreground rounded-lg"
                            >
                              <option value="active">Active</option>
                              <option value="suspended">Suspendue</option>
                              <option value="lost">Perdue</option>
                              <option value="stolen">Volée</option>
                              <option value="revoked">Révoquée</option>
                              <option value="expired">Expirée</option>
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
                        </div>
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

        {/* Interactive 3D Recto / Verso Card Preview Modal */}
        {previewCard && (
          <div className="fixed inset-0 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4 z-50">
            <div className="bg-card border border-border w-full max-w-2xl rounded-2xl overflow-hidden shadow-xl">
              <ZelligeFrieze height={5} />
              <div className="p-5 sm:p-6 space-y-5">
                <div className="flex items-start justify-between gap-3 border-b border-border pb-3">
                  <div>
                    <h3 className="text-base font-bold text-foreground">
                      Carte Officielle ENCG Fès — {previewCard.student.name}
                    </h3>
                    <p className="text-xs text-muted-foreground font-mono mt-0.5">
                      CNE {previewCard.student.cne} · {previewCard.student.filiere}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPreviewCard(null)}
                    className="p-1.5 rounded-lg hover:bg-muted cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                <div className="flex flex-col items-center gap-4 py-2">
                  <div className="w-full max-w-[468px]" style={{ perspective: '1200px' }}>
                    <div
                      className="relative w-full aspect-[86/54] transition-transform duration-700"
                      style={{
                        transformStyle: 'preserve-3d',
                        transform: previewFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                      }}
                    >
                      <div className="absolute inset-0" style={{ backfaceVisibility: 'hidden' }}>
                        <OfficialEncgCardRecto {...buildCardProps(previewCard)} size="display" />
                      </div>
                      <div
                        className="absolute inset-0"
                        style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
                      >
                        <OfficialEncgCardVerso {...buildCardProps(previewCard)} size="display" />
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setPreviewFlipped((v) => !v)}
                      className="inline-flex items-center gap-2 rounded-lg border border-border bg-muted/50 hover:bg-muted px-4 py-2 text-xs font-semibold text-foreground cursor-pointer"
                    >
                      <RotateCw className="h-3.5 w-3.5 text-primary" />
                      <span>{previewFlipped ? 'Voir le Recto (Identité)' : 'Retourner au Verso (7 cases)'}</span>
                    </button>

                    <label className="inline-flex items-center gap-2 rounded-lg border border-border bg-card hover:bg-muted px-4 py-2 text-xs font-semibold text-foreground cursor-pointer">
                      <Camera className="h-3.5 w-3.5 text-[#2A7B76]" />
                      <span>Changer la photo (35×45)</span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            setCropTarget({
                              studentId: previewCard.student_id,
                              name: previewCard.student.name,
                              file,
                            });
                          }
                          e.target.value = '';
                        }}
                      />
                    </label>

                    <button
                      type="button"
                      onClick={() => triggerPrint([previewCard])}
                      className="inline-flex items-center gap-2 rounded-lg bg-[#133A72] hover:bg-[#0B1F3F] px-4 py-2 text-xs font-semibold text-white cursor-pointer"
                    >
                      <Printer className="h-3.5 w-3.5 text-[#DFA642]" />
                      <span>Imprimer cette carte</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* 35 x 45 mm Photo Cropper Modal */}
        {cropTarget && (
          <PhotoCropperModal
            file={cropTarget.file}
            onCancel={() => setCropTarget(null)}
            onApply={(croppedFile) => {
              const targetId = cropTarget.studentId;
              setCropTarget(null);
              uploadPhotoMutation.mutate({ studentId: targetId, file: croppedFile });
            }}
          />
        )}

        {/* Bulk Generation Modal */}
        {showBulkModal && (
          <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50">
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

      {/* Direct ISO CR80 (85.6mm x 54mm) Landscape Duplex Print Deck via body portal (fixes Chrome multi-page pagination!) */}
      {activePrintQueue.length > 0 &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="print-cards-deck hidden print:block">
            {activePrintQueue.map((cardData) => {
              const props = buildCardProps(cardData);
              return (
                <React.Fragment key={cardData.student_id}>
                  {printMode === 'full' && (
                    <div className="pvc-print-face">
                      <OfficialEncgCardRecto {...props} size="print" />
                    </div>
                  )}
                  <div className="pvc-print-face">
                    <OfficialEncgCardVerso {...props} size="print" />
                  </div>
                </React.Fragment>
              );
            })}
          </div>,
          document.body
        )}
    </>
  );
}
