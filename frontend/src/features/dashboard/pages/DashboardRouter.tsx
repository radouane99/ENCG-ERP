import React, { Suspense, lazy } from 'react'
import { useAuthStore } from '@/stores/authStore'
import LoadingScreen from '@shared/components/ui/LoadingScreen'
import { resolveDashboardVariant } from '@shared/lib/routeAccess'

const AdminDashboard = lazy(() => import('./AdminDashboard'))
const ExecutiveDashboard = lazy(() => import('./ExecutiveDashboard'))
const ScolariteDashboard = lazy(() => import('./ScolariteDashboard'))
const DepartmentHeadDashboard = lazy(() => import('./DepartmentHeadDashboard'))
const HrOfficerDashboard = lazy(() => import('./HrOfficerDashboard'))
const StudentDashboard = lazy(() => import('./StudentDashboard'))
const ProfessorDashboard = lazy(() => import('@features/professor-portal/pages/ProfessorDashboard'))
const AdminLibraryPage = lazy(() => import('@features/admin/pages/AdminLibraryPage'))
const DisciplinePage = lazy(() => import('@features/discipline/pages/DisciplinePage'))
const AdminClubCommunicationHubPage = lazy(() => import('@features/admin/pages/AdminClubCommunicationHubPage'))
const CandidateDossierPortal = lazy(() => import('@features/public/components/CandidateDossierPortal'))

const DashboardRouter: React.FC = () => {
  const { user, activeRole } = useAuthStore()

  if (!user) return <LoadingScreen />

  const variant = resolveDashboardVariant(user.roles, {
    activeRole,
    admissionPending: user.admission_pending,
  })

  return (
    <Suspense fallback={<LoadingScreen />}>
      {variant === 'admin' ? (
        <AdminDashboard />
      ) : variant === 'director' ? (
        <ExecutiveDashboard />
      ) : variant === 'scolarite' ? (
        <ScolariteDashboard />
      ) : variant === 'department-head' ? (
        <DepartmentHeadDashboard />
      ) : variant === 'hr-officer' ? (
        <HrOfficerDashboard />
      ) : variant === 'library-manager' ? (
        <AdminLibraryPage />
      ) : variant === 'discipline-committee' ? (
        <DisciplinePage />
      ) : variant === 'communication-clubs' ? (
        <AdminClubCommunicationHubPage />
      ) : variant === 'professor' ? (
        <ProfessorDashboard />
      ) : variant === 'student' ? (
        <StudentDashboard />
      ) : (
        <CandidateDossierPortal />
      )}
    </Suspense>
  )
}

export default DashboardRouter
