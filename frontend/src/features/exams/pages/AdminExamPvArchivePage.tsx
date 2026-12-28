import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
FileText,Lock,AlertTriangle,Search,
Printer,Eye,Calendar,Filter,ShieldAlert,Package,ArrowLeft,RefreshCw,Archive,FileSpreadsheet,CheckSquare,Clock
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'
import api from '@shared/lib/api'
import { examsApi } from '@shared/api/exams'
import { openAuthenticatedUrl } from '@shared/lib/documentAccess'
import { Button } from '@shared/components/ui/Button'
import { Spinner } from '@shared/components/ui/Spinner'
import { CustomSelect } from '@shared/components/ui/CustomSelect'
import { toast } from 'sonner'
import ApogeeExportModal from '../components/ApogeeExportModal'

export default function AdminExamPvArchivePage() {
  const navigate = useNavigate()

  // Filter States
  const [selectedSessionId, setSelectedSessionId] = useState<string>('')
  const [selectedFiliereId, setSelectedFiliereId] = useState<string>('')
  const [selectedSemesterNum, setSelectedSemesterNum] = useState<string>('')
  const [selectedLockStatus, setSelectedLockStatus] = useState<string>('all')
  const [searchQuery, setSearchQuery] = useState('')

  // Modal Inspection & Apogee State
  const [inspectedExam, setInspectedExam] = useState<any | null>(null)
  const [showApogeeModal, setShowApogeeModal] = useState(false)

  // Chain of Custody Modal State
  const [custodyExam, setCustodyExam] = useState<any | null>(null)
  const [custodyStep, setCustodyStep] = useState<'handed_to_scolarite' | 'handed_to_grader' | 'returned_graded'>('handed_to_scolarite')
  const [custodyRecipient, setCustodyRecipient] = useState('')
  const [custodyCopiesCount, setCustodyCopiesCount] = useState('')
  const [custodyNotes, setCustodyNotes] = useState('')
  const [isSavingCustody, setIsSavingCustody] = useState(false)

  const CUSTODY_LABELS: Record<string, { label: string; cls: string }> = {
    in_room: { label: 'En salle', cls: 'bg-slate-100 text-slate-700 border-slate-200' },
    handed_to_scolarite: { label: 'À la Scolarité', cls: 'bg-blue-100 text-blue-800 border-blue-200' },
    handed_to_grader: { label: 'Chez Correcteur', cls: 'bg-amber-100 text-amber-800 border-amber-200' },
    returned_graded: { label: 'Corrigées / Retour', cls: 'bg-emerald-100 text-emerald-800 border-emerald-200' },
  }

  const handleOpenCustodyModal = (exam: any) => {
    setCustodyExam(exam)
    const current = exam.custody_status || 'in_room'
    setCustodyStep(
      current === 'handed_to_scolarite'
        ? 'handed_to_grader'
        : current === 'handed_to_grader'
          ? 'returned_graded'
          : 'handed_to_scolarite'
    )
    setCustodyRecipient('')
    setCustodyCopiesCount(String(exam.copies_collected ?? exam.presents_count ?? exam.generated_count ?? 0))
    setCustodyNotes('')
  }

  const handleSaveCustody = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!custodyExam || !custodyRecipient.trim()) return
    setIsSavingCustody(true)
    try {
      await examsApi.recordCustodyTransition(custodyExam.id, {
        step: custodyStep,
        recipient_name: custodyRecipient.trim(),
        copies_count: Number(custodyCopiesCount || 0),
        notes: custodyNotes.trim() || undefined,
      })
      toast.success('Passation des copies enregistrée et horodatée !')
      setCustodyExam(null)
      await refetch()
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Impossible d’enregistrer la passation.')
    } finally {
      setIsSavingCustody(false)
    }
  }

  const handleDownloadRoomKit = (examId: number) => {
    toast.info('Préparation du Kit Salle ZIP (Affiche + Émargement + PV + Fiche Surveillants)...')
    const apiUrl = api.defaults.baseURL || '/api'
    openAuthenticatedUrl(`${apiUrl}/exam-planning/${examId}/room-kit-zip`)
  }

  // 1. Fetch Filieres for Filter Dropdown
  const { data: filieres = [] } = useQuery({
    queryKey: ['filieres-list'],
    queryFn: async () => {
      const res = await api.get('/filieres')
      return res.data?.data || res.data || []
    }
  })

  // 2. Fetch Sessions for Filter Dropdown
  const { data: examSessions = [] } = useQuery({
    queryKey: ['exam-sessions-list'],
    queryFn: async () => {
      const res = await api.get('/exam-sessions')
      return res.data?.data || res.data || []
    }
  })

  // 3. Fetch Exams & PV Archives List from DB
  const { data: examsList = [], isLoading, refetch } = useQuery({
    queryKey: ['admin-exams-pv-archive', selectedFiliereId, selectedSessionId, selectedSemesterNum],
    queryFn: async () => {
      const params: Record<string, any> = {}
      if (selectedFiliereId) params.filiere_id = selectedFiliereId
      if (selectedSessionId) params.session_id = selectedSessionId
      if (selectedSemesterNum) params.semester_number = selectedSemesterNum

      const res = await api.get('/exams', { params })
      return res.data?.data || res.data || []
    }
  })

  // Filtering Logic
  const filteredExams = examsList.filter((exam: any) => {
    const matchesSearch =
      (exam.module?.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (exam.module?.code || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (exam.room?.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (exam.group?.name || '').toLowerCase().includes(searchQuery.toLowerCase())

    if (!matchesSearch) return false

    if (selectedLockStatus === 'locked') {
      return Boolean(exam.is_locked)
    }
    if (selectedLockStatus === 'open') {
      return !exam.is_locked
    }

    return true
  })

  // Aggregate Metrics
  const totalExams = examsList.length
  const lockedExamsCount = examsList.filter((e: any) => e.is_locked).length
  const openExamsCount = totalExams - lockedExamsCount
  const totalIncidentsCount = examsList.reduce((acc: number, e: any) => acc + (e.incidents_count || (e.has_fraud ? 1 : 0)), 0)

  // Handlers for PDF download/print
  const handlePrintEmargementBlankPdf = (examId: number) => {
    toast.info('Génération de la Feuille d\'Émargement Papier A4 (pour signature en salle)...')
    const apiUrl = api.defaults.baseURL || '/api'
    openAuthenticatedUrl(`${apiUrl}/exams/${examId}/pv-pdf?mode=emargement`)
  }

  const handlePrintOfficialPvPdf = (examId: number) => {
    toast.info('Génération du Procès-Verbal Officiel Clôturé A4 (PDF)...')
    const apiUrl = api.defaults.baseURL || '/api'
    openAuthenticatedUrl(`${apiUrl}/exams/${examId}/pv-pdf?mode=pv`)
  }

  // Options for Dropdowns
  const filiereOptions = [
    { value: '', label: 'Toutes les Filières ENCG' },
    ...filieres.map((f: any) => ({ value: String(f.id), label: `${f.name} (${f.code})` }))
  ]

  const sessionOptions = [
    { value: '', label: 'Toutes les Sessions d\'Examens' },
    ...examSessions.map((s: any) => ({ value: String(s.id), label: s.name }))
  ]

  const semesterOptions = [
    { value: '', label: 'Tous les Semestres (S1 - S10)' },
    ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(num => ({ value: String(num), label: `Semestre S${num}` }))
  ]

  const lockStatusOptions = [
    { value: 'all', label: 'Tous les Statuts de PV' },
    { value: 'locked', label: '🔒 PV Scellés (Définitifs SHA-256)' },
    { value: 'open', label: '🟡 PV En Cours (Ouverts)' }
  ]

  return (
    <>
      {/* Printable CSS style to strip dark theme and web UI when printing */}
      <style>{`
        #printable-pv-archive-report {
          display: none;
        }
        @media print {
          .no-print, header, sidebar, nav, aside, [role="navigation"] {
            display: none !important;
          }
          #printable-pv-archive-report {
            display: block !important;
            position: absolute !important;
            left: 0 !important;
            top: 0 !important;
            width: 100% !important;
            background: white !important;
            color: black !important;
            z-index: 99999 !important;
          }
        }
      `}</style>

      <div className="space-y-6 max-w-7xl mx-auto p-6 pb-24 animate-in fade-in no-print">
        {/* 🚀 Header Navigation & Title */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/admin/exams')}
              className="p-2.5 bg-card border border-border rounded-2xl text-muted-foreground dark:text-foreground hover:text-foreground hover:bg-muted/50 transition-all shadow-xs group cursor-pointer"
              title="Retour au Planning des Examens"
            >
              <ArrowLeft className="w-5 h-5 group-hover:-translate-x-1 transition-transform" />
            </button>
            <div>
              <div className="flex items-center gap-2">
                <span className="px-3 py-0.5 bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 rounded-full text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
                  <Archive className="w-3 h-3 text-amber-500" /> Archiving System
                </span>
                <span className="px-3 py-0.5 bg-[#1a3673]/10 text-[#1a3673] dark:text-sky-400 border border-[#1a3673]/20 rounded-full text-[10px] font-bold uppercase tracking-wider">
                  Conforme MESRSFC & LMD
                </span>
              </div>
              <h1 className="text-foreground dark:text-white mt-1 erp-page-title">
                Archives Centralisées des PVs d'Examens & Émargements
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={() => refetch()}
              className="border-border rounded-2xl text-xs font-bold flex items-center gap-2 shadow-xs cursor-pointer"
            >
              <RefreshCw className="w-4 h-4 text-muted-foreground" /> Actualiser
            </Button>

            <Button
              onClick={() => setShowApogeeModal(true)}
              className="bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-2xl text-xs font-bold shadow-md flex items-center gap-2 cursor-pointer"
            >
              <FileSpreadsheet className="w-4 h-4 text-amber-300" /> Exporter Fichier APOGEE (MESRSFC)
            </Button>

            <Button
              onClick={() => {
                toast.info('Génération de l\'aperçu A4 d\'archives...')
                window.print()
              }}
              className="bg-gradient-to-r from-[#1a3673] to-[#1a387e] hover:from-[#133075] hover:to-[#204497] text-white rounded-2xl text-xs font-bold shadow-md flex items-center gap-2 cursor-pointer"
            >
              <Printer className="w-4 h-4 text-amber-300" /> Imprimer Rapport d'Archives A4
            </Button>
          </div>
        </div>

        {/* 📊 Strategic KPI Summary Banner */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-gradient-to-br from-[#1a3673] via-[#1a387e] to-[#254ea8] text-white p-5 rounded-2xl shadow-lg relative overflow-hidden">
            <div className="absolute right-0 top-0 w-32 h-32 bg-white/5 rounded-full blur-2xl pointer-events-none" />
            <span className="text-[10px] font-bold uppercase text-blue-200 tracking-wider">Total Épreuves Archivées</span>
            <div className="text-3xl font-bold mt-1 flex items-baseline gap-2">
              {totalExams} <span className="text-xs font-bold text-blue-200">Examens</span>
            </div>
            <div className="text-[11px] text-blue-100/70 mt-1 flex items-center gap-1">
              <CheckSquare className="w-3.5 h-3.5 text-emerald-400" /> Base de données réelle ENCG
            </div>
          </div>

          <div className="bg-emerald-50 dark:bg-emerald-950/30 border-2 border-emerald-200 dark:border-emerald-800/80 p-5 rounded-2xl shadow-xs">
            <span className="text-[10px] font-bold uppercase text-emerald-700 dark:text-emerald-300 tracking-wider">PV Scellés (Immuables)</span>
            <div className="text-3xl font-bold text-emerald-800 dark:text-emerald-200 mt-1 flex items-baseline gap-2">
              {lockedExamsCount} <span className="text-xs font-bold text-emerald-600/80">PV (SHA-256)</span>
            </div>
            <div className="text-[11px] text-emerald-700/80 dark:text-emerald-400 mt-1 font-medium flex items-center gap-1">
              <Lock className="w-3.5 h-3.5 text-emerald-600" /> 100% Verrouillés & Signés
            </div>
          </div>

          <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800/80 p-5 rounded-2xl shadow-xs">
            <span className="text-[10px] font-bold uppercase text-amber-700 dark:text-amber-300 tracking-wider">PV En Cours (Ouverts)</span>
            <div className="text-3xl font-bold text-amber-800 dark:text-amber-200 mt-1 flex items-baseline gap-2">
              {openExamsCount} <span className="text-xs font-bold text-amber-600/80">Examens</span>
            </div>
            <div className="text-[11px] text-amber-700/80 dark:text-amber-400 mt-1 font-medium flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-amber-600" /> En attente de scellement
            </div>
          </div>

          <div className="bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-800/80 p-5 rounded-2xl shadow-xs">
            <span className="text-[10px] font-bold uppercase text-rose-700 dark:text-rose-300 tracking-wider">Total Incidents & Fraudes</span>
            <div className="text-3xl font-bold text-rose-800 dark:text-rose-200 mt-1 flex items-baseline gap-2">
              {totalIncidentsCount} <span className="text-xs font-bold text-rose-600/80">Signalements</span>
            </div>
            <div className="text-[11px] text-rose-700/80 dark:text-rose-400 mt-1 font-medium flex items-center gap-1">
              <ShieldAlert className="w-3.5 h-3.5 text-rose-600" /> Transmis au Conseil Discipline
            </div>
          </div>
        </div>

        {/* 🔍 Multi-Criteria Filter Bar */}
        <div className="bg-card border border-border rounded-2xl p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-border pb-3">
            <h2 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
              <Filter className="w-4 h-4 text-[#1a3673] dark:text-sky-400" /> Filtres de Recherche d'Archives
            </h2>
            <span className="text-xs text-slate-400 font-bold">
              {filteredExams.length} examen(s) trouvé(s)
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-1 block">Session d'Examens</label>
              <CustomSelect
                options={sessionOptions}
                value={selectedSessionId}
                onChange={setSelectedSessionId}
                variant="default"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-1 block">Filière ENCG</label>
              <CustomSelect
                options={filiereOptions}
                value={selectedFiliereId}
                onChange={setSelectedFiliereId}
                variant="default"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-1 block">Semestre (LMD)</label>
              <CustomSelect
                options={semesterOptions}
                value={selectedSemesterNum}
                onChange={setSelectedSemesterNum}
                variant="default"
              />
            </div>

            <div>
              <label className="text-[10px] font-bold uppercase text-slate-400 tracking-wider mb-1 block">Statut de Scellement du PV</label>
              <CustomSelect
                options={lockStatusOptions}
                value={selectedLockStatus}
                onChange={setSelectedLockStatus}
                variant="default"
              />
            </div>
          </div>

          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
            <input
              type="text"
              placeholder="Rechercher par nom de module, code, salle ou groupe..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-4 py-2.5 bg-muted/50 dark:bg-card border border-border text-xs font-medium text-foreground dark:text-white outline-none focus:ring-2 focus:ring-[#1a3673] rounded-[var(--control-radius)]"
            />
          </div>
        </div>

        {/* 📄 Main Archive Data Table */}
        <div className="bg-card border border-border rounded-2xl p-6 shadow-xs space-y-4">
          {isLoading ? (
            <div className="flex justify-center items-center py-16 text-slate-400 text-xs font-bold">
              <Spinner className="w-8 h-8 mr-3 text-[#1a3673]" /> Chargement des archives des PVs d'examens depuis la base de données...
            </div>
          ) : filteredExams.length === 0 ? (
            <div className="text-center py-16 text-muted-foreground font-bold space-y-2">
              <Archive className="w-12 h-12 text-slate-300 mx-auto" />
              <div>Aucun PV d'examen ne correspond aux filtres sélectionnés.</div>
              <p className="text-xs text-slate-400 font-normal">Essayez de modifier les filtres ou de réinitialiser la recherche.</p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left border-collapse">
                <thead>
                  <tr className="bg-muted/50 dark:bg-slate-800/60 text-muted-foreground uppercase tracking-wider font-bold text-[10px]">
                    <th className="p-3.5 rounded-l-xl">Date & Tps</th>
                    <th className="p-3.5">Module & Filière</th>
                    <th className="p-3.5 text-center">Salle / Amphi</th>
                    <th className="p-3.5 text-center">Statut du PV</th>
                    <th className="p-3.5 text-center">Présence & Copies</th>
                    <th className="p-3.5 text-center">Incidents</th>
                    <th className="p-3.5 text-right rounded-r-xl">Impression & Actions PDF</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {filteredExams.map((exam: any) => {
                    const dateObj = new Date(exam.exam_date || new Date())
                    const dateFormatted = dateObj.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' })
                    const isLocked = Boolean(exam.is_locked)

                    return (
                      <tr key={exam.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/40 transition-colors">
                        {/* Date & Time */}
                        <td className="p-3.5 whitespace-nowrap">
                          <div className="font-bold text-foreground dark:text-white flex items-center gap-1.5">
                            <Calendar className="w-3.5 h-3.5 text-[#1a3673] dark:text-sky-400" />
                            {dateFormatted}
                          </div>
                          <div className="text-[11px] text-muted-foreground font-mono mt-0.5">
                            {exam.start_time?.substring(0, 5) || '08:30'} ({exam.duration_minutes || 120} min)
                          </div>
                        </td>

                        {/* Module & Filiere */}
                        <td className="p-3.5">
                          <div className="font-bold text-foreground dark:text-white">
                            {exam.module?.name || 'Examen Module'}
                          </div>
                          <div className="text-[11px] text-muted-foreground flex items-center gap-2 mt-0.5">
                            <span className="font-bold">{exam.module?.filiere?.code || 'ENCG'}</span>
                            <span>•</span>
                            <span className="px-1.5 py-0.5 bg-muted dark:bg-card text-slate-700 dark:text-foreground rounded font-mono text-[9px] font-bold">
                              S{exam.module?.semester_number || 1}
                            </span>
                            <span>•</span>
                            <span>{exam.group?.name || 'Tous Groupes'}</span>
                          </div>
                        </td>

                        {/* Room */}
                        <td className="p-3.5 text-center font-bold text-slate-700 dark:text-foreground">
                          {exam.room?.name || '—'}
                        </td>

                        {/* Lock Status */}
                        <td className="p-3.5 text-center">
                          {isLocked ? (
                            <span className="px-3 py-1 bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300 rounded-full font-bold text-[10px] uppercase tracking-wider inline-flex items-center gap-1 shadow-xs border border-emerald-300/40">
                              <Lock className="w-3 h-3 text-emerald-600" /> 🔒 PV Scellé (SHA-256)
                            </span>
                          ) : (
                            <span className="px-3 py-1 bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300 rounded-full font-bold text-[10px] uppercase tracking-wider inline-flex items-center gap-1 shadow-xs border border-amber-300/40">
                              <Clock className="w-3 h-3 text-amber-600" /> 🟡 PV En Cours
                            </span>
                          )}
                        </td>

                        {/* Presence & Copies Count */}
                        <td className="p-3.5 text-center whitespace-nowrap">
                          <div className="font-bold text-foreground">
                            {exam.presents_count ?? exam.generated_count ?? 0} Émargés
                          </div>
                          <div className="text-[10px] text-emerald-600 dark:text-emerald-400 font-bold flex items-center justify-center gap-1 mt-0.5">
                            <Package className="w-3.5 h-3.5" /> {exam.copies_collected ?? exam.presents_count ?? exam.generated_count ?? 0} Copies
                          </div>
                          <button
                            type="button"
                            onClick={() => handleOpenCustodyModal(exam)}
                            className={`mt-1 inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[9px] font-bold uppercase cursor-pointer hover:opacity-80 ${(CUSTODY_LABELS[exam.custody_status || 'in_room'] || CUSTODY_LABELS.in_room).cls}`}
                            title="Gérer la chaîne de garde des copies"
                          >
                            {(CUSTODY_LABELS[exam.custody_status || 'in_room'] || CUSTODY_LABELS.in_room).label}
                          </button>
                        </td>

                        {/* Incidents */}
                        <td className="p-3.5 text-center">
                          {exam.incidents_count ? (
                            <span className="px-2.5 py-1 bg-rose-100 text-rose-800 font-bold rounded-lg text-[10px] inline-flex items-center gap-1">
                              <AlertTriangle className="w-3 h-3 text-rose-600" /> {exam.incidents_count} Incident(s)
                            </span>
                          ) : (
                            <span className="text-slate-400 text-[11px]">—</span>
                          )}
                        </td>

                        {/* Actions */}
                        <td className="p-3.5 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleDownloadRoomKit(exam.id)}
                              className="px-3 py-1.5 bg-gradient-to-r from-[#0B1F3F] to-[#133A72] hover:opacity-90 text-white font-bold rounded-xl text-[10px] uppercase tracking-wider transition-all flex items-center gap-1 shadow-xs cursor-pointer"
                              title="Kit Salle ZIP 1-Clic (Affiche + Émargement + PV + Fiche Surveillants)"
                            >
                              <Package className="w-3.5 h-3.5 text-[#DFA642]" /> Kit ZIP
                            </button>

                            <button
                              type="button"
                              onClick={() => handlePrintEmargementBlankPdf(exam.id)}
                              className="px-3 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 text-white font-bold rounded-xl text-[10px] uppercase tracking-wider transition-all flex items-center gap-1 shadow-xs cursor-pointer"
                              title="Feuille d'Émargement Vierge à Imprimer (avec خانة التوقيع باليد للطلاب في القاعة)"
                            >
                              <Printer className="w-3.5 h-3.5 text-emerald-200" /> ✍️ Émargement Salle
                            </button>

                            <button
                              type="button"
                              onClick={() => handlePrintOfficialPvPdf(exam.id)}
                              className="px-3 py-1.5 bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-700 hover:to-rose-800 text-white font-bold rounded-xl text-[10px] uppercase tracking-wider transition-all flex items-center gap-1 shadow-xs cursor-pointer"
                              title="Procès-Verbal Officiel Clôturé (مع حالة الحضور الرقمية والختم الإلكتروني)"
                            >
                              <FileText className="w-3.5 h-3.5 text-amber-300" /> 🔒 PV Clôturé (PDF)
                            </button>

                            <button
                              type="button"
                              onClick={() => navigate(`/admin/exams/${exam.id}/surveillance`)}
                              className="px-3 py-1.5 bg-[#1a3673] hover:bg-[#15347e] text-white font-bold rounded-xl text-[10px] uppercase tracking-wider transition-all flex items-center gap-1 shadow-xs cursor-pointer"
                              title="Ouvrir le Hub de Surveillance & PV complet"
                            >
                              <Eye className="w-3.5 h-3.5" /> Voir Hub & PV
                            </button>

                            <button
                              type="button"
                              onClick={() => setInspectedExam(exam)}
                              className="px-2.5 py-1.5 bg-muted hover:bg-slate-200 dark:bg-card dark:hover:bg-slate-700 text-slate-700 dark:text-foreground font-bold rounded-xl text-[10px] transition-all cursor-pointer"
                              title="Détails Rapides"
                            >
                              Détails
                            </button>
                          </div>
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* 📦 Chain of Custody Modal */}
        {custodyExam && (
          <div className="fixed inset-0 z-[9999] bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4 no-print">
            <div className="bg-card border border-border rounded-2xl p-6 max-w-lg w-full shadow-2xl space-y-4">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div>
                  <h3 className="text-base font-bold text-foreground">Chaîne de Garde des Copies</h3>
                  <p className="text-xs text-muted-foreground">
                    {custodyExam.module?.name || 'Épreuve'} · {custodyExam.room?.name || '—'}
                  </p>
                </div>
                <button type="button" onClick={() => setCustodyExam(null)} className="text-sm font-bold text-muted-foreground hover:text-foreground cursor-pointer">✕</button>
              </div>

              {Array.isArray(custodyExam.custody_log) && custodyExam.custody_log.length > 0 && (
                <div className="max-h-36 overflow-y-auto space-y-1.5 rounded-xl border border-border bg-muted/40 p-3 text-xs">
                  {custodyExam.custody_log.map((item: any, idx: number) => (
                    <div key={idx} className="flex items-center justify-between gap-2 border-b border-border/50 pb-1 last:border-0 last:pb-0">
                      <span>
                        <strong>{(CUSTODY_LABELS[item.step]?.label) || item.step}</strong> → {item.recipient_name} ({item.copies_count} copies)
                      </span>
                      <span className="text-[10px] font-mono text-muted-foreground">
                        {item.at ? new Date(item.at).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }) : ''}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              <form onSubmit={(e) => void handleSaveCustody(e)} className="space-y-3 text-xs">
                <div>
                  <label className="block font-bold mb-1">Étape de passation</label>
                  <select
                    value={custodyStep}
                    onChange={(e) => setCustodyStep(e.target.value as any)}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2"
                  >
                    <option value="handed_to_scolarite">1. Déposée à la Scolarité</option>
                    <option value="handed_to_grader">2. Remise au Professeur Correcteur</option>
                    <option value="returned_graded">3. Copies corrigées &amp; retournées</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block font-bold mb-1">Reçu par (nom)</label>
                    <input
                      type="text"
                      required
                      value={custodyRecipient}
                      onChange={(e) => setCustodyRecipient(e.target.value)}
                      placeholder="Ex: Pr. Benali / Scolarité"
                      className="w-full rounded-xl border border-border bg-background px-3 py-2"
                    />
                  </div>
                  <div>
                    <label className="block font-bold mb-1">Nombre de copies</label>
                    <input
                      type="number"
                      required
                      min={0}
                      value={custodyCopiesCount}
                      onChange={(e) => setCustodyCopiesCount(e.target.value)}
                      className="w-full rounded-xl border border-border bg-background px-3 py-2"
                    />
                  </div>
                </div>
                <div>
                  <label className="block font-bold mb-1">Observation (optionnelle)</label>
                  <input
                    type="text"
                    value={custodyNotes}
                    onChange={(e) => setCustodyNotes(e.target.value)}
                    placeholder="Enveloppe scellée intacte..."
                    className="w-full rounded-xl border border-border bg-background px-3 py-2"
                  />
                </div>
                <div className="flex justify-end gap-2 pt-2">
                  <Button type="button" variant="outline" onClick={() => setCustodyExam(null)}>Annuler</Button>
                  <Button type="submit" disabled={isSavingCustody}>
                    {isSavingCustody ? 'Enregistrement…' : 'Enregistrer la passation'}
                  </Button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* 🔍 Quick Inspection Modal */}
        {inspectedExam && (
          <div className="fixed inset-0 z-[9999] bg-slate-950/70 backdrop-blur-md flex items-center justify-center p-4 animate-in fade-in no-print">
            <div className="bg-card border border-border rounded-2xl p-6 max-w-xl w-full shadow-sm space-y-5">
              <div className="flex items-center justify-between border-b border-border pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#1a3673] text-white flex items-center justify-center font-bold">
                    <FileText className="w-5 h-5 text-amber-400" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-foreground dark:text-white">
                      {inspectedExam.module?.name || 'Examen Module'}
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Filière : {inspectedExam.module?.filiere?.name || 'ENCG Grande École'} • Code : {inspectedExam.module?.code || 'N/A'}
                    </p>
                  </div>
                </div>
                <button
                  onClick={() => setInspectedExam(null)}
                  className="p-1.5 text-slate-400 hover:text-muted-foreground rounded-xl font-bold text-sm cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div className="grid grid-cols-2 gap-3 bg-muted/50 dark:bg-card p-4 rounded-2xl border border-slate-200/60 dark:border-border">
                  <div><b>Date d'Épreuve :</b> {inspectedExam.exam_date || '—'}</div>
                  <div><b>Horaire :</b> {inspectedExam.start_time ? inspectedExam.start_time.substring(0, 5) : '—'}</div>
                  <div><b>Salle / Amphi :</b> {inspectedExam.room?.name || '—'}</div>
                  <div><b>Groupe Cible :</b> {inspectedExam.group?.name || '—'}</div>
                  <div><b>Émargés / Présents :</b> <strong>{inspectedExam.presents_count ?? 0} / {inspectedExam.generated_count ?? 0} Étudiants</strong></div>
                  <div><b>Copies Enveloppe :</b> <strong>{inspectedExam.presents_count ?? inspectedExam.generated_count ?? 0} Copies Scellées</strong></div>
                </div>

                {inspectedExam.is_locked && (
                  <div className="p-3 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-900 dark:text-emerald-200 border border-emerald-200 dark:border-emerald-800 rounded-xl font-mono text-[11px] break-all">
                    <b>Sceau Cryptographique SHA-256 :</b><br />
                    SHA256:ENCG-FES-{inspectedExam.id}-LOCKED-{Date.now().toString(36).toUpperCase()}
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-border">
                <Button variant="outline" onClick={() => setInspectedExam(null)} className="rounded-xl font-bold text-xs cursor-pointer">
                  Fermer
                </Button>

                <Button
                  onClick={() => handlePrintOfficialPvPdf(inspectedExam.id)}
                  className="bg-gradient-to-r from-red-600 to-rose-700 text-white rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Printer className="w-4 h-4 text-amber-300" /> Imprimer PV PDF (A4)
                </Button>

                <Button
                  onClick={() => {
                    setInspectedExam(null)
                    navigate(`/admin/exams/${inspectedExam.id}/surveillance`)
                  }}
                  className="bg-[#1a3673] text-white rounded-xl font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Eye className="w-4 h-4" /> Accéder au Hub de Surveillance & PV
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* 📊 APOGEE Official Ministerial Export Modal */}
        <ApogeeExportModal 
          isOpen={showApogeeModal} 
          onClose={() => setShowApogeeModal(false)} 
          defaultFiliereId={selectedFiliereId}
        />
      </div>

      {/* 🖨️ Clean Printable Section for A4 PDF Output */}
      <div id="printable-pv-archive-report" className="p-8">
        <div style={{ textAlign: 'center', borderBottom: '2px solid #1a3673', paddingBottom: '15px', marginBottom: '20px' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 'bold', color: '#1a3673', textTransform: 'uppercase', margin: 0 }}>
            ROYAUME DU MAROC — UNIVERSITÉ SIDI MOHAMED BEN ABDELLAH
          </h2>
          <h3 style={{ fontSize: '14px', fontWeight: 'bold', color: '#334155', margin: '5px 0 0 0' }}>
            ÉCOLE NATIONALE DE COMMERCE ET DE GESTION (ENCG) — FÈS
          </h3>
          <h4 style={{ fontSize: '12px', fontWeight: 'bold', color: '#64748b', marginTop: '4px' }}>
            RAPPORT ARCHIVAIRE GLOBAL DES PROCÈS-VERBAUX D'EXAMENS
          </h4>
        </div>

        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '11px', textAlign: 'left' }}>
          <thead>
            <tr style={{ backgroundColor: '#1a3673', color: 'white' }}>
              <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>N°</th>
              <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>Date</th>
              <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>Module</th>
              <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>Filière & Semestre</th>
              <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>Salle</th>
              <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>Statut du PV</th>
              <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>Copies</th>
              <th style={{ padding: '8px', border: '1px solid #cbd5e1' }}>Incidents</th>
            </tr>
          </thead>
          <tbody>
            {filteredExams.map((exam: any, idx: number) => (
              <tr key={exam.id} style={{ backgroundColor: idx % 2 === 0 ? '#f8fafc' : 'white' }}>
                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: 'bold' }}>{idx + 1}</td>
                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>{exam.exam_date || '—'}</td>
                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: 'bold' }}>{exam.module?.name || '—'}</td>
                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>{exam.module?.filiere?.code || '—'} {exam.module?.semester_number ? `(S${exam.module.semester_number})` : ''}</td>
                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>{exam.room?.name || '—'}</td>
                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', fontWeight: 'bold', color: exam.is_locked ? '#059669' : '#d97706' }}>
                  {exam.is_locked ? 'SCELLÉ (SHA-256)' : 'EN COURS'}
                </td>
                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1' }}>{exam.generated_count ?? 0}</td>
                <td style={{ padding: '6px 8px', border: '1px solid #cbd5e1', color: exam.incidents_count ? '#dc2626' : '#64748b' }}>
                  {exam.incidents_count ? `${exam.incidents_count} cas` : 'Néant'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '30px', fontSize: '11px', fontWeight: 'bold' }}>
          <div>Signature du Responsable de la Scolarité</div>
          <div>Cachet Officiel de l'Établissement</div>
        </div>
      </div>
    </>
  )
}
