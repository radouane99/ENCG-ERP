export function normalizeRole(role: string): string {
  return role.toLowerCase().replace(/_/g, '-').trim()
}

export const ADMIN_ROLES = [
  'super-admin',
  'super_admin',
  'admin',
  'institution-admin',
  'institution_admin',
  'director',
]

export const SCOLARITE_ROLES = [
  ...ADMIN_ROLES,
  'scolarite',
  'pedagogy-officer',
  'pedagogy_officer',
]

export const ACADEMIC_ROLES = [
  ...SCOLARITE_ROLES,
  'department-head',
  'filiere-head',
]

export const TEACHING_ROLES = [...ACADEMIC_ROLES, 'professor', 'vacataire']
export const HR_ROLES = [...ADMIN_ROLES, 'hr-officer']
export const HR_AND_ACADEMIC_ROLES = [...ACADEMIC_ROLES, 'hr-officer']
export const CLUB_COMMUNICATION_ROLES = [...ADMIN_ROLES, 'communication-clubs']
export const STAFF_ROLES = [...TEACHING_ROLES, 'finance-officer', 'hr-officer', 'library-manager', 'discipline-committee', 'communication-clubs']

export type DashboardVariant =
  | 'admin'
  | 'director'
  | 'scolarite'
  | 'department-head'
  | 'hr-officer'
  | 'library-manager'
  | 'discipline-committee'
  | 'communication-clubs'
  | 'professor'
  | 'student'
  | 'candidate'

export function resolveDashboardVariant(
  rawRoles: Array<string | { name?: string }> | undefined,
  options?: { activeRole?: string | null; admissionPending?: boolean }
): DashboardVariant {
  const roles = (rawRoles ?? [])
    .map((r) => normalizeRole(typeof r === 'string' ? r : r?.name || ''))
    .filter(Boolean)

  const active = options?.activeRole ? normalizeRole(options.activeRole) : null
  const effective = active && roles.includes(active) ? [active] : roles

  const hasAny = (allowed: string[]) => effective.some((r) => allowed.includes(r))

  if (hasAny(['super-admin', 'admin', 'institution-admin'])) return 'admin'
  if (hasAny(['director', 'directeur'])) return 'director'
  if (hasAny(['hr-officer'])) return 'hr-officer'
  if (hasAny(['scolarite', 'pedagogy-officer'])) return 'scolarite'
  if (hasAny(['department-head', 'filiere-head'])) return 'department-head'
  if (hasAny(['professor', 'professeur', 'vacataire'])) return 'professor'
  if (hasAny(['library-manager'])) return 'library-manager'
  if (hasAny(['discipline-committee'])) return 'discipline-committee'
  if (hasAny(['communication-clubs'])) return 'communication-clubs'
  if (!options?.admissionPending && hasAny(['student', 'etudiant'])) return 'student'

  return 'candidate'
}

export function userCanAccessRoles(userRoles: string[] | undefined, requiredRoles: string[]): boolean {
  const requestedRoles = requiredRoles.map(normalizeRole)
  const currentRoles = (userRoles ?? []).map(normalizeRole)
  const adminAliases = new Set(ADMIN_ROLES.map(normalizeRole))

  return requestedRoles.some((role) => {
    if (currentRoles.includes(role)) {
      return true
    }
    if (adminAliases.has(role)) {
      return currentRoles.some((userRole) => adminAliases.has(userRole))
    }
    return false
  })
}
