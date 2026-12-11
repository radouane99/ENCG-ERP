import { describe, it, expect } from 'vitest'
import {
  ADMIN_ROLES,
  ACADEMIC_ROLES,
  SCOLARITE_ROLES,
  HR_ROLES,
  HR_AND_ACADEMIC_ROLES,
  TEACHING_ROLES,
  userCanAccessRoles,
  resolveDashboardVariant,
} from '@shared/lib/routeAccess'

describe('routeAccess — ProtectedRoute RBAC', () => {
  it('blocks a student from admin routes', () => {
    expect(userCanAccessRoles(['student'], ADMIN_ROLES)).toBe(false)
  })

  it('allows an admin alias on admin routes', () => {
    expect(userCanAccessRoles(['institution_admin'], ADMIN_ROLES)).toBe(true)
  })

  it('allows a professor on teaching routes but not admin-only', () => {
    expect(userCanAccessRoles(['professor'], TEACHING_ROLES)).toBe(true)
    expect(userCanAccessRoles(['professor'], ADMIN_ROLES)).toBe(false)
  })

  it('allows scolarite and department-head on academic routes while blocking vacataires and students', () => {
    expect(userCanAccessRoles(['scolarite'], ACADEMIC_ROLES)).toBe(true)
    expect(userCanAccessRoles(['scolarite'], SCOLARITE_ROLES)).toBe(true)
    expect(userCanAccessRoles(['department-head'], ACADEMIC_ROLES)).toBe(true)
    expect(userCanAccessRoles(['vacataire'], ACADEMIC_ROLES)).toBe(false)
    expect(userCanAccessRoles(['student'], ACADEMIC_ROLES)).toBe(false)
  })

  it('allows hr-officer on HR and shared HR/Academic routes while blocking admin-only', () => {
    expect(userCanAccessRoles(['hr-officer'], HR_ROLES)).toBe(true)
    expect(userCanAccessRoles(['hr-officer'], HR_AND_ACADEMIC_ROLES)).toBe(true)
    expect(userCanAccessRoles(['hr-officer'], ADMIN_ROLES)).toBe(false)
  })

  it('resolves dedicated dashboards for intermediate staff roles instead of falling back to candidate', () => {
    expect(resolveDashboardVariant(['scolarite'])).toBe('scolarite')
    expect(resolveDashboardVariant(['department-head'])).toBe('department-head')
    expect(resolveDashboardVariant(['filiere-head'])).toBe('department-head')
    expect(resolveDashboardVariant(['hr-officer'])).toBe('hr-officer')
    expect(resolveDashboardVariant(['library-manager'])).toBe('library-manager')
    expect(resolveDashboardVariant(['discipline-committee'])).toBe('discipline-committee')
    expect(resolveDashboardVariant(['student'], { admissionPending: true })).toBe('candidate')
    expect(resolveDashboardVariant(['student'], { admissionPending: false })).toBe('student')
    expect(resolveDashboardVariant(['professor', 'department-head'], { activeRole: 'department-head' })).toBe('department-head')
    expect(resolveDashboardVariant(['professor', 'department-head'], { activeRole: 'professor' })).toBe('professor')
  })
})
