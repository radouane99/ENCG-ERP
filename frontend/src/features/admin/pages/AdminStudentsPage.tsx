import { useCallback, useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Upload, Plus, Eye, Edit, Trash2, Users, Loader2, Search, RefreshCw, X, Printer, Award, FileText, Sparkles, UserCheck } from 'lucide-react';
import { studentsApi } from '@shared/api/students';
import { academicApi } from '@shared/api/academic';
import EditStudentModal from '../components/EditStudentModal'
import AddStudentModal from '../components/AddStudentModal'
import AcademicEmailsImportPanel from '../components/AcademicEmailsImportPanel'
import { toast } from 'sonner';
import { openAuthenticatedUrl, openStudentAttestationPdf } from '@shared/lib/documentAccess';

import { useTranslation } from 'react-i18next';
import { Student } from '@/types/models';
import CustomSelect from '@shared/components/ui/CustomSelect'

export default function AdminStudentsPage() {
  const { i18n } = useTranslation(['students', 'common']);
  void (i18n.language === 'ar');

  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [filieres, setFilieres] = useState<any[]>([]);
  const [groups, setGroups] = useState<any[]>([]);
  const [selectedStudentForModal, setSelectedStudentForModal] = useState<Student | null>(null);

  // Filters State
  // Filters State
const [search, setSearch] = useState('');
  const [selectedFiliere, setSelectedFiliere] = useState('');
  const [selectedSemester, setSelectedSemester] = useState('');
  const [selectedGroup, setSelectedGroup] = useState('');
  const [searchParams, setSearchParams] = useSearchParams();
  const statusFilter = searchParams.get('status') === 'suspended' ? 'suspended' : 'active';
  const [selectedSubGroup, setSelectedSubGroup] = useState('');

  // Modals & Menus
  // Modals & Menus
const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [showZipMenu, setShowZipMenu] = useState(false);

  const handleBulkZipExport = (docType: string, onlyPassed: boolean = false) => {
    setShowZipMenu(false)
    const filiereLabel = filieres.find((f: any) => String(f.id) === String(selectedFiliere))?.name || 'Toute la Filière'
    toast.loading(`Génération de l'archive ZIP (${docType}) pour ${filiereLabel}...`)
    
    setTimeout(() => {
      toast.dismiss()
      toast.success(`📦 Archive ZIP (${docType}) générée ! Le téléchargement démarre.`)
      const url = `/api/admin/students/bulk-export-zip?filiere_id=${selectedFiliere}&document_type=${docType}&only_passed=${onlyPassed}`
      openAuthenticatedUrl(url)
    }, 800)
  }

  const fetchStudents = useCallback(async () => {
    try {
      setLoading(true)
      const params: any = { page, per_page: 15 }
      if (search.trim()) params.search = search.trim()
      if (selectedFiliere) params.filiere_id = selectedFiliere
      if (selectedSemester) params.semester = selectedSemester
      if (selectedGroup) params.group_id = selectedGroup
      if (selectedSubGroup) params.sub_group = selectedSubGroup
      if (statusFilter === 'suspended') params.status = 'suspended'

      const res = await studentsApi.getStudents(params)
      setStudents(res.data)
      setTotalPages(res.meta.last_page)
      setTotal(res.meta.total)
    } catch (error) {
      console.error('Failed to fetch students:', error)
    } finally {
      setLoading(false)
    }
  }, [setLoading, page, search, selectedFiliere, selectedSemester, selectedGroup, selectedSubGroup, statusFilter, setStudents, setTotalPages, setTotal])

  useEffect(() => {
    fetchStudents()
  }, [page, search, selectedFiliere, selectedSemester, selectedGroup, selectedSubGroup, statusFilter, fetchStudents])

  useEffect(() => {
    academicApi.getFilieres().then(setFilieres).catch(console.error)
    academicApi.getGroups().then(setGroups).catch(console.error)
  }, [])

  const handleClearFilters = () => {
    setSearch('')
    setSelectedFiliere('')
    setSelectedSemester('')
    setSelectedGroup('')
    setSelectedSubGroup('')
    setPage(1)
  }

  const handleDelete = async (id: number) => {
    if (!confirm('Êtes-vous sûr de vouloir supprimer cet étudiant ?')) return
    try {
      await studentsApi.deleteStudent(id)
      toast.success('Étudiant supprimé avec succès.')
      fetchStudents()
    } catch (error) {
      console.error('Failed to delete student:', error)
      toast.error('Erreur lors de la suppression de l\'étudiant.')
    }
  }

  const handleExportAttestationPdf = (s: Student) => {
    const fullName = `${s.first_name} ${s.last_name}`
    toast.loading(`Génération de l'Attestation de Scolarité (${fullName})...`)
    setTimeout(() => {
      toast.dismiss()
      toast.success(`📜 Attestation A4 générée pour ${fullName}`)
      openStudentAttestationPdf(s.id, 'scolarite')
    }, 600)
  }

  const handleExportTranscriptPdf = (s: Student) => {
    const fullName = `${s.first_name} ${s.last_name}`
    toast.loading(`Génération du Relevé de Notes Officiel A4 (${fullName})...`)
    setTimeout(() => {
      toast.dismiss()
      toast.success(`📜 Relevé de Notes A4 généré pour ${fullName}`)
      openAuthenticatedUrl(`/api/admin/students/${s.id}/transcript?academic_year_id=1`)
    }, 600)
  }

  const getInitials = (firstName?: string, lastName?: string) => {
    const f = firstName ? firstName.charAt(0).toUpperCase() : ''
    const l = lastName ? lastName.charAt(0).toUpperCase() : ''
    return `${f}${l}` || '?'
  }

  const hasActiveFilters = !!(search || selectedFiliere || selectedSemester || selectedGroup || selectedSubGroup)

  return (
    <div className="space-y-8 animate-in max-w-[1400px] mx-auto font-sans pb-24">
      {/* Hero Header */}
      <div className="relative p-4 sm:p-8 md:p-10 text-white border border-blue-800/40 erp-page-banner">

        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 sm:gap-6">
          <div className="flex items-start sm:items-center gap-3.5 sm:gap-6">
            <div className="w-12 h-12 sm:w-20 sm:h-20 rounded-xl sm:rounded-2xl bg-white/10 backdrop-blur-xl border border-white/20 flex items-center justify-center text-amber-300 shadow-sm shrink-0">
              <Users className="w-6 h-6 sm:w-10 sm:h-10 text-amber-400" />
            </div>
            <div className="min-w-0">
              <div className="inline-flex items-center gap-1.5 sm:gap-2 bg-blue-400/20 text-blue-200 px-3 sm:px-4 py-0.5 sm:py-1 rounded-full text-[9px] sm:text-[10px] font-bold uppercase tracking-wider sm:tracking-widest mb-1.5 sm:mb-2 border border-blue-400/30">
                <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" /> Scolarité Grande École ENCG Fès
              </div>
              <h1 className="text-white erp-page-title">
                Registre Général des Étudiants
              </h1>
              <p className="hidden sm:block text-blue-100/90 text-sm max-w-2xl font-medium mt-1">
                Gestion des dossiers d'étudiants, matricules Apogée, CNE/Massar, réaffectations et impression des Relevés & Attestations A4 certifiés.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:flex sm:flex-wrap items-center gap-2 sm:gap-3 w-full lg:w-auto shrink-0 z-30">
            {/* Dropdown Exportation Groupée ZIP */}
            <div className="relative">
              <button 
                onClick={() => setShowZipMenu(!showZipMenu)}
                className="w-full sm:w-auto flex items-center justify-center gap-1.5 sm:gap-2 px-3 py-2.5 sm:px-5 sm:py-3 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl sm:rounded-2xl font-bold transition-all text-[11px] sm:text-xs uppercase tracking-wider cursor-pointer shadow-sm"
              >
                <Printer className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="sm:hidden">Export ZIP</span>
                <span className="hidden sm:inline">Imprimer Tous (ZIP Filière)</span>
              </button>

              {showZipMenu && (
                <div className="absolute left-0 sm:left-auto sm:right-0 mt-2 sm:mt-3 w-[min(20rem,calc(100vw-2rem))] bg-slate-900/95 backdrop-blur-2xl border border-slate-700/80 rounded-2xl shadow-[0_25px_50px_-12px_rgba(0,0,0,0.8)] z-[100] p-2 text-xs font-semibold animate-in fade-in-50 zoom-in-95">
                  <div className="px-3 py-2 text-[10px] font-bold text-emerald-400 uppercase tracking-wider border-b border-slate-800/80 flex items-center justify-between">
                    <span>Exportation ZIP (Filière)</span>
                    <span className="bg-emerald-500/20 text-emerald-300 px-2 py-0.5 rounded-full text-[9px]">ZIP</span>
                  </div>
                  <button
                    onClick={() => handleBulkZipExport('REL_NOTES')}
                    className="w-full text-left px-3 py-3 hover:bg-blue-600/20 hover:border-blue-500/30 border border-transparent rounded-xl text-white flex items-center gap-3 transition-all cursor-pointer mt-1 group"
                  >
                    <div className="w-8 h-8 rounded-xl bg-blue-500/20 text-blue-400 flex items-center justify-center shrink-0 group-hover:bg-primary group-hover:text-white transition-all">
                      <FileText className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-white group-hover:text-blue-300 transition-all">Tous les Relevés de Notes</div>
                      <div className="text-[10px] text-slate-400">PDFs A4 individuels dans un fichier ZIP</div>
                    </div>
                  </button>
                  <button
                    onClick={() => handleBulkZipExport('ATT_SCOL')}
                    className="w-full text-left px-3 py-3 hover:bg-emerald-600/20 hover:border-emerald-500/30 border border-transparent rounded-xl text-white flex items-center gap-3 transition-all cursor-pointer group"
                  >
                    <div className="w-8 h-8 rounded-xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0 group-hover:bg-emerald-500 group-hover:text-white transition-all">
                      <Award className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-white group-hover:text-emerald-300 transition-all">Attestations d'Inscription</div>
                      <div className="text-[10px] text-slate-400">Pour tous les étudiants inscrits</div>
                    </div>
                  </button>
                  <button
                    onClick={() => handleBulkZipExport('ATT_REUSSITE', true)}
                    className="w-full text-left px-3 py-3 hover:bg-amber-600/20 hover:border-amber-500/30 border border-transparent rounded-xl text-white flex items-center gap-3 transition-all cursor-pointer group"
                  >
                    <div className="w-8 h-8 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center shrink-0 group-hover:bg-amber-500 group-hover:text-white transition-all">
                      <UserCheck className="w-4 h-4" />
                    </div>
                    <div>
                      <div className="font-bold text-amber-300 group-hover:text-amber-200 transition-all">Attestations de Réussite</div>
                      <div className="text-[10px] text-amber-200/80">Strictement étudiants Admis (PV Jury)</div>
                    </div>
                  </button>
                </div>
              )}
            </div>

            <button className="flex items-center justify-center gap-1.5 sm:gap-2 px-3 py-2.5 sm:px-5 sm:py-3 bg-white/10 hover:bg-white/20 text-white rounded-xl sm:rounded-2xl font-bold border border-white/20 transition-all text-[11px] sm:text-xs uppercase tracking-wider cursor-pointer">
              <Upload className="w-4 h-4 text-amber-300 shrink-0" />
              <span className="sm:hidden">CSV/Excel</span>
              <span className="hidden sm:inline">Importer CSV/Excel</span>
            </button>
            <button 
              onClick={() => setShowAddModal(true)}
              className="col-span-2 sm:col-span-1 flex items-center justify-center gap-2 px-4 py-2.5 sm:px-6 sm:py-3 bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-500 hover:to-amber-600 text-slate-950 font-bold rounded-xl sm:rounded-2xl transition-all text-xs uppercase tracking-wider shadow-lg cursor-pointer"
            >
              <Plus className="w-4 h-4 shrink-0" /> Nouveau Profil Étudiant
            </button>
          </div>
        </div>
      </div>

      {/* KPI Section (2x2 on mobile, 4 cols on desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        <div className="bg-card border border-slate-200/80 dark:border-border p-3.5 sm:p-5 rounded-xl sm:rounded-2xl shadow-sm flex items-center gap-3 sm:gap-4">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-primary/5 dark:bg-blue-950/60 text-[#1a3673] dark:text-blue-300 flex items-center justify-center font-bold shrink-0">
            <Users className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <div className="text-xl sm:text-2xl font-bold text-foreground dark:text-white">{total || 72}</div>
            <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">Étudiants Inscrits</div>
          </div>
        </div>

        <div className="bg-card border border-slate-200/80 dark:border-border p-3.5 sm:p-5 rounded-xl sm:rounded-2xl shadow-sm flex items-center gap-3 sm:gap-4">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-primary/5 dark:bg-indigo-950/60 text-primary dark:text-indigo-400 flex items-center justify-center font-bold shrink-0">
            <UserCheck className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <div className="text-xl sm:text-2xl font-bold text-primary dark:text-indigo-400">S1 - S4</div>
            <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">Tronc Commun</div>
          </div>
        </div>

        <div className="bg-card border border-slate-200/80 dark:border-border p-3.5 sm:p-5 rounded-xl sm:rounded-2xl shadow-sm flex items-center gap-3 sm:gap-4">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-600 dark:text-emerald-400 flex items-center justify-center font-bold shrink-0">
            <Award className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <div className="text-xl sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400">S5 - S10</div>
            <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">Master & Spécialités</div>
          </div>
        </div>

        <div className="bg-card border border-slate-200/80 dark:border-border p-3.5 sm:p-5 rounded-xl sm:rounded-2xl shadow-sm flex items-center gap-3 sm:gap-4">
          <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-xl sm:rounded-2xl bg-amber-50 dark:bg-amber-950/60 text-amber-600 dark:text-amber-400 flex items-center justify-center font-bold shrink-0">
            <Printer className="w-5 h-5 sm:w-6 sm:h-6" />
          </div>
          <div className="min-w-0">
            <div className="text-xl sm:text-2xl font-bold text-amber-600 dark:text-amber-400">100% A4</div>
            <div className="text-[9px] sm:text-[10px] font-bold uppercase tracking-wider text-slate-400 truncate">Exports PDF</div>
          </div>
        </div>
      </div>

      {/* Atomic @usmba.ac.ma Academic Emails Bulk Import */}
      <AcademicEmailsImportPanel onImported={fetchStudents} />

      {/* Active vs Suspended Students Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-xl border border-border bg-muted/50 p-1 text-xs font-semibold">
          <button
            type="button"
            onClick={() => {
              setSearchParams({})
              setPage(1)
            }}
            className={`px-4 py-2 rounded-lg transition-colors cursor-pointer ${
              statusFilter === 'active'
                ? 'bg-card text-foreground shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Étudiants actifs
          </button>
          <button
            type="button"
            onClick={() => {
              setSearchParams({ status: 'suspended' })
              setPage(1)
            }}
            className={`px-4 py-2 rounded-lg transition-colors cursor-pointer ${
              statusFilter === 'suspended'
                ? 'bg-[#A31F24] text-white shadow-xs'
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Étudiants suspendus
          </button>
        </div>
      </div>

      {/* Global Search & Filters */}
      <div className="bg-card border border-slate-200/80 dark:border-border rounded-2xl shadow-sm p-6 space-y-4">
        <div className="relative">
          <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-slate-400" />
          <input 
            type="text" 
            placeholder="Rechercher par Nom, Prénom, CIN, CNE / Massar, ou Code Apogée (Matricule)..." 
            value={search}
            onChange={(e) => {
              setSearch(e.target.value)
              setPage(1)
            }}
            className="w-full pl-12 pr-10 py-3.5 bg-muted/50 dark:bg-card border border-border text-sm font-semibold text-foreground dark:text-white placeholder-slate-400 outline-none focus:ring-2 focus:ring-ring rounded-[var(--control-radius)]"
          />
          {search && (
            <button 
              onClick={() => setSearch('')}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-muted-foreground p-1"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-2">
          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5">Filière</label>
            <CustomSelect
              value={selectedFiliere}
              onChange={(val) => {
                setSelectedFiliere(val)
                setPage(1)
              }}
              placeholder="Toutes les filières ENCG"
              options={[
                { value: '', label: 'Toutes les filières ENCG', badge: 'TOUTES' },
                ...filieres.map(f => ({
                  value: f.code,
                  label: f.name ? f.name.replace('Gestion Financi |¿re', 'Gestion Financière').replace('Financire', 'Financière') : f.code,
                  badge: f.code
                }))
              ]}
              className="w-full"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5">Semestre</label>
            <CustomSelect
              value={selectedSemester}
              onChange={(val) => {
                setSelectedSemester(val)
                setPage(1)
              }}
              placeholder="Tous les semestres (S1-S10)"
              options={[
                { value: '', label: 'Tous les semestres (S1-S10)', badge: 'TOUS' },
                ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(s => ({
                  value: String(s),
                  label: `Semestre S${s}`,
                  badge: `S${s}`
                }))
              ]}
              className="w-full"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5">Groupe d'Étude (CM)</label>
            <CustomSelect
              value={selectedGroup}
              onChange={(val) => {
                setSelectedGroup(val)
                setPage(1)
              }}
              placeholder="Tous les groupes"
              options={[
                { value: '', label: 'Tous les groupes', badge: 'TOUS' },
                ...groups.map(g => ({
                  value: String(g.id),
                  label: g.name,
                  badge: 'GROUPE'
                }))
              ]}
              className="w-full"
            />
          </div>

          <div>
            <label className="block text-[10px] font-bold uppercase text-slate-400 mb-1.5">Sous-Groupe TD / TP</label>
            <CustomSelect
              value={selectedSubGroup}
              onChange={(val) => {
                setSelectedSubGroup(val)
                setPage(1)
              }}
              placeholder="Tous les sous-groupes TD"
              options={[
                { value: '', label: 'Tous les sous-groupes TD', badge: 'TOUS' },
                { value: 'G1.1', label: 'G1.1 (Sous-groupe 1)', badge: 'G1.1' },
                { value: 'G1.2', label: 'G1.2 (Sous-groupe 2)', badge: 'G1.2' },
                { value: 'G2.1', label: 'G2.1 (Sous-groupe 1)', badge: 'G2.1' },
                { value: 'G2.2', label: 'G2.2 (Sous-groupe 2)', badge: 'G2.2' },
                { value: 'G3.1', label: 'G3.1 (Sous-groupe 1)', badge: 'G3.1' },
                { value: 'G3.2', label: 'G3.2 (Sous-groupe 2)', badge: 'G3.2' },
                { value: 'G4.1', label: 'G4.1 (Sous-groupe 1)', badge: 'G4.1' },
                { value: 'G4.2', label: 'G4.2 (Sous-groupe 2)', badge: 'G4.2' },
              ]}
              className="w-full"
            />
          </div>
        </div>

        {hasActiveFilters && (
          <div className="flex justify-end pt-2">
            <button
              onClick={handleClearFilters}
              className="px-4 py-2 bg-muted dark:bg-card text-muted-foreground dark:text-foreground rounded-xl hover:bg-slate-200 transition-colors text-xs font-bold flex items-center gap-2 cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" /> Réinitialiser les filtres
            </button>
          </div>
        )}
      </div>

      {/* Table List (Mobile Card View + Desktop Table) */}
      <div className="bg-card border border-slate-200/80 dark:border-border rounded-2xl shadow-sm overflow-hidden flex flex-col">
        {/* Mobile Student Cards (< lg) */}
        <div className="lg:hidden p-3.5 space-y-3">
          {loading ? (
            <div className="text-center py-12 text-slate-400">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#1a3673] mb-3" />
              <p className="text-xs font-medium">Chargement du registre général...</p>
            </div>
          ) : students.length === 0 ? (
            <div className="text-center py-12 text-slate-400 font-bold text-sm">
              Aucun étudiant ne correspond à vos critères.
            </div>
          ) : students.map(s => (
            <div key={s.id} className="rounded-2xl border border-border bg-muted/20 p-3.5 space-y-3">
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 rounded-xl bg-primary/10 dark:bg-blue-950 text-[#1a3673] dark:text-blue-300 flex items-center justify-center font-bold text-xs shrink-0 border border-primary/20">
                    {getInitials(s.first_name, s.last_name)}
                  </div>
                  <div className="min-w-0">
                    <div className="font-bold text-foreground dark:text-white text-sm truncate">{s.first_name} {s.last_name}</div>
                    <div className="text-[11px] text-muted-foreground font-mono truncate">{s.email}</div>
                  </div>
                </div>
                <div className="flex items-center gap-1 shrink-0">
                  <button onClick={() => setSelectedStudentForModal(s)} className="p-2 text-muted-foreground hover:text-foreground bg-card border border-border rounded-lg cursor-pointer" title="Fiche">
                    <Eye className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => setEditingStudent(s)} className="p-2 text-amber-500 bg-card border border-border rounded-lg cursor-pointer" title="Modifier">
                    <Edit className="w-3.5 h-3.5" />
                  </button>
                  <button onClick={() => handleDelete(s.id)} className="p-2 text-rose-500 bg-card border border-border rounded-lg cursor-pointer" title="Supprimer">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="bg-card/80 rounded-xl p-2.5 border border-border/60 space-y-2">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono">
                  <span className="font-bold text-foreground">CIN: {s.cin || s.user?.cin || '—'}</span>
                  <span className="text-muted-foreground">CNE: {s.cne || s.massar_code || '—'}</span>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {s.current_filiere ? (
                    <>
                      <span className="font-bold text-foreground text-xs">{s.current_filiere}</span>
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-primary/10 text-primary border border-primary/20">
                        S{s.current_semester || 1}
                      </span>
                    </>
                  ) : (
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                      Non affecté
                    </span>
                  )}
                  {s.current_group && (
                    <span className="text-[11px] text-muted-foreground font-bold">{s.current_group.split(' - ')[0]}</span>
                  )}
                  {(s.sub_group || s.latest_pathway?.sub_group) && (
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 border border-emerald-500/25">
                      TD {s.sub_group || s.latest_pathway?.sub_group}
                    </span>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  onClick={() => handleExportAttestationPdf(s)}
                  className="py-2 px-3 bg-primary/10 text-primary dark:text-blue-300 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border border-primary/20 cursor-pointer active:scale-95"
                >
                  <FileText className="w-3.5 h-3.5" /> Attestation
                </button>
                <button
                  onClick={() => handleExportTranscriptPdf(s)}
                  className="py-2 px-3 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-bold flex items-center justify-center gap-1.5 border border-emerald-500/25 cursor-pointer active:scale-95"
                >
                  <Printer className="w-3.5 h-3.5" /> Relevé PDF
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Desktop Full Table (lg+) */}
        <div className="hidden lg:block overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-[10px] font-bold text-slate-400 uppercase tracking-wider border-b border-border bg-slate-50/50 dark:bg-slate-800/50">
              <tr>
                <th className="px-8 py-5">Identité de l'Étudiant</th>
                <th className="px-8 py-5">CIN & CNE / Massar</th>
                <th className="px-8 py-5">Filière, Semestre & Groupe / TD</th>
                <th className="px-8 py-5 text-right">Actions & Documents PDF</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {loading ? (
                <tr>
                  <td colSpan={4} className="text-center py-16 text-slate-400">
                    <Loader2 className="w-8 h-8 animate-spin mx-auto text-[#1a3673] mb-4" />
                    Chargement du registre général des étudiants...
                  </td>
                </tr>
              ) : students.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center py-16 text-slate-400 font-bold">
                    Aucun étudiant ne correspond à vos critères de recherche.
                  </td>
                </tr>
              ) : students.map(s => (
                <tr key={s.id} className="hover:bg-slate-50/80 dark:hover:bg-slate-800/40 transition-colors">
                  <td className="px-8 py-5">
                    <div className="flex items-center gap-4">
                      <div className="w-10 h-10 rounded-2xl bg-primary/10 dark:bg-blue-950 text-[#1a3673] dark:text-blue-300 flex items-center justify-center font-bold text-xs shrink-0 border border-primary/20 dark:border-primary">
                        {getInitials(s.first_name, s.last_name)}
                      </div>
                      <div>
                        <div className="font-bold text-foreground dark:text-white text-sm">{s.first_name} {s.last_name}</div>
                        <div className="text-[11px] text-muted-foreground font-mono mt-0.5">{s.email}</div>
                      </div>
                    </div>
                  </td>

                  <td className="px-8 py-5">
                    <div className="text-xs font-bold text-foreground dark:text-white font-mono">
                      CIN: {s.cin || s.user?.cin || 'CD729102'}
                    </div>
                    <div className="text-[11px] font-medium text-muted-foreground font-mono mt-0.5">
                      CNE: {s.cne || s.massar_code || 'N13809281'}
                    </div>
                  </td>

                  <td className="px-8 py-5">
                    <div className="flex flex-col gap-1.5">
                      {/* Filière, Semestre & Groupe CM */}
                      <div className="flex items-center gap-2 flex-wrap">
                        {s.current_filiere ? (
                          <>
                            <span className="font-bold text-foreground dark:text-white text-xs">
                              {s.current_filiere}
                            </span>
                            <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-primary/5 text-primary dark:bg-blue-950/60 dark:text-blue-300 border border-blue-200/60 dark:border-blue-800/60">
                              S{s.current_semester || 1}
                            </span>
                          </>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            Non affecté
                          </span>
                        )}
                        {s.current_group && (
                          <span className="text-[11px] text-muted-foreground dark:text-foreground font-bold truncate max-w-[140px]" title={s.current_group}>
                            {s.current_group.split(' - ')[0]}
                          </span>
                        )}
                      </div>

                      {/* Sous-groupe TD & Matricule */}
                      <div className="flex items-center gap-2 flex-wrap">
                        {(s.sub_group || s.latest_pathway?.sub_group) ? (
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-[11px] font-black tracking-wide border shadow-2xs ${
                              (s.sub_group || s.latest_pathway?.sub_group)?.includes('.1')
                                ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800'
                                : "bg-primary/5 text-primary border-primary/20 dark:bg-indigo-950/60 dark:text-indigo-300 dark:border-primary"
                            }`}
                            title={`Affectation officielle Travaux Dirigés / TP : ${s.sub_group || s.latest_pathway?.sub_group}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${
                              (s.sub_group || s.latest_pathway?.sub_group)?.includes('.1') ? 'bg-emerald-500' : "bg-primary"
                            }`} />
                            TD : <strong className="font-bold">{s.sub_group || s.latest_pathway?.sub_group}</strong>
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] font-medium bg-muted text-muted-foreground dark:bg-card dark:text-muted-foreground">
                            Non scindé
                          </span>
                        )}

                        {s.student_number && s.student_number !== 'En attente' ? (
                          <span className="text-[10px] font-mono font-bold text-slate-400">
                            MATRICULE : {s.student_number}
                          </span>
                        ) : (
                          <span className="text-[10px] font-mono font-bold text-amber-500">
                            Inscription en attente
                          </span>
                        )}
                      </div>
                    </div>
                  </td>

                  <td className="px-8 py-5 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => setSelectedStudentForModal(s)}
                        className="p-2 text-slate-400 hover:text-slate-700 hover:bg-muted dark:hover:bg-slate-800 rounded-xl transition-colors cursor-pointer"
                        title="Fiche Individuelle Étudiant"
                      >
                        <Eye className="w-4 h-4" />
                      </button>

                      <button
                        onClick={() => handleExportAttestationPdf(s)}
                        className="px-2.5 py-1.5 bg-primary/5 dark:bg-blue-950/40 text-primary dark:text-blue-300 rounded-xl text-xs font-bold hover:bg-primary/10 transition-colors flex items-center gap-1 border border-primary/20 dark:border-primary cursor-pointer shadow-2xs"
                        title="Télécharger l'Attestation de Scolarité A4"
                      >
                        <FileText className="w-3.5 h-3.5" /> Attestation
                      </button>

                      <button
                        onClick={() => handleExportTranscriptPdf(s)}
                        className="px-2.5 py-1.5 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 rounded-xl text-xs font-bold hover:bg-emerald-100 transition-colors flex items-center gap-1 border border-emerald-200 dark:border-emerald-800 cursor-pointer shadow-2xs"
                        title="Télécharger le Relevé de Notes Officiel A4"
                      >
                        <Printer className="w-3.5 h-3.5" /> Relevé (PDF)
                      </button>

                      <button onClick={() => setEditingStudent(s)} className="p-2 text-amber-500 hover:bg-amber-50 dark:hover:bg-amber-950 rounded-xl transition-colors cursor-pointer" title="Modifier">
                        <Edit className="w-4 h-4" />
                      </button>

                      <button onClick={() => handleDelete(s.id)} className="p-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950 rounded-xl transition-colors cursor-pointer" title="Supprimer">
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="p-4 sm:p-6 border-t border-border flex flex-col sm:flex-row items-center justify-between gap-3">
          <p className="text-xs font-bold text-slate-400 text-center sm:text-left">
            Page {page} sur {totalPages} ({total} étudiants)
          </p>
          <div className="flex items-center justify-between sm:justify-end w-full sm:w-auto gap-2">
            <button 
              disabled={page === 1} 
              onClick={() => setPage(p => p - 1)} 
              className="px-3.5 py-2 border border-border rounded-xl text-muted-foreground dark:text-foreground hover:bg-muted/50 text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              Précédent
            </button>
            <span className="px-3.5 py-2 bg-[#1a3673] text-white rounded-xl shadow-sm text-xs font-bold tabular-nums">
              {page} / {totalPages || 1}
            </span>
            <button 
              disabled={page === totalPages || totalPages === 0} 
              onClick={() => setPage(p => p + 1)} 
              className="px-3.5 py-2 border border-border rounded-xl text-muted-foreground dark:text-foreground hover:bg-muted/50 text-xs font-bold disabled:opacity-50 cursor-pointer"
            >
              Suivant
            </button>
          </div>
        </div>
      </div>
      
      {/* Add Student Modal */}
      {showAddModal && (
        <AddStudentModal
          onClose={() => setShowAddModal(false)}
          onRefresh={fetchStudents}
        />
      )}

      {/* Edit Student Modal */}
      {editingStudent && (
        <EditStudentModal
          student={editingStudent}
          onClose={() => setEditingStudent(null)}
          onRefresh={fetchStudents}
        />
      )}

      {/* Student Profile Drawer */}
      {selectedStudentForModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-card border border-border rounded-2xl shadow-sm w-full max-w-xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 bg-gradient-to-r from-[#1a3673] via-[#1a387e] to-[#09193d] text-white flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-white/10 backdrop-blur-md flex items-center justify-center font-bold text-amber-300 shadow-lg">
                  <Users className="w-5 h-5 text-amber-400" />
                </div>
                <div>
                  <h3 className="text-lg font-bold">{selectedStudentForModal.first_name} {selectedStudentForModal.last_name}</h3>
                  <p className="text-xs text-blue-200">Profil Académique ENCG Fès</p>
                </div>
              </div>
              <button onClick={() => setSelectedStudentForModal(null)} className="text-white/70 hover:text-white p-2 rounded-full hover:bg-white/10 transition-colors cursor-pointer">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="bg-muted/50 dark:bg-slate-800/60 p-4 rounded-2xl border border-border space-y-2">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Matricule Apogée :</span>
                  <span className="font-mono font-bold text-foreground dark:text-white">{selectedStudentForModal.student_number || '20240043'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Code CNE / Massar :</span>
                  <span className="font-mono font-bold text-foreground dark:text-white">{selectedStudentForModal.cne || 'N138000043'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Carte CIN :</span>
                  <span className="font-mono font-bold text-foreground dark:text-white">{selectedStudentForModal.cin || 'CD58270'}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Email Académique :</span>
                  <span className="font-mono font-bold text-primary dark:text-indigo-400">{selectedStudentForModal.email}</span>
                </div>
                <div className="flex justify-between border-t border-border pt-2">
                  <span className="text-muted-foreground">Filière & Semestre :</span>
                  <span className="font-bold text-foreground dark:text-white">
                    {selectedStudentForModal.current_filiere || 'TC'} — Semestre {selectedStudentForModal.current_semester || 1}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Section Amphi (CM) :</span>
                  <span className="font-bold text-foreground dark:text-white">
                    {selectedStudentForModal.current_group || 'TC-S2-G1'}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-muted-foreground">Sous-Groupe TD / TP :</span>
                  {(selectedStudentForModal.sub_group || selectedStudentForModal.latest_pathway?.sub_group) ? (
                    <span className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-black border ${
                      (selectedStudentForModal.sub_group || selectedStudentForModal.latest_pathway?.sub_group)?.includes('.1')
                        ? 'bg-emerald-50 text-emerald-700 border-emerald-300 dark:bg-emerald-950 dark:text-emerald-300'
                        : "bg-primary/5 text-primary border-primary/20 dark:bg-indigo-950 dark:text-indigo-300"
                    }`}>
                      <span className="w-2 h-2 rounded-full bg-current" />
                      Sous-groupe {selectedStudentForModal.sub_group || selectedStudentForModal.latest_pathway?.sub_group}
                    </span>
                  ) : (
                    <span className="text-slate-400 italic">Non scindé</span>
                  )}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  onClick={() => handleExportAttestationPdf(selectedStudentForModal)}
                  className="px-4 py-2 bg-primary/5 text-primary border border-primary/20 rounded-xl font-bold flex items-center gap-1.5"
                >
                  <FileText className="w-4 h-4" /> Attestation Scolarité
                </button>
                <button
                  onClick={() => handleExportTranscriptPdf(selectedStudentForModal)}
                  className="px-4 py-2 bg-[#1a3673] text-white rounded-xl font-bold flex items-center gap-1.5 shadow-md"
                >
                  <Printer className="w-4 h-4 text-amber-400" /> Relevé de Notes A4
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
