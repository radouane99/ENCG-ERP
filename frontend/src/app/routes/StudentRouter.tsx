import { Routes, Route } from 'react-router-dom'
import { lazy } from 'react'

const StudentDashboard = lazy(() => import('@features/dashboard/pages/StudentDashboard'))
const StudentTodayPage = lazy(() => import('@features/students/pages/StudentTodayPage'))
const StudentGrades = lazy(() => import('@features/students/pages/StudentGrades'))
const StudentExams = lazy(() => import('@features/students/pages/StudentExams'))
const StudentConvocations = lazy(() => import('@features/exams/ui/pages/StudentConvocationsPage'))
const StudentMobility = lazy(() => import('@features/students/pages/StudentMobility'))
const ConvocationPDFView = lazy(() => import('@features/students/pages/ConvocationPDFView'))
const StudentInternships = lazy(() => import('@features/internships/ui/pages/StudentInternshipsPage'))
const StudentEvaluations = lazy(() => import('@features/students/pages/StudentEvaluations'))
const StudentSchedule = lazy(() => import('@features/students/pages/StudentSchedule'))
const TicketsPage = lazy(() => import('@features/support/pages/TicketsPage'))
const StudentPortfolio = lazy(() => import('@features/students/pages/StudentPortfolio'))
const StudentProjectsMarket = lazy(() => import('@features/students/pages/StudentProjectsMarket'))
const StudentClubsHub = lazy(() => import('@features/students/pages/StudentClubsHub'))
const StudentDigitalLibrary = lazy(() => import('@features/students/pages/StudentDigitalLibrary'))
const StudentGamification = lazy(() => import('@features/students/pages/StudentGamification'))
const StudentAbsencesPage = lazy(() => import('@features/absences/ui/pages/StudentAbsencesPage'))
const StudentGuichetPage = lazy(() => import('@features/students/pages/StudentGuichetPage'))
const StudentAiTutorPage = lazy(() => import('@features/students/pages/StudentAiTutorPage'))
const StudentReinscriptionPage = lazy(() => import('@features/students/pages/StudentReinscriptionPage'))
const DigitalCardPage = lazy(() => import('@features/students/pages/DigitalCardPage'))
const StudentOrientationAdvisorPage = lazy(() => import('@features/academic/pages/StudentOrientationAdvisorPage'))
const StudentSpecialtyOrientationPage = lazy(() => import('@features/students/pages/StudentSpecialtyOrientationPage'))
const StudentLmdSimulatorPage = lazy(() => import('@features/students/pages/StudentLmdSimulatorPage'))
const StudentCareersPage = lazy(() => import('@features/students/pages/StudentCareersPage'))
const ClassroomPage = lazy(() => import('@features/classroom/pages/ClassroomPage'))
const ClassroomShowPage = lazy(() => import('@features/classroom/pages/ClassroomShowPage'))

export default function StudentRouter() {
  return (
    <Routes>
      <Route path="dashboard" element={<StudentDashboard />} />
      <Route path="today" element={<StudentTodayPage />} />
      <Route path="card" element={<DigitalCardPage />} />
      <Route path="grades" element={<StudentGrades />} />
      <Route path="lmd-simulator" element={<StudentLmdSimulatorPage />} />
      <Route path="careers" element={<StudentCareersPage />} />
      <Route path="specialty-choices" element={<StudentSpecialtyOrientationPage />} />
      <Route path="specialty-wishes" element={<StudentSpecialtyOrientationPage />} />
      <Route path="orientation" element={<StudentOrientationAdvisorPage />} />
      <Route path="path-advisor" element={<StudentOrientationAdvisorPage />} />
      <Route path="reinscription" element={<StudentReinscriptionPage />} />
      <Route path="re-inscription" element={<StudentReinscriptionPage />} />
      <Route path="exams" element={<StudentExams />} />
      <Route path="convocations" element={<StudentConvocations />} />
      <Route path="mobility" element={<StudentMobility />} />
      <Route path="convocations/:id/download" element={<ConvocationPDFView />} />
      <Route path="internships" element={<StudentInternships />} />
      <Route path="evaluations" element={<StudentEvaluations />} />
      <Route path="ai-tutor" element={<StudentAiTutorPage />} />
      <Route path="tutor" element={<StudentAiTutorPage />} />
      <Route path="schedule" element={<StudentSchedule />} />
      <Route path="requests" element={<TicketsPage />} />
      <Route path="portfolio" element={<StudentPortfolio />} />
      <Route path="projects" element={<StudentProjectsMarket />} />
      <Route path="clubs" element={<StudentClubsHub />} />
      <Route path="library" element={<StudentDigitalLibrary />} />
      <Route path="gamification" element={<StudentGamification />} />
      <Route path="absences" element={<StudentAbsencesPage />} />
      <Route path="documents" element={<StudentGuichetPage />} />
      <Route path="classroom" element={<ClassroomPage />} />
      <Route path="classroom/:id" element={<ClassroomShowPage />} />
      <Route path="courses" element={<ClassroomPage />} />
    </Routes>
  )
}
