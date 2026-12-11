// Canonical Moroccan LMD thresholds mirroring App\Domain\Deliberation\LmdRules
export const LMD_ELIMINATORY_THRESHOLD = 6.0
export const LMD_VALIDATION_THRESHOLD = 10.0

export interface SimulatedModule {
  id: string
  code: string
  name: string
  coefficient: number
  ccWeight: number // e.g. 0.4 (40%)
  ccGrade: number // 0..20
  examGrade: number // 0..20
}

export type ModuleLmdStatus = 'V' | 'VC' | 'RAT'

export interface EvaluatedModule extends SimulatedModule {
  finalGrade: number
  status: ModuleLmdStatus
  eliminatory: boolean
  minExamForDirectValidation: number | null // null if > 20 (impossible without rattrapage)
}

export interface SemesterSimulationResult {
  modules: EvaluatedModule[]
  semesterAverage: number
  semesterStatus: 'VALIDE' | 'VALIDE_COMPENSATION' | 'RATTRAPAGE'
  mention: string
  validatedCount: number
  compensatedCount: number
  retakeCount: number
  eliminatoryCount: number
}

function clampGrade(n: number): number {
  if (Number.isNaN(n)) return 0
  return Math.max(0, Math.min(20, Math.round(n * 100) / 100))
}

export function computeModuleFinalGrade(mod: Pick<SimulatedModule, 'ccWeight' | 'ccGrade' | 'examGrade'>): number {
  const ccW = Math.max(0, Math.min(1, mod.ccWeight))
  const examW = 1 - ccW
  return Math.round((clampGrade(mod.ccGrade) * ccW + clampGrade(mod.examGrade) * examW) * 100) / 100
}

export function computeMinExamForTarget(ccGrade: number, ccWeight: number, target = LMD_VALIDATION_THRESHOLD): number | null {
  const ccW = Math.max(0, Math.min(1, ccWeight))
  const examW = 1 - ccW
  if (examW <= 0) return ccGrade >= target ? 0 : null
  const required = (target - clampGrade(ccGrade) * ccW) / examW
  if (required > 20) return null
  return Math.max(0, Math.round(required * 100) / 100)
}

export function getMentionLabel(avg: number, passed: boolean): string {
  if (!passed) return 'Ajourné / Rattrapage'
  if (avg >= 16) return 'Très Bien'
  if (avg >= 14) return 'Bien'
  if (avg >= 12) return 'Assez Bien'
  return 'Passable'
}

export function simulateLmdSemester(modules: SimulatedModule[]): SemesterSimulationResult {
  if (modules.length === 0) {
    return {
      modules: [],
      semesterAverage: 0,
      semesterStatus: 'RATTRAPAGE',
      mention: 'Ajourné / Rattrapage',
      validatedCount: 0,
      compensatedCount: 0,
      retakeCount: 0,
      eliminatoryCount: 0,
    }
  }

  const withFinals = modules.map((mod) => ({
    ...mod,
    finalGrade: computeModuleFinalGrade(mod),
  }))

  const totalCoeff = withFinals.reduce((acc, m) => acc + Math.max(0.5, m.coefficient || 1), 0)
  const weightedSum = withFinals.reduce((acc, m) => acc + m.finalGrade * Math.max(0.5, m.coefficient || 1), 0)
  const semesterAverage = Math.round((weightedSum / totalCoeff) * 100) / 100

  const hasEliminatory = withFinals.some((m) => m.finalGrade < LMD_ELIMINATORY_THRESHOLD)
  const canCompensate = semesterAverage >= LMD_VALIDATION_THRESHOLD && !hasEliminatory

  const evaluated: EvaluatedModule[] = withFinals.map((m) => {
    const eliminatory = m.finalGrade < LMD_ELIMINATORY_THRESHOLD
    let status: ModuleLmdStatus = 'RAT'
    if (m.finalGrade >= LMD_VALIDATION_THRESHOLD) {
      status = 'V'
    } else if (canCompensate && !eliminatory) {
      status = 'VC'
    } else {
      status = 'RAT'
    }

    return {
      ...m,
      status,
      eliminatory,
      minExamForDirectValidation: computeMinExamForTarget(m.ccGrade, m.ccWeight, LMD_VALIDATION_THRESHOLD),
    }
  })

  const validatedCount = evaluated.filter((m) => m.status === 'V').length
  const compensatedCount = evaluated.filter((m) => m.status === 'VC').length
  const retakeCount = evaluated.filter((m) => m.status === 'RAT').length
  const eliminatoryCount = evaluated.filter((m) => m.eliminatory).length

  const semesterStatus: SemesterSimulationResult['semesterStatus'] =
    retakeCount === 0
      ? compensatedCount > 0
        ? 'VALIDE_COMPENSATION'
        : 'VALIDE'
      : 'RATTRAPAGE'

  return {
    modules: evaluated,
    semesterAverage,
    semesterStatus,
    mention: getMentionLabel(semesterAverage, semesterStatus !== 'RATTRAPAGE'),
    validatedCount,
    compensatedCount,
    retakeCount,
    eliminatoryCount,
  }
}
