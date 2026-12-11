import { describe, it, expect } from 'vitest'
import {
  computeMinExamForTarget,
  simulateLmdSemester,
  type SimulatedModule,
} from '../lmdSimulator'

describe('lmdSimulator — Moroccan LMD & ENCG Compensation Rules', () => {
  it('validates all modules directly (V) when each module is >= 10', () => {
    const mods: SimulatedModule[] = [
      { id: '1', code: 'M1', name: 'Comptabilité Générale', coefficient: 1, ccWeight: 0.4, ccGrade: 14, examGrade: 12 },
      { id: '2', code: 'M2', name: 'Management Stratégique', coefficient: 1, ccWeight: 0.4, ccGrade: 11, examGrade: 15 },
    ]
    const res = simulateLmdSemester(mods)
    expect(res.semesterStatus).toBe('VALIDE')
    expect(res.validatedCount).toBe(2)
    expect(res.compensatedCount).toBe(0)
    expect(res.retakeCount).toBe(0)
    expect(res.mention).toBe('Assez Bien')
  })

  it('validates by compensation (VC) when semester avg >= 10 and no module < 6.0', () => {
    const mods: SimulatedModule[] = [
      { id: '1', code: 'M1', name: 'Analyse Financière', coefficient: 1, ccWeight: 0.4, ccGrade: 15, examGrade: 15 },
      { id: '2', code: 'M2', name: 'Statistiques Appliquées', coefficient: 1, ccWeight: 0.4, ccGrade: 8, examGrade: 7 },
    ]
    const res = simulateLmdSemester(mods)
    expect(res.semesterAverage).toBeGreaterThanOrEqual(10)
    expect(res.semesterStatus).toBe('VALIDE_COMPENSATION')
    expect(res.modules[1].status).toBe('VC')
    expect(res.retakeCount).toBe(0)
  })

  it('blocks compensation and forces Rattrapage (RAT) when any module is below 6.0 eliminatory threshold', () => {
    const mods: SimulatedModule[] = [
      { id: '1', code: 'M1', name: 'Contrôle de Gestion', coefficient: 1, ccWeight: 0.4, ccGrade: 18, examGrade: 18 },
      { id: '2', code: 'M2', name: 'Fiscalité Marocaine', coefficient: 1, ccWeight: 0.4, ccGrade: 5, examGrade: 5.5 },
    ]
    const res = simulateLmdSemester(mods)
    expect(res.semesterAverage).toBeGreaterThanOrEqual(10)
    expect(res.semesterStatus).toBe('RATTRAPAGE')
    expect(res.eliminatoryCount).toBe(1)
    expect(res.modules[1].status).toBe('RAT')
    expect(res.modules[1].eliminatory).toBe(true)
  })

  it('computes minimum required exam grade to reach 10/20', () => {
    expect(computeMinExamForTarget(10, 0.4, 10)).toBe(10)
    expect(computeMinExamForTarget(16, 0.4, 10)).toBe(6)
    expect(computeMinExamForTarget(0, 0.5, 10)).toBe(20)
    expect(computeMinExamForTarget(0, 0.6, 10)).toBeNull()
  })
})
