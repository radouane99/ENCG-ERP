import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  Award,
  Calculator,
  CheckCircle2,
  Info,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react'
import api from '@shared/lib/api'
import { KhatamStar, ZelligeCornerWatermark, ZelligeFrieze } from '@shared/components/layout/FassiZelligeMotifs'
import {
  LMD_ELIMINATORY_THRESHOLD,
  LMD_VALIDATION_THRESHOLD,
  simulateLmdSemester,
  type SimulatedModule,
} from '../model/lmdSimulator'

const DEFAULT_MODULES: SimulatedModule[] = [
  { id: 'm-1', code: 'M101', name: 'Comptabilité & Analyse Financière', coefficient: 1, ccWeight: 0.4, ccGrade: 13.5, examGrade: 12 },
  { id: 'm-2', code: 'M102', name: 'Management Stratégique & Organisations', coefficient: 1, ccWeight: 0.4, ccGrade: 14, examGrade: 13 },
  { id: 'm-3', code: 'M103', name: 'Marketing Fondamental & Études de Marché', coefficient: 1, ccWeight: 0.4, ccGrade: 11.5, examGrade: 9.5 },
  { id: 'm-4', code: 'M104', name: 'Statistiques & Probabilités Appliquées', coefficient: 1, ccWeight: 0.4, ccGrade: 8.5, examGrade: 8 },
  { id: 'm-5', code: 'M105', name: 'Droit des Affaires & Fiscalité Marocaine', coefficient: 1, ccWeight: 0.4, ccGrade: 12, examGrade: 11 },
  { id: 'm-6', code: 'M106', name: 'Langues & Communication Professionnelle', coefficient: 1, ccWeight: 0.5, ccGrade: 15, examGrade: 14 },
]

export default function StudentLmdSimulatorPage() {
  const [modules, setModules] = useState<SimulatedModule[]>(DEFAULT_MODULES)
  const [loadedFromApi, setLoadedFromApi] = useState(false)

  const { data: gradesPayload } = useQuery({
    queryKey: ['student-grades-for-lmd-simulator'],
    queryFn: async () => {
      const res = await api.get('/student-portal/grades')
      return res.data
    },
    staleTime: 60000,
  })

  useEffect(() => {
    if (loadedFromApi || !gradesPayload) return
    const rawList: any[] = Array.isArray(gradesPayload?.modules)
      ? gradesPayload.modules
      : Array.isArray(gradesPayload?.data?.modules)
      ? gradesPayload.data.modules
      : Array.isArray(gradesPayload?.data)
      ? gradesPayload.data
      : []

    if (rawList.length > 0) {
      const mapped: SimulatedModule[] = rawList.slice(0, 12).map((m: any, idx: number) => ({
        id: String(m.id ?? m.module_id ?? idx + 1),
        code: m.code || m.module_code || `M${idx + 1}`,
        name: m.name || m.module_name || m.title || `Module ${idx + 1}`,
        coefficient: Number(m.coefficient ?? 1) || 1,
        ccWeight: 0.4,
        ccGrade: Number(m.cc_grade ?? m.cc ?? m.average ?? 12) || 12,
        examGrade: Number(m.exam_grade ?? m.exam ?? m.average ?? 10) || 10,
      }))
      setModules(mapped)
      setLoadedFromApi(true)
    }
  }, [gradesPayload, loadedFromApi])

  const result = useMemo(() => simulateLmdSemester(modules), [modules])

  const updateModule = (id: string, patch: Partial<SimulatedModule>) => {
    setModules((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)))
  }

  const addModule = () => {
    const nextIdx = modules.length + 1
    setModules((prev) => [
      ...prev,
      {
        id: `custom-${Date.now()}`,
        code: `M${100 + nextIdx}`,
        name: `Nouveau Module ${nextIdx}`,
        coefficient: 1,
        ccWeight: 0.4,
        ccGrade: 12,
        examGrade: 10,
      },
    ])
  }

  const removeModule = (id: string) => {
    setModules((prev) => prev.filter((m) => m.id !== id))
  }

  const resetDefaults = () => {
    setModules(DEFAULT_MODULES)
  }

  return (
    <div className="space-y-6 pb-12">
      {/* Banner */}
      <div className="relative overflow-hidden rounded-2xl erp-page-banner !border-t-0">
        <ZelligeFrieze height={5} className="relative z-20" />
        <ZelligeCornerWatermark side="end" inverted />
        <div className="relative z-10 p-6 sm:p-7 flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[10px] font-semibold uppercase tracking-[0.09em] bg-white/10 text-[#DFA642] border border-white/15">
              <KhatamStar size={11} className="text-[#DFA642]" />
              Règlement LMD · ENCG Fès (USMBA)
            </div>
            <h1 className="erp-page-title text-white">
              Simulateur de Validation & Compensation LMD
            </h1>
            <p className="text-xs sm:text-sm text-white/80 max-w-2xl">
              Simulez vos notes de contrôle continu et d'examen final pour anticiper votre moyenne semestrielle, les compensations (VC) et les notes minimales requises.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={resetDefaults}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/20 text-white border border-white/15 text-xs font-semibold transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Réinitialiser
            </button>
            <Link
              to="/student/grades"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#DFA642] hover:bg-[#e8b454] text-[#0B1F3F] text-xs font-semibold transition-colors"
            >
              Voir mes notes officielles →
            </Link>
          </div>
        </div>
      </div>

      {/* Live Verdict KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-card erp-surface rounded-xl p-5 border border-border border-t-[3px] border-t-[#133A72]">
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground block">Moyenne Simulée</span>
          <div className="text-3xl font-bold text-foreground tabular-nums mt-1.5">
            {result.semesterAverage.toFixed(2)}
            <span className="text-base font-medium text-muted-foreground">/20</span>
          </div>
          <span className="inline-flex items-center gap-1 mt-2 text-xs font-semibold text-primary">
            <Award className="w-3.5 h-3.5 text-[#C88A1B]" /> {result.mention}
          </span>
        </div>

        <div
          className={`bg-card erp-surface rounded-xl p-5 border border-border border-t-[3px] ${
            result.semesterStatus === 'RATTRAPAGE' ? 'border-t-[#A31F24]' : 'border-t-[#2A7B76]'
          }`}
        >
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground block">Décision du Jury (Simulée)</span>
          <div
            className={`text-lg font-bold mt-2 flex items-center gap-2 ${
              result.semesterStatus === 'RATTRAPAGE'
                ? 'text-[#A31F24] dark:text-[#E57376]'
                : 'text-[#1F615D] dark:text-[#66C7C1]'
            }`}
          >
            {result.semesterStatus === 'RATTRAPAGE' ? (
              <AlertTriangle className="w-5 h-5 shrink-0" />
            ) : (
              <CheckCircle2 className="w-5 h-5 shrink-0" />
            )}
            <span>
              {result.semesterStatus === 'VALIDE'
                ? 'Semestre Validé (V)'
                : result.semesterStatus === 'VALIDE_COMPENSATION'
                ? 'Validé par Compensation (VC)'
                : 'Rattrapage Requis (RAT)'}
            </span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-1.5">
            Seuil validation ≥ {LMD_VALIDATION_THRESHOLD}/20 · Éliminatoire &lt; {LMD_ELIMINATORY_THRESHOLD}/20
          </p>
        </div>

        <div className="bg-card erp-surface rounded-xl p-5 border border-border border-t-[3px] border-t-[#2A7B76]">
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground block">Modules Validés / Compensés</span>
          <div className="text-3xl font-bold text-[#1F615D] dark:text-[#66C7C1] tabular-nums mt-1.5">
            {result.validatedCount + result.compensatedCount}
            <span className="text-base font-medium text-muted-foreground">/{result.modules.length}</span>
          </div>
          <p className="text-[11px] text-muted-foreground mt-1.5 tabular-nums">
            {result.validatedCount} directs (V) · {result.compensatedCount} compensés (VC)
          </p>
        </div>

        <div className="bg-card erp-surface rounded-xl p-5 border border-border border-t-[3px] border-t-[#C88A1B]">
          <span className="text-[11px] font-semibold uppercase tracking-[0.06em] text-muted-foreground block">Modules en Rattrapage</span>
          <div
            className={`text-3xl font-bold tabular-nums mt-1.5 ${
              result.retakeCount > 0 ? 'text-[#A31F24] dark:text-[#E57376]' : 'text-[#1F615D] dark:text-[#66C7C1]'
            }`}
          >
            {result.retakeCount}
          </div>
          <p className="text-[11px] text-muted-foreground mt-1.5 tabular-nums">
            Dont {result.eliminatoryCount} note(s) éliminatoire(s) (&lt; 6/20)
          </p>
        </div>
      </div>

      {/* Interactive Modules Editor */}
      <div className="bg-card erp-surface rounded-2xl border border-border p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3.5 border-b border-border/80">
          <div className="flex items-center gap-2.5">
            <Calculator className="w-5 h-5 text-primary" />
            <div>
              <h2 className="text-base sm:text-lg font-bold text-foreground" style={{ fontFamily: 'var(--font-academic)' }}>
                Simulation par Module (CC & Examen Final)
              </h2>
              <p className="text-xs text-muted-foreground">
                Ajustez vos notes de contrôle continu et d'examen pour connaître la note minimale requise afin d'éviter le rattrapage.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={addModule}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-primary text-primary-foreground hover:bg-secondary text-xs font-semibold transition-colors cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#DFA642]" />
            Ajouter un module
          </button>
        </div>

        <div className="space-y-3">
          {result.modules.map((mod) => (
            <div
              key={mod.id}
              className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-center p-4 rounded-xl bg-muted/30 border border-border"
            >
              {/* Module Name */}
              <div className="lg:col-span-4 space-y-1">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded bg-primary/10 text-primary font-mono text-[10px] font-semibold">
                    {mod.code}
                  </span>
                  <input
                    type="text"
                    value={mod.name}
                    onChange={(e) => updateModule(mod.id, { name: e.target.value })}
                    className="flex-1 text-xs sm:text-sm font-semibold text-foreground bg-transparent border-b border-transparent focus:border-primary focus:outline-none"
                  />
                </div>
                <p className="text-[11px] text-muted-foreground tabular-nums">
                  {mod.minExamForDirectValidation === null
                    ? 'Validation directe ≥ 10/20 impossible sans rattrapage'
                    : `Note min. à l’examen pour valider (10/20) : ${mod.minExamForDirectValidation.toFixed(2)}/20`}
                </p>
              </div>

              {/* CC Grade */}
              <div className="lg:col-span-2">
                <label className="block text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground mb-1">
                  Note CC ({Math.round(mod.ccWeight * 100)}%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={20}
                  step={0.25}
                  value={mod.ccGrade}
                  onChange={(e) => updateModule(mod.id, { ccGrade: Math.max(0, Math.min(20, Number(e.target.value))) })}
                  className="w-full h-9 px-2.5 rounded-lg border border-border bg-card text-sm font-semibold tabular-nums"
                />
              </div>

              {/* Exam Grade */}
              <div className="lg:col-span-2">
                <label className="block text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground mb-1">
                  Examen ({Math.round((1 - mod.ccWeight) * 100)}%)
                </label>
                <input
                  type="number"
                  min={0}
                  max={20}
                  step={0.25}
                  value={mod.examGrade}
                  onChange={(e) => updateModule(mod.id, { examGrade: Math.max(0, Math.min(20, Number(e.target.value))) })}
                  className="w-full h-9 px-2.5 rounded-lg border border-border bg-card text-sm font-semibold tabular-nums"
                />
              </div>

              {/* Coefficient */}
              <div className="lg:col-span-1">
                <label className="block text-[10px] font-semibold uppercase tracking-[0.06em] text-muted-foreground mb-1">
                  Coeff.
                </label>
                <input
                  type="number"
                  min={0.5}
                  max={5}
                  step={0.5}
                  value={mod.coefficient}
                  onChange={(e) => updateModule(mod.id, { coefficient: Math.max(0.5, Number(e.target.value) || 1) })}
                  className="w-full h-9 px-2 rounded-lg border border-border bg-card text-sm font-semibold tabular-nums"
                />
              </div>

              {/* Final Grade & Status */}
              <div className="lg:col-span-3 flex items-center justify-between lg:justify-end gap-3">
                <div className="text-end">
                  <div className="text-lg font-bold text-foreground tabular-nums">{mod.finalGrade.toFixed(2)}/20</div>
                  <span
                    className={`inline-block px-2 py-0.5 rounded text-[10px] font-semibold uppercase tracking-[0.06em] border ${
                      mod.status === 'V'
                        ? 'bg-[#2A7B76]/12 text-[#1F615D] border-[#2A7B76]/30 dark:text-[#66C7C1]'
                        : mod.status === 'VC'
                        ? 'bg-[#C88A1B]/12 text-[#9A670E] border-[#C88A1B]/30 dark:text-[#DFA642]'
                        : 'bg-[#A31F24]/10 text-[#A31F24] border-[#A31F24]/25 dark:text-[#E57376]'
                    }`}
                  >
                    {mod.status === 'V'
                      ? 'V · Validé'
                      : mod.status === 'VC'
                      ? 'VC · Compensé'
                      : mod.eliminatory
                      ? 'RAT · Éliminatoire (<6)'
                      : 'RAT · Rattrapage'}
                  </span>
                </div>

                {modules.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeModule(mod.id)}
                    aria-label={`Supprimer ${mod.name}`}
                    className="p-2 rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>

        {/* Legal LMD Rule Note */}
        <div className="flex items-start gap-2.5 p-3.5 rounded-xl bg-muted/45 border border-border text-xs text-muted-foreground leading-relaxed">
          <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
          <p>
            <strong className="text-foreground">Rappel réglementaire ENCG Fès (CNPN / LMD) :</strong> un module est validé directement à partir de <strong className="text-foreground">10,00/20</strong>. La compensation semestrielle (<strong className="text-foreground">VC</strong>) s'applique si la moyenne générale du semestre est supérieure ou égale à 10,00/20 et qu'aucun module ne présente une note éliminatoire strictement inférieure à <strong className="text-foreground">6,00/20</strong>. Ce simulateur est indicatif et ne se substitue pas au PV officiel de délibération.
          </p>
        </div>
      </div>
    </div>
  )
}
