<?php

use App\Exports\StudentsExport;
use App\Http\Controllers\Api\AbsenceJustificationController;
use App\Http\Controllers\Api\Academic\DiplomaSupplementController;
use App\Http\Controllers\Api\Academic\GradeAppealController;
use App\Http\Controllers\Api\Academic\InternshipConventionController;
use App\Http\Controllers\Api\Academic\PvWorkflowController;
use App\Http\Controllers\Api\Academic\SpecialtyOrientationController;
use App\Http\Controllers\Api\AcademicReportController;
use App\Http\Controllers\Api\AcademicYearController;
use App\Http\Controllers\Api\Admin\AcademicIntegrityController;
use App\Http\Controllers\Api\Admin\AdminAbsenceController;
use App\Http\Controllers\Api\Admin\AdminAlertsController;
use App\Http\Controllers\Api\Admin\AdminBlockchainController;
use App\Http\Controllers\Api\Admin\AdminCourseEvaluationController;
use App\Http\Controllers\Api\Admin\AdminDocumentRequestController;
use App\Http\Controllers\Api\Admin\AdminDocumentTypeController;
use App\Http\Controllers\Api\Admin\AdminExamConvocationController;
use App\Http\Controllers\Api\Admin\AdminInternshipController;
use App\Http\Controllers\Api\Admin\AdminMinistryReportController;
use App\Http\Controllers\Api\Admin\AdminTextbookController;
use App\Http\Controllers\Api\Admin\AuditForensicController;
use App\Http\Controllers\Api\Admin\DynamicGuichetController;
use App\Http\Controllers\Api\Admin\InstitutionSettingsController;
use App\Http\Controllers\Api\Admin\LibraryController as AdminLibraryController;
use App\Http\Controllers\Api\Admin\MobilityPartnerController;
use App\Http\Controllers\Api\Admin\OfficialTextTemplateController;
use App\Http\Controllers\Api\Admin\PublicPortalController;
use App\Http\Controllers\Api\Admin\PublicSupportController;
use App\Http\Controllers\Api\Admin\RentreeChecklistController;
use App\Http\Controllers\Api\Admin\Scolarite360Controller;
use App\Http\Controllers\Api\Admin\SignatureDelegationController;
use App\Http\Controllers\Api\Admin\StudentChatbotController;
use App\Http\Controllers\Api\Admin\TargetedAnnouncementController;
use App\Http\Controllers\Api\Admin\TuitionFinanceController;
use App\Http\Controllers\Api\Admin\WorkflowPolicyController;
use App\Http\Controllers\Api\AdminAiController;
use App\Http\Controllers\Api\AdminAnalyticsController;
use App\Http\Controllers\Api\AdminCampusTvController;
use App\Http\Controllers\Api\AdminDashboardController;
use App\Http\Controllers\Api\AdminExamController;
use App\Http\Controllers\Api\AdminGlobalControlController;
use App\Http\Controllers\Api\AdminPredictiveAnalyticsController;
use App\Http\Controllers\Api\AdminRolePermissionController;
use App\Http\Controllers\Api\AdminSmartCampusController;
use App\Http\Controllers\Api\AdmissionCampaignController;
use App\Http\Controllers\Api\AdmissionController;
use App\Http\Controllers\Api\AiFeatureController;
use App\Http\Controllers\Api\AiScolarBotController;
use App\Http\Controllers\Api\AiTimetableSchedulerController;
use App\Http\Controllers\Api\AnalyticsController;
use App\Http\Controllers\Api\ApogeeEngineController;
use App\Http\Controllers\Api\AssessmentController;
use App\Http\Controllers\Api\AttendanceController;
use App\Http\Controllers\Api\ClubCommunicationController;
use App\Http\Controllers\Api\ClubController;
use App\Http\Controllers\Api\ComplaintController;
use App\Http\Controllers\Api\ContactController;
use App\Http\Controllers\Api\ConvocationController;
use App\Http\Controllers\Api\DeliberationController;
use App\Http\Controllers\Api\DepartmentController;
use App\Http\Controllers\Api\DocumentCenterController;
use App\Http\Controllers\Api\DocumentController;
use App\Http\Controllers\Api\ExamIncidentController;
use App\Http\Controllers\Api\ExamLockingController;
use App\Http\Controllers\Api\ExamPdfController;
use App\Http\Controllers\Api\ExamPlanningController;
use App\Http\Controllers\Api\ExamSessionController;
use App\Http\Controllers\Api\ExcelController;
use App\Http\Controllers\Api\ExportJobController;
use App\Http\Controllers\Api\FiliereController;
use App\Http\Controllers\Api\FinalProjectController;
use App\Http\Controllers\Api\GradeController;
use App\Http\Controllers\Api\GroupController;
use App\Http\Controllers\Api\HolidayController;
use App\Http\Controllers\Api\InternalApiController;
use App\Http\Controllers\Api\InternshipController;
use App\Http\Controllers\Api\ModuleController;
use App\Http\Controllers\Api\NotificationController;
use App\Http\Controllers\Api\OrientationAdvisorController;
use App\Http\Controllers\Api\ParapheurController;
use App\Http\Controllers\Api\PdfExportController;
use App\Http\Controllers\Api\PilotageController;
use App\Http\Controllers\Api\PrivacyController;
use App\Http\Controllers\Api\ProfessorAiController;
use App\Http\Controllers\Api\ProfessorAssignmentController;
use App\Http\Controllers\Api\ProfessorAvailabilityController;
use App\Http\Controllers\Api\ProfessorController;
use App\Http\Controllers\Api\ProfessorSubstitutionController;
use App\Http\Controllers\Api\ProfileController;
use App\Http\Controllers\Api\RecommendationLetterController;
use App\Http\Controllers\Api\ReservisteController;
use App\Http\Controllers\Api\RetakeController;
use App\Http\Controllers\Api\RoomBookingController;
use App\Http\Controllers\Api\RoomController;
use App\Http\Controllers\Api\ScheduleChangeRequestController;
use App\Http\Controllers\Api\ScheduleController;
use App\Http\Controllers\Api\StaffCardController;
use App\Http\Controllers\Api\Student\StudentMobilityController;
use App\Http\Controllers\Api\StudentCardController;
use App\Http\Controllers\Api\StudentController;
use App\Http\Controllers\Api\StudentTranscriptController;
use App\Http\Controllers\Api\TafemMinistryImportController;
use App\Http\Controllers\Api\TimetableController;
use App\Http\Controllers\Api\UserController;
use App\Http\Controllers\Api\VacataireController;
use App\Http\Resources\UserResource;
use App\Models\Semester;
use App\Models\StudentPathway;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Route;
use Illuminate\Support\Facades\Schema;
use Maatwebsite\Excel\Facades\Excel;

Route::post('/contact', [ContactController::class, 'send'])->middleware('throttle:6,1');

Route::middleware(['auth:sanctum', 'institution.context', 'role:admin|super-admin|super_admin|institution-admin|institution_admin|director|scolarite|pedagogy-officer|pedagogy_officer|department-head|filiere-head|professor|vacataire|finance-officer|hr-officer|library-manager|discipline-committee'])->group(function () {
    Route::get('/user', function (Request $request) {
        return new UserResource($request->user());
    });

    // Removed db-test route from here

    Route::post('/profile', [ProfileController::class, 'update']);

    // Dashboard Stats & Ministry Audit Reports
    Route::get('/dashboard/stats', [AdminDashboardController::class, 'getStats']);
    Route::get('/finance/stats', [AdminDashboardController::class, 'getFinanceStats']);
    Route::get('/admin/finance/options', [TuitionFinanceController::class, 'options']);
    Route::post('/admin/finance/invoices', [TuitionFinanceController::class, 'store']);
    Route::post('/admin/finance/payments/{id}/validate', [TuitionFinanceController::class, 'validatePayment']);
    Route::post('/admin/finance/reminders', [TuitionFinanceController::class, 'remind']);
    Route::post('/admin/finance/invoices/{id}/reminder', [TuitionFinanceController::class, 'remind']);
    Route::get('/reports/ministry-audit', [AdminDashboardController::class, 'generateMinistryReport']);
    Route::get('/admin/dashboard/aneaq-report', [AdminDashboardController::class, 'generateMinistryReport']);
    Route::get('/dashboard/aneaq-report', [AdminDashboardController::class, 'generateMinistryReport']);
    Route::get('/v1/admin/dashboard/executive-synthesis-pdf', [AdminDashboardController::class, 'executiveSynthesisPdf']);
    Route::get('/admin/dashboard/executive-synthesis-pdf', [AdminDashboardController::class, 'executiveSynthesisPdf']);

    // Admin Custom Routes
    Route::get('/admin/analytics', [AdminAnalyticsController::class, 'index']);
    Route::get('/analytics', [AdminAnalyticsController::class, 'index']);
    Route::get('/smart-campus', [AdminSmartCampusController::class, 'getCampusData']);
    Route::get('/exams', [AdminExamController::class, 'index']);
    Route::get('/exams/analytics', [AdminExamController::class, 'analytics']);
    Route::get('/exams/timetable-pdf', [ExamPlanningController::class, 'downloadExamTimetablePdf']);
    Route::get('/exams/timetable-ics', [ExamPlanningController::class, 'exportExamTimetableIcs']);
    Route::get('/admin/exams/{exam}/rooms/{room}/door-sign-pdf', [PdfExportController::class, 'downloadDoorSignPdf']);
    Route::get('/admin/exams/{exam}/door-sign-pdf', [PdfExportController::class, 'downloadDoorSignPdf']);
    Route::get('/exams/{exam}/rooms/{room}/door-sign-pdf', [PdfExportController::class, 'downloadDoorSignPdf']);
    Route::get('/exams/{exam}/door-sign-pdf', [PdfExportController::class, 'downloadDoorSignPdf']);
    Route::get('/v1/admin/exams/{exam}/rooms/{room}/door-sign-pdf', [PdfExportController::class, 'downloadDoorSignPdf']);
    Route::get('/v1/admin/exams/{exam}/door-sign-pdf', [PdfExportController::class, 'downloadDoorSignPdf']);
    Route::get('/v1/exams/{exam}/rooms/{room}/door-sign-pdf', [PdfExportController::class, 'downloadDoorSignPdf']);
    Route::get('/v1/exams/{exam}/door-sign-pdf', [PdfExportController::class, 'downloadDoorSignPdf']);
    Route::post('/notifications/broadcast-urgent', [NotificationController::class, 'broadcastUrgentAlert']);
    Route::post('/admin/notifications/broadcast-urgent', [NotificationController::class, 'broadcastUrgentAlert']);
    Route::get('/admin/pwa-notifications/stats', [NotificationController::class, 'getPwaStats']);
    Route::get('/pwa-notifications/stats', [NotificationController::class, 'getPwaStats']);
    Route::post('/deliberations/simulate', [DeliberationController::class, 'simulate']);
    Route::get('academic/deliberations/{id}/ai-brief', [DeliberationController::class, 'aiBrief']);
    Route::get('academic/deliberations/{id}/jury', [DeliberationController::class, 'showJury']);
    Route::get('admin/academic/deliberations/{id}/ai-brief', [DeliberationController::class, 'aiBrief']);
    Route::get('admin/academic/deliberations/{id}/jury', [DeliberationController::class, 'showJury']);
    Route::post('/complaints/grade-appeal', [ComplaintController::class, 'submitGradeAppeal']);
    Route::get('/complaints/grade-appeals', [ComplaintController::class, 'listGradeAppeals']);
    Route::post('/complaints/grade-appeals/{id}/resolve', [ComplaintController::class, 'resolveGradeAppeal']);
    Route::middleware('role:admin|super-admin|super_admin|institution-admin|institution_admin|director')->group(function () {
        Route::get('/documents/download/{type}/{id}', [DocumentCenterController::class, 'downloadDocument']);
    });
    Route::get('holidays/{holiday}/impact', [HolidayController::class, 'impact']);
    Route::apiResource('holidays', HolidayController::class)->except(['show']);
    Route::get('admin/holidays/{holiday}/impact', [HolidayController::class, 'impact']);
    // 🏛️ Institution & Global ERP Settings
    Route::get('/admin/institution-settings', [InstitutionSettingsController::class, 'getSettings']);
    Route::get('/admin/public-portal', [PublicPortalController::class, 'show']);
    Route::get('/admin/public-support', [PublicSupportController::class, 'index']);
    Route::patch('/admin/public-support/{id}', [PublicSupportController::class, 'update'])->whereNumber('id');
    Route::put('/admin/public-portal', [PublicPortalController::class, 'save']);
    Route::patch('/admin/public-portal/admissions-visibility', [PublicPortalController::class, 'toggleAdmissionsVisibility']);
    // 🏛️ Scolarité 360° (Cachet Directeur, Retrait Dossiers/Bac, Import Emails @usmba.ac.ma, Sync eNote)
    Route::get('/admin/director-stamp', [Scolarite360Controller::class, 'getDirectorStamp']);
    Route::post('/admin/director-stamp', [Scolarite360Controller::class, 'saveDirectorStamp']);
    Route::get('/admin/dossier-withdrawals', [Scolarite360Controller::class, 'listWithdrawals']);
    Route::post('/admin/dossier-withdrawals', [Scolarite360Controller::class, 'storeWithdrawal']);
    Route::patch('/admin/dossier-withdrawals/{id}/return', [Scolarite360Controller::class, 'markWithdrawalReturned'])->whereNumber('id');
    Route::get('/admin/dossier-withdrawals/{id}/receipt-pdf', [Scolarite360Controller::class, 'withdrawalReceiptPdf'])->whereNumber('id');
    Route::get('/admin/students/academic-emails-template', [Scolarite360Controller::class, 'downloadAcademicEmailTemplate']);
    Route::post('/admin/students/import-academic-emails', [Scolarite360Controller::class, 'importAcademicEmails']);
    Route::post('/admin/reinscriptions/import-enote', [Scolarite360Controller::class, 'importEnoteDecisions']);
    Route::post('/admin/public-portal/attachments', [PublicPortalController::class, 'upload'])->middleware('throttle:uploads');
    Route::get('/admin/public-portal/attachments/{id}', [PublicPortalController::class, 'preview'])->whereUuid('id');
    Route::post('/admin/institution-settings', [InstitutionSettingsController::class, 'updateSettings']);
    Route::post('/admin/institution-settings/test-email', [InstitutionSettingsController::class, 'testResendEmail']);
    Route::get('/admin/institution-settings/{key}', [InstitutionSettingsController::class, 'getSettingByKey']);
    Route::get('/institution-settings', [InstitutionSettingsController::class, 'getSettings']);
    Route::post('/institution-settings', [InstitutionSettingsController::class, 'updateSettings']);
    Route::post('/institution-settings/test-email', [InstitutionSettingsController::class, 'testResendEmail']);
    Route::get('/institution-settings/{key}', [InstitutionSettingsController::class, 'getSettingByKey']);

    // Zero-Code Workflow Governance Engine (strictly Admin-Only)
    Route::middleware('role:admin|super-admin|super_admin|institution-admin|institution_admin|director')->group(function () {
        Route::get('/admin/workflow-policies', [WorkflowPolicyController::class, 'index']);
        Route::put('/admin/workflow-policies', [WorkflowPolicyController::class, 'updateAll']);
        Route::put('/admin/workflow-policies/{section}', [WorkflowPolicyController::class, 'updateSection']);
        Route::post('/admin/workflow-policies/reset', [WorkflowPolicyController::class, 'reset']);

        // 1. Délégation & Intérim de Signature
        Route::get('/admin/delegations', [SignatureDelegationController::class, 'index']);
        Route::post('/admin/delegations', [SignatureDelegationController::class, 'store']);
        Route::post('/admin/delegations/{id}/revoke', [SignatureDelegationController::class, 'revoke']);

        // 2. Éditeur Zéro-Code des Textes Officiels (Emails & PDF)
        Route::get('/admin/official-templates', [OfficialTextTemplateController::class, 'index']);
        Route::put('/admin/official-templates/{key}', [OfficialTextTemplateController::class, 'update']);
        Route::post('/admin/official-templates/{key}/preview', [OfficialTextTemplateController::class, 'preview']);
        Route::post('/admin/official-templates/reset', [OfficialTextTemplateController::class, 'reset']);

        // 3. Annonces Officielles Ciblées avec Accusé de Lecture Obligatoire
        Route::get('/admin/targeted-announcements', [TargetedAnnouncementController::class, 'index']);
        Route::post('/admin/targeted-announcements', [TargetedAnnouncementController::class, 'store']);
        Route::delete('/admin/targeted-announcements/{id}', [TargetedAnnouncementController::class, 'destroy']);
        Route::get('/admin/targeted-announcements/{id}/tracking', [TargetedAnnouncementController::class, 'tracking']);
        Route::get('/admin/targeted-announcements/{id}/export-unread-csv', [TargetedAnnouncementController::class, 'exportUnreadCsv']);

        // 4. Création Dynamique de Services au Guichet Unique (Zéro-Code)
        Route::get('/admin/guichet-services', [DynamicGuichetController::class, 'index']);
        Route::post('/admin/guichet-services', [DynamicGuichetController::class, 'store']);
        Route::put('/admin/guichet-services/{id}', [DynamicGuichetController::class, 'update'])->whereNumber('id');
        Route::patch('/admin/guichet-services/{id}/toggle', [DynamicGuichetController::class, 'toggle'])->whereNumber('id');
        Route::delete('/admin/guichet-services/{id}', [DynamicGuichetController::class, 'destroy'])->whereNumber('id');

        // 5. Assistant Guidé de Rentrée Universitaire (Checklist Septembre 1-Clic)
        Route::get('/admin/rentree-checklist', [RentreeChecklistController::class, 'index']);
        Route::post('/admin/rentree-checklist/dispatch-subgroups', [RentreeChecklistController::class, 'dispatchSubgroups']);
        Route::post('/admin/rentree-checklist/official-dates', [RentreeChecklistController::class, 'saveOfficialDates']);
        Route::post('/admin/rentree-checklist/toggle-reinscriptions', [RentreeChecklistController::class, 'toggleReinscriptions']);
    });

    // Room Bookings PDF Export & Management
    Route::get('/room-bookings/{id}/autorisation-pdf', [PdfExportController::class, 'exportAutorisationSallePdf']);
    Route::get('/admin/room-bookings/{id}/autorisation-pdf', [PdfExportController::class, 'exportAutorisationSallePdf']);

    // 🤖 AI Timetable Scheduler & Zero-Conflict Generator
    Route::post('/timetable/ai-scheduler/generate', [AiTimetableSchedulerController::class, 'generate']);
    Route::post('/admin/timetable/ai-scheduler/generate', [AiTimetableSchedulerController::class, 'generate']);
    Route::get('/timetable/ai-scheduler/conflicts', [AiTimetableSchedulerController::class, 'scanConflicts']);
    Route::get('/admin/timetable/ai-scheduler/conflicts', [AiTimetableSchedulerController::class, 'scanConflicts']);
    Route::post('/timetable/ai-scheduler/resolve', [AiTimetableSchedulerController::class, 'resolveConflict']);
    Route::post('/admin/timetable/ai-scheduler/resolve', [AiTimetableSchedulerController::class, 'resolveConflict']);
    Route::post('/timetable/ai-scheduler/resolve-all', [AiTimetableSchedulerController::class, 'resolveAllConflicts']);
    Route::post('/admin/timetable/ai-scheduler/resolve-all', [AiTimetableSchedulerController::class, 'resolveAllConflicts']);
    Route::post('/timetable/ai-scheduler/apply', [AiTimetableSchedulerController::class, 'apply']);
    Route::post('/admin/timetable/ai-scheduler/apply', [AiTimetableSchedulerController::class, 'apply']);
    Route::post('/timetable/ai-scheduler/clear', [AiTimetableSchedulerController::class, 'clear']);
    Route::post('/admin/timetable/ai-scheduler/clear', [AiTimetableSchedulerController::class, 'clear']);
    Route::get('/timetable/ai-scheduler/resources', [AiTimetableSchedulerController::class, 'resources']);
    Route::get('/admin/timetable/ai-scheduler/resources', [AiTimetableSchedulerController::class, 'resources']);
    Route::get('/timetable/ai-scheduler/active-sessions', [AiTimetableSchedulerController::class, 'activeSessions']);
    Route::get('/admin/timetable/ai-scheduler/active-sessions', [AiTimetableSchedulerController::class, 'activeSessions']);

    // 🧭 Student Orientation & Master Specialization Analytics
    Route::get('/orientation/analytics', [OrientationAdvisorController::class, 'getAdminAnalytics']);
    Route::get('/admin/orientation/analytics', [OrientationAdvisorController::class, 'getAdminAnalytics']);

    // 📑 Parapheur Électronique & Ordres de Mission (3-Tier Workflow)
    Route::get('/parapheur/inbox', [ParapheurController::class, 'index']);
    Route::get('/admin/parapheur/inbox', [ParapheurController::class, 'index']);
    Route::get('/parapheur/counters', [ParapheurController::class, 'counters']);
    Route::get('/admin/parapheur/counters', [ParapheurController::class, 'counters']);
    Route::get('/parapheur/{id}', [ParapheurController::class, 'show']);
    Route::get('/admin/parapheur/{id}', [ParapheurController::class, 'show']);
    Route::post('/parapheur', [ParapheurController::class, 'store']);
    Route::post('/admin/parapheur', [ParapheurController::class, 'store']);
    Route::post('/parapheur/{id}/department-visa', [ParapheurController::class, 'departmentVisa']);
    Route::post('/admin/parapheur/{id}/department-visa', [ParapheurController::class, 'departmentVisa']);
    Route::post('/parapheur/{id}/direction-sign', [ParapheurController::class, 'directionSign']);
    Route::post('/admin/parapheur/{id}/direction-sign', [ParapheurController::class, 'directionSign']);
    Route::post('/parapheur/batch-sign', [ParapheurController::class, 'batchSign']);
    Route::post('/admin/parapheur/batch-sign', [ParapheurController::class, 'batchSign']);
    Route::get('/parapheur/{id}/preview-pdf', [ParapheurController::class, 'previewPdf']);
    Route::get('/admin/parapheur/{id}/preview-pdf', [ParapheurController::class, 'previewPdf']);

    // Automated Timetable Engine — CSP Solver & Energy Optimizer
    // AI Predictive Analytics
    Route::get('/predictive-analytics', [AdminPredictiveAnalyticsController::class, 'index']);
    Route::post('/predictive-analytics/refresh', [AdminPredictiveAnalyticsController::class, 'refresh']);
    Route::get('/admin/predictive-analytics', [AdminPredictiveAnalyticsController::class, 'index']);
    Route::post('/admin/predictive-analytics/refresh', [AdminPredictiveAnalyticsController::class, 'refresh']);
    Route::post('/admin/predictive-analytics/notify', [AdminPredictiveAnalyticsController::class, 'notifyStudent']);

    // Academic Years Rollover, Archiving & Smart Progression
    Route::get('/admin/archiving-stats', [AcademicYearController::class, 'getArchivingDashboard']);
    Route::get('/archiving-stats', [AcademicYearController::class, 'getArchivingDashboard']);
    Route::get('/admin/academic-archiving/progression-roster', [AcademicYearController::class, 'getProgressionRoster']);
    Route::get('/academic-archiving/progression-roster', [AcademicYearController::class, 'getProgressionRoster']);
    Route::post('/admin/academic-archiving/verify-security-code', [AcademicYearController::class, 'verifyArchiveSecurityCode']);
    Route::post('/academic-archiving/verify-security-code', [AcademicYearController::class, 'verifyArchiveSecurityCode']);
    Route::post('/admin/academic-archiving/simulate-rollover', [AcademicYearController::class, 'simulateSmartRollover']);
    Route::post('/academic-archiving/simulate-rollover', [AcademicYearController::class, 'simulateSmartRollover']);
    Route::post('/admin/academic-archiving/execute-smart-rollover', [AcademicYearController::class, 'executeSmartRollover']);
    Route::post('/academic-archiving/execute-smart-rollover', [AcademicYearController::class, 'executeSmartRollover']);
    Route::get('/admin/students/{student}/fiche-dette-pdf', [AcademicYearController::class, 'downloadFicheDettePdf']);
    Route::get('/students/{student}/fiche-dette-pdf', [AcademicYearController::class, 'downloadFicheDettePdf']);
    Route::post('/academic-years/{id}/rollover', [AcademicYearController::class, 'rollover']);
    Route::post('/admin/academic-years/{id}/rollover', [AcademicYearController::class, 'rollover']);

    // Campagne de Réinscription des Étudiants Admis

    // Official APOGEE Ministerial Export (MESRSFC)
    Route::get('/apogee/export-csv', [ApogeeEngineController::class, 'exportApogeeCsv']);
    Route::get('/apogee/preview', [ApogeeEngineController::class, 'getApogeePreview']);
    Route::get('/admin/apogee/export-csv', [ApogeeEngineController::class, 'exportApogeeCsv']);
    Route::get('/admin/apogee/preview', [ApogeeEngineController::class, 'getApogeePreview']);
    Route::get('/v1/admin/apogee/export-csv', [ApogeeEngineController::class, 'exportApogeeCsv']);
    Route::get('/v1/admin/apogee/preview', [ApogeeEngineController::class, 'getApogeePreview']);

    Route::prefix('internships')->group(function () {
        Route::get('/', [AdminInternshipController::class, 'index']);
        Route::put('/{id}/status', [AdminInternshipController::class, 'updateStatus']);
    });

    Route::get('/check-students', function () {
        $count = StudentPathway::count();

        return 'Total assigned students: '.$count;
    });

    // Academic Structure
    Route::apiResource('filieres', FiliereController::class);
    Route::apiResource('modules', ModuleController::class);
    Route::apiResource('students', StudentController::class);
    Route::post('student-cards/preview', [StudentCardController::class, 'preview']);
    Route::post('student-cards', [StudentCardController::class, 'store']);
    Route::get('student-cards', [StudentCardController::class, 'index']);
    Route::patch('student-cards/{id}/status', [StudentCardController::class, 'updateStatus']);
    Route::post('student-cards/bulk', [StudentCardController::class, 'bulkStore']);
    Route::post('student-cards/export-pdf', [StudentCardController::class, 'exportBatchPdf']);
    Route::post('student-cards/mark-printed', [StudentCardController::class, 'markPrinted']);
    Route::post('student-cards/{studentId}/photo', [StudentCardController::class, 'uploadPhoto'])->whereNumber('studentId');
    Route::get('staff-cards/template-xlsx', [StaffCardController::class, 'downloadExcelTemplate']);
    Route::post('staff-cards/import-excel', [StaffCardController::class, 'importExcel']);
    Route::get('staff-cards/qr-poster-pdf', [StaffCardController::class, 'downloadQrPosterPdf']);
    Route::post('staff-cards/notify-ready', [StaffCardController::class, 'notifyCardReady']);
    Route::get('staff-cards/registry', [StaffCardController::class, 'registry']);
    Route::post('staff-cards/status', [StaffCardController::class, 'updateStatus']);
    Route::get('staff-cards/submissions', [StaffCardController::class, 'submissions']);
    Route::post('staff-cards/submissions/rotate-token', [StaffCardController::class, 'rotateFormToken']);
    Route::delete('staff-cards/submissions/{submissionId}', [StaffCardController::class, 'deleteSubmission']);
    Route::post('staff-cards/export-pdf', [StaffCardController::class, 'exportBatchPdf']);
    Route::get('/groups/{id}/students', [GroupController::class, 'getGroupStudents']);
    Route::post('/groups/{id}/assign-delegate', [GroupController::class, 'assignDelegate']);
    Route::get('/admin/academic-integrity', [AcademicIntegrityController::class, 'index']);
    Route::patch('/admin/academic-integrity/issues/{issueId}/identity', [AcademicIntegrityController::class, 'resolveIdentity']);
    Route::patch('/admin/academic-integrity/assessments/{id}', [AcademicIntegrityController::class, 'resolve']);
    Route::post('/groups/dispatch-students', [GroupController::class, 'dispatchStudentsToGroups']);
    Route::post('/groups/dispatch-subgroups', [GroupController::class, 'dispatchSubGroups']);
    Route::apiResource('groups', GroupController::class)->except(['show']);

    Route::get('semesters', function () {
        return response()->json(['data' => Semester::all()]);
    });
    Route::apiResource('academic-years', AcademicYearController::class)->except(['show']);
    Route::post('academic-years/{id}/rollover', [AcademicYearController::class, 'rollover']);
    Route::get('exam-sessions/{examSession}/readiness', [ExamSessionController::class, 'readiness']);
    Route::apiResource('exam-sessions', ExamSessionController::class)->except(['show']);
    Route::get('final-projects/options', [FinalProjectController::class, 'options']);
    Route::apiResource('final-projects', FinalProjectController::class);
    Route::apiResource('attendances', AttendanceController::class)->only(['index', 'destroy']);

    // Clubs
    Route::get('clubs/{id}/agrement-pdf', [ClubController::class, 'downloadAgrementPdf']);
    Route::apiResource('clubs', ClubController::class)->except(['destroy', 'show']);

    // Internships
    Route::apiResource('internships', InternshipController::class)->except(['destroy']);
    Route::prefix('admin/internships')->group(function () {
        Route::get('/options', [AdminInternshipController::class, 'options']);
        Route::get('/', [AdminInternshipController::class, 'index']);
        Route::put('/{id}/status', [AdminInternshipController::class, 'updateStatus']);
        Route::post('/{id}/validate', [AdminInternshipController::class, 'validateInternship']);
        Route::post('/soutenances', [AdminInternshipController::class, 'scheduleSoutenance']);
    });
    Route::get('/soutenances', [AdminInternshipController::class, 'getSoutenancesList']);
    Route::get('/soutenances/{id}/convocation-pdf', [AdminInternshipController::class, 'downloadConvocationPdf']);

    // Complaints
    Route::apiResource('complaints', ComplaintController::class)->except(['destroy']);

    // Discipline

    // Absences (Admin)
    Route::prefix('admin/absences')->group(function () {
        Route::get('/stats', [AdminAbsenceController::class, 'stats']);
        Route::post('/justifications/{id}/review', [AdminAbsenceController::class, 'review']);
    });

    // Grades & Deliberation
    Route::prefix('grades')->group(function () {
        Route::get('/my-modules', [GradeController::class, 'getMyAssignedModules']);
    });
    Route::get('modules/{module}/assessments', [AssessmentController::class, 'getForModule']);
    Route::post('modules/{module}/assessments', [AssessmentController::class, 'storeForModule']);
    Route::get('modules/{module}/pv', [GradeController::class, 'getModulePv']);
    Route::get('semester-pv', [GradeController::class, 'getSemesterPv']);
    Route::get('grades/pv/semester', [GradeController::class, 'getSemesterPv']);
    Route::get('modules/{module}/pv/export-pdf', [PdfExportController::class, 'exportModulePvPdf']);
    Route::get('modules/{module}/pv/export-rattrapage-pdf', [PdfExportController::class, 'exportRattrapage_PvPdf']); // #3
    Route::post('modules/{module}/pv/sign', [GradeController::class, 'signModulePv']);
    Route::post('modules/{module}/sign-pv', [GradeController::class, 'signModulePv']);
    Route::post('modules/{module}/pv/unlock', [GradeController::class, 'unlockModulePv']);
    Route::post('modules/{module}/unlock-pv', [GradeController::class, 'unlockModulePv']);
    Route::post('modules/{module}/generate-rattrapage-eligibilities', [GradeController::class, 'generateRattrapageEligibilities']); // Manual trigger
    Route::get('modules/{module}/export-grades', [GradeController::class, 'exportGradesTemplate']);
    Route::post('modules/{module}/import-grades', [GradeController::class, 'importGrades']);
    Route::get('modules/{module}/audit-logs', [GradeController::class, 'getModuleAuditLogs']);
    Route::get('assessments/{assessment}/grades', [GradeController::class, 'getForAssessment']);
    Route::post('assessments/{assessment}/grades', [GradeController::class, 'storeBulk']);
    Route::get('academic/deliberations', [DeliberationController::class, 'index']);
    Route::get('academic/pv-workflow/context', [PvWorkflowController::class, 'context']);
    Route::post('academic/pv-workflow/meeting', [PvWorkflowController::class, 'schedule']);

    Route::get('admin/academic/deliberations', [DeliberationController::class, 'index']);
    Route::match(['get', 'post'], 'academic/deliberate', [DeliberationController::class, 'run']);
    Route::match(['get', 'post'], 'admin/academic/deliberate', [DeliberationController::class, 'run']);
    Route::match(['get', 'post'], 'admin/deliberations/run', [DeliberationController::class, 'run']);
    Route::match(['get', 'post'], 'deliberations/export-pv-pdf', [DeliberationController::class, 'exportPvQuery']);

    Route::post('deliberations/apply-rachat', [DeliberationController::class, 'applyRachat']);
    Route::get('deliberations/export-pv-rachat', [DeliberationController::class, 'exportRattrapage']);
    Route::post('academic/deliberations/{id}/rachat', [DeliberationController::class, 'applyRachat']);
    Route::get('academic/deliberations/{id}/pv', [DeliberationController::class, 'exportPvPdf']);
    Route::post('admin/academic/deliberations/{id}/rachat', [DeliberationController::class, 'applyRachat']);
    Route::get('admin/academic/deliberations/{id}/pv', [DeliberationController::class, 'exportPvPdf']);
    Route::get('academic/deliberations/jury-status', [DeliberationController::class, 'getJuryStatus']);

    Route::post('academic/deliberations/sign-jury', [DeliberationController::class, 'signJury']);
    Route::post('academic/deliberations/{id}/vote', [DeliberationController::class, 'vote']);
    Route::post('academic/deliberations/{id}/seal', [DeliberationController::class, 'seal']);
    Route::post('academic/deliberations/{id}/reopen', [DeliberationController::class, 'requestReopen']);
    Route::post('academic/deliberations/reopen/{requestId}/approve', [DeliberationController::class, 'approveReopen']);
    Route::get('academic/deliberations/annual-compensation', [DeliberationController::class, 'getAnnualCompensation']);
    Route::get('academic/reports/{type}', [AcademicReportController::class, 'generate']);

    Route::get('admin/reservistes', [ReservisteController::class, 'index']);
    Route::post('admin/reservistes/{studentId}/derogation', [ReservisteController::class, 'updateDerogation']);
    Route::get('admin/reservistes/{studentId}/audit', [ReservisteController::class, 'getStudentAudit']);
    Route::post('admin/reservistes/{studentId}/notify-email', [ReservisteController::class, 'sendNotificationEmail']);

    // PRO MAX Deliberation & Grade Suite Endpoints
    Route::post('modules/{module}/bulk-send-transcripts', [GradeController::class, 'bulkSendModuleTranscripts']);
    Route::get('admin/grades/progress-summary', [GradeController::class, 'getProgressSummary']);
    Route::post('admin/grades/send-prof-reminder', [GradeController::class, 'sendProfReminder']);
    Route::get('modules/{module}/pv/export-zip-bundle', [GradeController::class, 'exportPvZipBundle']);
    Route::get('modules/{module}/ai-audit', [GradeController::class, 'auditGradeDistribution']);

    // Student Scanned Document Vault Routes
    Route::get('students/{student}/documents', [StudentController::class, 'getDocuments']);
    Route::post('students/{student}/documents', [StudentController::class, 'uploadDocument']);
    Route::post('students/{student}/documents/{document}/verify', [StudentController::class, 'verifyStudentDocument']);
    Route::get('admin/students/{student}/documents', [StudentController::class, 'getDocuments']);
    Route::post('admin/students/{student}/documents', [StudentController::class, 'uploadDocument']);

    // ── 📥 Importation Liste Officielle Admis Ministère TAFEM / MESRSFC
    Route::post('admissions/import-ministry-tafem-csv', [TafemMinistryImportController::class, 'importMinistryList']);
    Route::post('admissions/tafem-ai-review', [TafemMinistryImportController::class, 'aiReview']);
    Route::get('admissions/download-tafem-template-csv', [TafemMinistryImportController::class, 'downloadTemplate']);
    Route::get('admin/admissions/campaigns', [AdmissionCampaignController::class, 'index']);
    Route::get('admin/admissions/campaigns/{id}/applications', [AdmissionCampaignController::class, 'getApplications']);

    // Student Transcript PDF & Mission Orders & Convocations
    Route::get('students/export-attestations-zip', [PdfExportController::class, 'exportAttestationsZip']);
    Route::get('admin/students/export-attestations-zip', [PdfExportController::class, 'exportAttestationsZip']);
    Route::get('v1/admin/students/export-attestations-zip', [PdfExportController::class, 'exportAttestationsZip']);

    Route::get('students/export-usmba-accounts-csv', [StudentController::class, 'exportUsmbaAcademicAccountsCsv']);
    Route::get('admin/students/export-usmba-accounts-csv', [StudentController::class, 'exportUsmbaAcademicAccountsCsv']);
    Route::get('v1/admin/students/export-usmba-accounts-csv', [StudentController::class, 'exportUsmbaAcademicAccountsCsv']);
    Route::get('students/{student}/attestation-pdf', [PdfExportController::class, 'downloadAttestationInscriptionPdf']);
    Route::get('students/{student}/attestation-reussite-pdf', [PdfExportController::class, 'attestationReussite']);
    Route::get('students/{student}/diplome-officiel-pdf', [PdfExportController::class, 'downloadDiplomeOfficielPdf']);
    Route::get('students/{student}/recepisse-depot-pdf', [PdfExportController::class, 'downloadRecepisseDossierCompletPdf']);
    Route::get('admin/students/{student}/recepisse-depot-pdf', [PdfExportController::class, 'downloadRecepisseDossierCompletPdf']);
    Route::get('students/{student}/etiquette-enveloppe-pdf', [PdfExportController::class, 'downloadEtiquetteEnveloppePdf']);
    Route::get('admin/students/{student}/etiquette-enveloppe-pdf', [PdfExportController::class, 'downloadEtiquetteEnveloppePdf']);
    // ── Carte Étudiant CR80 ISO ID-1 — Evolis Primacy 2 (Recommendation #1)
    Route::get('students/{student}/carte-etudiant-cr80-pdf', [PdfExportController::class, 'downloadCarteEtudiantCR80Pdf']);
    Route::get('admin/students/{student}/carte-etudiant-cr80-pdf', [PdfExportController::class, 'downloadCarteEtudiantCR80Pdf']);
    // ── 📜 Engagement (تعهد) + 🏥 Fiche Médicale — Documents Dossier Physique
    Route::get('students/engagement-pdf', [PdfExportController::class, 'engagementPdf']);
    Route::get('admin/students/engagement-pdf', [PdfExportController::class, 'engagementPdf']);
    Route::get('students/fiche-medicale-pdf', [PdfExportController::class, 'ficheMedicalePdf']);
    Route::get('admin/students/fiche-medicale-pdf', [PdfExportController::class, 'ficheMedicalePdf']);
    // ── Inscription Workflow & AI Gemini Vision Audit (Recommendations #1, #2, #4, #5, #7)
    Route::post('students/{student}/ai-audit', [StudentController::class, 'auditWithGeminiAi']);
    Route::post('admin/students/{student}/ai-audit', [StudentController::class, 'auditWithGeminiAi']);
    Route::post('students/{student}/biometric-match', [StudentController::class, 'runBiometricMatch']);
    Route::patch('students/{student}/inscription-status', [StudentController::class, 'updateInscriptionStatus']);
    Route::get('students/{student}/dossier-audit-log', [StudentController::class, 'getDossierAuditLog']);
    Route::get('students/{student}/transcript', [StudentTranscriptController::class, 'generateForAdmin']);

    Route::get('professors/{professor}/convocation-pdf', [ConvocationController::class, 'downloadProfessorConvocationPdf']);
    Route::post('convocations/send-students', [ConvocationController::class, 'sendStudentConvocationsIntelligent']);
    Route::post('convocations/send-professors', [ConvocationController::class, 'sendProfessorConvocationsIntelligent']);
    Route::get('convocations/export-zip', [ConvocationController::class, 'exportConvocationsZip']);
    Route::post('exam-sessions/{sessionId}/send-availability-survey', [ConvocationController::class, 'sendAvailabilitySurvey']);
    // [AUDIT ROUTE-02] Removed duplicate auto-assign-proctors route: already handled under /exam-planning/{sessionId}/auto-assign-proctors
    Route::post('students/{student}/send-transcript', [GradeController::class, 'sendTranscriptEmail']);
    Route::post('mission-orders', [ConvocationController::class, 'generateMissionOrder']);
    Route::post('schedules/ai-simulation', [ScheduleController::class, 'generateAiSimulation']);
    Route::get('mobility/ranking', [StudentMobilityController::class, 'calculateMeritRanking']);
    Route::get('admin/mobility/ranking', [StudentMobilityController::class, 'calculateMeritRanking']);
    Route::get('admin/mobility-partners', [MobilityPartnerController::class, 'index']);
    Route::post('admin/mobility-partners', [MobilityPartnerController::class, 'store']);
    Route::put('admin/mobility-partners/{id}', [MobilityPartnerController::class, 'update']);

    // Admin AI Suite
    Route::prefix('ai')->group(function () {
        Route::post('copilot/query', [AdminAiController::class, 'copilotQuery']);
        Route::get('predictive-analytics', [AdminAiController::class, 'getPredictiveAnalytics']);
        Route::get('financial-forecast', [AdminAiController::class, 'getFinancialForecast']);
    });

    // HR & Personnel
    Route::prefix('hr')->group(function () {
        Route::apiResource('professors', ProfessorController::class);
        Route::get('vacataires/{vacataire}/contract-pdf', [VacataireController::class, 'downloadContract']);
        Route::post('vacataires/contracts/{contractId}/payments', [VacataireController::class, 'processPayment']);
        Route::post('vacataires/contracts/{contractId}/approve-dept', [VacataireController::class, 'approveDepartment']);
        Route::post('vacataires/contracts/{contractId}/approve-hr', [VacataireController::class, 'approveHr']);
        Route::apiResource('vacataires', VacataireController::class);
    });
    Route::prefix('admin/hr')->group(function () {
        Route::apiResource('professors', ProfessorController::class);
        Route::get('vacataires/{vacataire}/contract-pdf', [VacataireController::class, 'downloadContract']);
        Route::post('vacataires/contracts/{contractId}/payments', [VacataireController::class, 'processPayment']);
        Route::post('vacataires/contracts/{contractId}/approve-dept', [VacataireController::class, 'approveDepartment']);
        Route::post('vacataires/contracts/{contractId}/approve-hr', [VacataireController::class, 'approveHr']);
        Route::apiResource('vacataires', VacataireController::class);
    });

    Route::apiResource('departments', DepartmentController::class);
    Route::post('users/{id}/security', [UserController::class, 'security'])->middleware('throttle:login');
    Route::post('users/{id}/reset-password', [UserController::class, 'security'])->middleware('throttle:login');
    Route::get('users/{id}/security', [UserController::class, 'securityHistory']);
    Route::apiResource('users', UserController::class);
    Route::post('professor-assignments/auto-distribute', [ProfessorAssignmentController::class, 'autoDistribute']);
    Route::post('professor-assignments/unassign-all', [ProfessorAssignmentController::class, 'unassignAll']);
    Route::post('professor-assignments/unassign-professor', [ProfessorAssignmentController::class, 'unassignProfessor']);
    Route::apiResource('professor-assignments', ProfessorAssignmentController::class)->except(['show', 'update']);

    // Exam Locking (Admin)
    Route::prefix('admin/exam-locking')->middleware('require-admin-2fa')->group(function () {
        Route::get('/', [ExamLockingController::class, 'index']);
        Route::post('/change', [ExamLockingController::class, 'updateStatus']);
    });

    // Infrastructure
    Route::apiResource('rooms', RoomController::class);

    // Excel Import / Export (global — all modules)
    Route::get('export/{model}', [ExcelController::class, 'export']);
    Route::get('export/{model}/template', [ExcelController::class, 'template']);
    Route::post('import/{model}', [ExcelController::class, 'import'])->middleware('throttle:uploads');

    // Secure Documents & Anti-Fraud
    Route::get('documents/verify/{trackingCode}', [DocumentController::class, 'verifyDocument']);

    // Admissions (TAFEM & Applications)
    Route::prefix('admissions')->group(function () {
        Route::get('/campaigns', [AdmissionCampaignController::class, 'index']);
        Route::get('/tafem-stats', [AdmissionCampaignController::class, 'tafemStats']);
        Route::get('/applications', [AdmissionController::class, 'index']);
        Route::get('/campaigns/{campaign}/applications', [AdmissionController::class, 'index']);
        Route::post('/applications', [AdmissionController::class, 'store']);
        Route::post('/campaigns/{campaign}/calculate-seuil', [AdmissionCampaignController::class, 'calculateSeuil']);
        Route::post('/campaigns/{campaign}/auto-repartition', [AdmissionCampaignController::class, 'autoRepartition']);
        Route::get('/campaigns/{campaign}/export-pdf/{type}', [AdmissionCampaignController::class, 'exportPdf']);
        Route::patch('/applications/{application}/status', [AdmissionController::class, 'updateStatus']);
        Route::put('/applications/{application}', [AdmissionController::class, 'update']);
        Route::delete('/applications/{application}', [AdmissionController::class, 'destroy']);
    });

    Route::prefix('admin/admissions')->group(function () {
        Route::get('/campaigns', [AdmissionCampaignController::class, 'index']);
        Route::get('/applications', [AdmissionController::class, 'index']);
        Route::get('/campaigns/{campaign}/applications', [AdmissionController::class, 'index']);
        Route::post('/applications', [AdmissionController::class, 'store']);
        Route::patch('/applications/{application}/status', [AdmissionController::class, 'updateStatus']);
        Route::put('/applications/{application}', [AdmissionController::class, 'update']);
        Route::delete('/applications/{application}', [AdmissionController::class, 'destroy']);
    });

    // Exports (admin-only Excel export)
    Route::get('/export/students', function (Request $request) {
        return Excel::download(new StudentsExport, 'etudiants.xlsx');
    });

    // Timetable & Smart Scheduling (Administration)
    Route::prefix('timetable')->group(function () {
        Route::get('/', [TimetableController::class, 'index']);
        Route::post('/', [TimetableController::class, 'store']);
        Route::put('/{id}', [TimetableController::class, 'update']);
        Route::delete('/{id}', [TimetableController::class, 'destroy']);
        Route::post('/generate', [TimetableController::class, 'generate']);
        Route::post('/publish', [TimetableController::class, 'publish']);
        Route::post('/check-conflict', [TimetableController::class, 'checkConflict']);
    });

    // Smart Scheduling & Substitutions
    Route::get('/schedule-change-requests/substitutes', [ScheduleChangeRequestController::class, 'suggestSubstitutes']);
    Route::apiResource('schedules', ScheduleController::class)->except(['update', 'show']);

    // Exam Planning & Convocations
    Route::prefix('exam-planning')->group(function () {
        Route::get('/', [ExamPlanningController::class, 'index']);
        Route::match(['post', 'delete'], '/reset', [ExamPlanningController::class, 'resetExams']);
        Route::post('/auto-generate', [ExamPlanningController::class, 'autoGenerateBatch']);
        Route::post('/auto-generate-batch', [ExamPlanningController::class, 'autoGenerateBatch']);
        Route::post('/custom-generate', [ExamPlanningController::class, 'autoGenerateBatch']);
        Route::post('/store', [ExamPlanningController::class, 'store']);
        Route::put('/{exam}/planning', [ExamPlanningController::class, 'updatePlanning']);
        Route::post('/{exam}/reschedule', [ExamPlanningController::class, 'reschedule']);
        Route::get('/slots', [ExamPlanningController::class, 'getSlots']);
        Route::middleware('role:admin|super-admin|super_admin|institution-admin|institution_admin|director')->group(function () {
            Route::get('/policy', [ExamPlanningController::class, 'getPolicy']);
            Route::put('/policy', [ExamPlanningController::class, 'updatePolicy']);
            Route::post('/policy/reset', [ExamPlanningController::class, 'resetPolicy']);
        });
        Route::get('/{exam}/repartition', [ExamPlanningController::class, 'getRepartition']);
        Route::post('/{exam}/repartition/move-student', [ExamPlanningController::class, 'moveStudentSeating']);
        Route::post('/{exam}/repartition/bulk-move', [ExamPlanningController::class, 'bulkMoveSeatings']);
        Route::post('/{exam}/split-rooms', [ExamPlanningController::class, 'splitRooms']);
        Route::get('/{examId}/door-sign', [ExamPlanningController::class, 'downloadDoorSignPdf']);
        Route::get('/{examId}/room-kit-zip', [ExamPlanningController::class, 'downloadRoomKitZip']);
        Route::get('/{examId}/available-replacements', [ConvocationController::class, 'availableReplacements']);
        Route::post('/{examId}/replace-proctor', [ConvocationController::class, 'replaceProctor']);
        Route::post('/check-conflict', [ExamPlanningController::class, 'checkRoomConflict']);

        // New Convocations module logic
        Route::prefix('/{exam}/convocations')->group(function () {
            Route::get('/', [AdminExamConvocationController::class, 'index']);
            Route::post('/generate', [AdminExamConvocationController::class, 'generate']);
            Route::post('/publish', [AdminExamConvocationController::class, 'publish']);
        });

        // New Convocations & Live routes
        Route::get('/{sessionId}/proctor-assignment-data', [ConvocationController::class, 'assignmentData']);
        Route::post('/{sessionId}/auto-assign-proctors', [ConvocationController::class, 'autoAssign']);
        Route::post('/{sessionId}/manual-assign-proctors', [ConvocationController::class, 'manualAssign']);
        // Old endpoints are replaced by the /convocations group below
        Route::get('/{examId}/live-stats', [ConvocationController::class, 'liveStats']);
        Route::get('/{examId}/details', [ConvocationController::class, 'getDetails']);
        Route::post('/{examId}/update-seating-status', [ConvocationController::class, 'updateSeatingStatus']);
        Route::post('/{examId}/batch-update-attendance', [ConvocationController::class, 'batchUpdateAttendance']);
        Route::post('/{examId}/save-signature', [ConvocationController::class, 'saveExamSignature']);

        // [AUDIT ROUTE-01] Fixed: duplicate notify-absents route removed (was registered twice)
        Route::post('/{examId}/notify-absents', [ConvocationController::class, 'notifyAbsents']);
        Route::post('/{examId}/generate-convocations', [ConvocationController::class, 'generate']);
        Route::post('/{examId}/send-emails', [ConvocationController::class, 'sendEmails']);

        // Student endpoints
        Route::get('/student/{studentId}', [ConvocationController::class, 'getStudentConvocations']);
        Route::get('/student/{id}/download', [PdfExportController::class, 'studentConvocationPdf']);
        Route::get('/student/{id}/preview', [PdfExportController::class, 'studentConvocationPreview']);

        // Surveillant endpoints
        Route::get('/surveillant/{id}/download', [PdfExportController::class, 'surveillantConvocationPdf']);
        Route::get('/surveillant/{id}/preview', [PdfExportController::class, 'surveillantConvocationPreview']);

        // Batch actions
        Route::post('/session/{sessionId}/batch-pdf', [PdfExportController::class, 'batchPdf']);
        Route::post('/session/{sessionId}/send-batch-emails', [ConvocationController::class, 'sendBatchEmails']);
        Route::post('/session/{sessionId}/queue-batch-emails', [ConvocationController::class, 'queueBatchEmails']);
        Route::get('/session/{sessionId}/email-batch-status', [ConvocationController::class, 'emailBatchStatus']);
        Route::post('/session/{sessionId}/retry-failed-emails', [ConvocationController::class, 'retryFailedEmails']);
        Route::get('/session/{sessionId}/proctor-equity', [ConvocationController::class, 'proctorEquity']);
        Route::post('/session/{sessionId}/surveillants-batch-pdf', [PdfExportController::class, 'batchDownloadSurveillantsPdf']);
        Route::post('/session/{sessionId}/send-batch-surveillants-emails', [ConvocationController::class, 'sendBatchSurveillantsEmails']);
        Route::post('/session/{sessionId}/send-batch-surveillants-whatsapp', [ConvocationController::class, 'sendBatchSurveillantsWhatsApp']);
    });

    Route::prefix('admin/exams/{exam}/convocations')->group(function () {
        Route::get('/', [AdminExamConvocationController::class, 'index']);
        Route::post('/generate', [AdminExamConvocationController::class, 'generate']);
        Route::post('/publish', [AdminExamConvocationController::class, 'publish']);
    });
    Route::get('/admin/exam-planning/{examId}/live-stats', [ConvocationController::class, 'liveStats']);

    // Convocations Lifecycle
    Route::prefix('convocations')->group(function () {
        Route::post('/room-flash-alert', [ConvocationController::class, 'roomFlashAlert']);
        Route::post('/generate-session', [ConvocationController::class, 'generateSession']);
        Route::post('/publish-session', [ConvocationController::class, 'publishSession']);
        Route::post('/send-session', [ConvocationController::class, 'sendSession']);
        Route::post('/session/{sessionId}/campus-sms', [ConvocationController::class, 'sendCampusAlerts']);
        Route::get('/session/{sessionId}/stats', [ConvocationController::class, 'sessionStats']);
        Route::get('/session/{sessionId}/live-stats', [ConvocationController::class, 'globalLiveStats']);
        Route::get('/session/{sessionId}/list', [ConvocationController::class, 'sessionList']);
        Route::post('/surveillances/{id}/confirm', [ConvocationController::class, 'confirmSurveillance']);
        Route::post('/surveillances/batch-confirm', [ConvocationController::class, 'confirmSurveillance']);

        Route::get('/{reference}/verify', [ConvocationController::class, 'verify']);
        Route::post('/{reference}/present', [ConvocationController::class, 'markPresent']);
        Route::get('/scan-verify/{qrToken}', [ConvocationController::class, 'scanVerify']);
        Route::post('/update-attendance/{qrToken}', [ConvocationController::class, 'updateAttendanceStatus']);
    });

    // Exam Incidents & Discipline
    Route::prefix('exam-incidents')->group(function () {
        Route::get('/', [ExamIncidentController::class, 'index']);
        Route::post('/', [ExamIncidentController::class, 'store']);
        Route::get('/{id}/download-pdf', [ExamIncidentController::class, 'downloadPdf']);
    });

    // Discipline Council Routes
    Route::get('/discipline', [ExamIncidentController::class, 'index']);
    Route::post('/discipline', [ExamIncidentController::class, 'store']);
    Route::get('/discipline/students-list', [ExamIncidentController::class, 'studentsList']);
    Route::post('/discipline/seed-samples', [ExamIncidentController::class, 'seedSamples']);
    Route::post('/discipline/{id}/convoke', [ExamIncidentController::class, 'convoke']);
    Route::post('/discipline/{id}/decide', [ExamIncidentController::class, 'decide']);
    Route::delete('/discipline/{id}', [ExamIncidentController::class, 'destroy']);

    Route::get('/discipline/batch-pdf', [PdfExportController::class, 'batchDisciplinePdf']);
    Route::get('/discipline/{id}/convocation-pdf', [PdfExportController::class, 'convocationDisciplinePdf']);
    Route::get('/discipline/{id}/decision-pdf', [PdfExportController::class, 'decisionDisciplinePdf']);

    // Admin prefix alias for discipline
    Route::prefix('admin/discipline')->group(function () {
        Route::get('/', [ExamIncidentController::class, 'index']);
        Route::post('/', [ExamIncidentController::class, 'store']);
        Route::get('/students-list', [ExamIncidentController::class, 'studentsList']);
        Route::post('/seed-samples', [ExamIncidentController::class, 'seedSamples']);
        Route::get('/batch-pdf', [PdfExportController::class, 'batchDisciplinePdf']);
        Route::get('/{id}/convocation-pdf', [PdfExportController::class, 'convocationDisciplinePdf']);
        Route::get('/{id}/decision-pdf', [PdfExportController::class, 'decisionDisciplinePdf']);
        Route::post('/{id}/convoke', [ExamIncidentController::class, 'convoke']);
        Route::post('/{id}/decide', [ExamIncidentController::class, 'decide']);
        Route::delete('/{id}', [ExamIncidentController::class, 'destroy']);
    });

    // Exam Analytics & Cartography Route
    Route::get('/exam-analytics', [ExamIncidentController::class, 'examAnalytics']);
    Route::get('/analytics', [ExamIncidentController::class, 'globalAnalytics']);
    Route::post('/exams/{id}/pv/lock', [ExamIncidentController::class, 'lockPv']);
    Route::post('/exams/{exam}/custody-transition', [ExamPlanningController::class, 'recordCustodyTransition']);
    Route::get('/exam-absences/justifications', [ExamIncidentController::class, 'listAbsenceJustifications']);
    Route::get('/exam-absences/justifications/{id}/certificate', [ExamIncidentController::class, 'downloadAbsenceCertificate']);
    Route::post('/exam-absences/justifications/{id}/decide', [ExamIncidentController::class, 'decideAbsenceJustification']);

    // Retakes
    Route::prefix('retakes')->group(function () {
        Route::get('/', [RetakeController::class, 'index']);
        Route::get('/legacy', [RetakeController::class, 'legacy']);
        Route::patch('/{id}/year', [RetakeController::class, 'reconcileYear']);
        Route::patch('/{id}/status', [RetakeController::class, 'updateStatus']);
        Route::post('/bulk-status', [RetakeController::class, 'bulkUpdateStatus']);          // #4 Bulk
        Route::post('/{id}/upload-justification', [RetakeController::class, 'uploadJustification']); // #6 Upload
    });

    // Professor Availability
    Route::prefix('professor-availability')->group(function () {
        Route::get('/', [ProfessorAvailabilityController::class, 'index']);
        Route::post('/alert', [ProfessorAvailabilityController::class, 'alert']);
    });

    // Blockchain Certification
    Route::prefix('admin/blockchain')->group(function () {
        Route::get('/certificates/{id}/pdf', [AdminBlockchainController::class, 'exportRecord']);
        Route::get('/certificates', [AdminBlockchainController::class, 'getLedger']);
        Route::post('/certify-promo', [AdminBlockchainController::class, 'certifyPromo']);
        Route::post('/verify', [AdminBlockchainController::class, 'verify']);
    });
    Route::prefix('blockchain')->group(function () {
        Route::get('/certificates', [AdminBlockchainController::class, 'getLedger']);
        Route::post('/certify-promo', [AdminBlockchainController::class, 'certifyPromo']);
        Route::post('/verify', [AdminBlockchainController::class, 'verify']);
    });

    // Course Evaluations Quality Management
    Route::prefix('course-evaluations')->group(function () {
        Route::get('/stats', [AdminCourseEvaluationController::class, 'getStats']);
        Route::post('/toggle-campaign', [AdminCourseEvaluationController::class, 'toggleCampaign']);
    });

    // Schedule Change Requests
    Route::prefix('schedule-change-requests')->group(function () {
        Route::get('/', [ScheduleChangeRequestController::class, 'index']);
        Route::post('/batch-report', [ScheduleChangeRequestController::class, 'storeBatchReport']);
        Route::patch('/{id}/status', [ScheduleChangeRequestController::class, 'updateStatus']);
    });

    // Admin — Absence Justifications Management
    Route::prefix('admin/absences-justifications')->middleware('require-admin-2fa')->group(function () {
        Route::get('/', [AbsenceJustificationController::class, 'index']);
        Route::patch('/{absenceJustification}/status', [AbsenceJustificationController::class, 'updateStatus']);
        Route::delete('/{absenceJustification}', [AbsenceJustificationController::class, 'destroy']);
    });

    // Analytics & AI
    Route::prefix('analytics')->group(function () {
        Route::get('/at-risk-students', [AnalyticsController::class, 'getAtRiskStudents']);
        Route::get('/article14-risk', [AnalyticsController::class, 'getArticle14Risk']);
        Route::get('/absenteeism-by-filiere', [AnalyticsController::class, 'getAbsenteeismByFiliere']);

    });

    // Anti-Fraud Documents & PDFs
    Route::prefix('documents')->group(function () {
        Route::get('/verify/{token}', [DocumentController::class, 'verify']);

        // PDF Previews
        Route::get('/preview/releve-notes', [PdfExportController::class, 'releveNotes']);
    });

    // Admin — Document Requests Management
    Route::prefix('admin/document-requests')->middleware('require-admin-2fa')->group(function () {
        Route::get('/', [AdminDocumentRequestController::class, 'index']);
        Route::match(['put', 'patch'], '/{documentRequest}/status', [AdminDocumentRequestController::class, 'updateStatus']);
        Route::post('/{documentRequest}/generate', [AdminDocumentRequestController::class, 'generate']);
        Route::get('/{documentRequest}/download', [AdminDocumentRequestController::class, 'download']);
    });

    // Admin — Document Types Management
    Route::apiResource('admin/document-types', AdminDocumentTypeController::class)->middleware('require-admin-2fa');

    // Admissions / TAFEM
    Route::prefix('admissions')->group(function () {
        Route::post('/campaigns/{campaignId}/calculate-seuil', [AdmissionCampaignController::class, 'calculateSeuil']);
    });

    // [AUDIT ROUTE-01] Chatbot, alumni, REST, and dashboard routes moved to shared.php
    // [AUDIT ROUTE-02] Dead vacataire-manager group (all-commented) removed
    // [AUDIT ROUTE-03] Removed duplicate student-portal routes: grades/schedule/absences already handled under v1/student-portal in student.php

    // Admin Academic Pilotage Dashboard
    Route::get('/pilotage/dashboard', [PilotageController::class, 'getAcademicPilotageDashboard']);
    Route::get('/admin/pilotage/dashboard', [PilotageController::class, 'getAcademicPilotageDashboard']);
    Route::get('/admin/pilotage/cockpit', [PilotageController::class, 'getDirectionCockpit']);

    // [AUDIT ROUTE-01] Dashboard routes (stats, search, timeline, pilotage) live in shared.php
    // Admin-exclusive APOGEE Academic Engine routes kept here:
    Route::prefix('dashboard')->group(function () {
        Route::post('/academic/grade-periods', [ApogeeEngineController::class, 'openGradePeriod']);
        Route::post('/academic/deliberation/run', [ApogeeEngineController::class, 'runDeliberation']);
        Route::get('/academic/reports/{type}', [AcademicReportController::class, 'generate']);
    });

    // [AUDIT ROUTE-01] /timetable/export duplicate removed (already in shared.php)
    // ---------------------------------------------------------
    // GENERATION DE DOCUMENTS PDF (DomPDF)
    // ---------------------------------------------------------
    Route::get('/admin/convocations/print-session', [PdfExportController::class, 'printSession']);
    Route::get('/admin/convocations/print-professors', [PdfExportController::class, 'printProfessors']);
    Route::get('/professor/exams/{exam}/pv/pdf', [ExamPdfController::class, 'pvExamen']);
    Route::get('/admin/pv-globaux/pdf', [PdfExportController::class, 'pvGlobal']);
    Route::get('/admin/students/{id}/releve-notes/{year}', [PdfExportController::class, 'releveNotes']);
    Route::get('/admin/students/{id}/attestation-reussite/{year}', [PdfExportController::class, 'attestationReussite']);
    Route::get('/admin/exams/{exam}/attendance-sheet', [PdfExportController::class, 'attendanceSheet']);
    Route::get('/admin/reports/absences', [PdfExportController::class, 'rapportAbsences']);
    Route::get('/admin/schedules/export/group-pdf', [PdfExportController::class, 'exportScheduleGroupPdf']);
    Route::get('/admin/exams/{exam}/live-attendance/pdf', [PdfExportController::class, 'liveAttendancePdf']);
    Route::get('/admin/exams/{exam}/display-list/pdf', [PdfExportController::class, 'displayList']);
    Route::post('/professor-assignments/notify', [PdfExportController::class, 'notifyProfessorAssignment']);
    Route::post('/professor-assignments/carry-forward', [ProfessorAssignmentController::class, 'carryForward']);
    Route::get('/professor-assignments/orders-zip', [PdfExportController::class, 'exportProfessorOrdersZip']);

    Route::get('/admin/api/filieres/{id}/groups', [InternalApiController::class, 'filiereGroups']);
    Route::get('/admin/api/groups/{id}/modules', [InternalApiController::class, 'groupModules']);
    Route::get('/admin/api/rooms/{id}/availability', [InternalApiController::class, 'roomAvailability']);
    Route::get('/admin/exams/api/calendar', [InternalApiController::class, 'examCalendar']);
    Route::get('/admin/timetable/calendar-events', [InternalApiController::class, 'timetableEvents']);
    Route::get('/admin/exams/{exam}/live-attendance/stats', [InternalApiController::class, 'liveAttendanceStats']);
    Route::post('/admin/schedules/makeup/suggest', [InternalApiController::class, 'suggestMakeup']);
    Route::post('/classroom/ai/tutor', [AiFeatureController::class, 'tutor']);

    // Admin Guichet & Analytics
    Route::get('/admin/analytics', [AdminAnalyticsController::class, 'index']);
    Route::get('/admin/document-requests', [AdminDocumentRequestController::class, 'index']);
    Route::post('/admin/document-requests/quick-generate', [AdminDocumentRequestController::class, 'quickGenerate']);
    Route::match(['put', 'patch'], '/admin/document-requests/{documentRequest}/status', [AdminDocumentRequestController::class, 'updateStatus']);
    Route::match(['put', 'patch'], '/admin/professor-document-requests/{id}/status', [AdminDocumentRequestController::class, 'updateProfessorStatus']);
    Route::post('/admin/professor-document-requests/{id}/correct-dates', [AdminDocumentRequestController::class, 'correctDates']);
    Route::post('/admin/document-requests/{documentRequest}/generate', [AdminDocumentRequestController::class, 'generate']);
    Route::get('/admin/document-requests/{id}/download', [AdminDocumentRequestController::class, 'download']);
    Route::get('/admin/document-requests/{id}/preview', [AdminDocumentRequestController::class, 'preview']);
    Route::post('/admin/document-requests/{documentRequest}/send-email-notification', [AdminDocumentRequestController::class, 'sendEmailNotification']);

    // Admin Absences & Justifications (With and Without /admin prefix)
    Route::get('/absences-justifications', [AbsenceJustificationController::class, 'index']);
    Route::patch('/absences-justifications/{absenceJustification}/status', [AbsenceJustificationController::class, 'updateStatus']);
    Route::delete('/absences-justifications/{absenceJustification}', [AbsenceJustificationController::class, 'destroy']);
    Route::get('/absences', [AbsenceJustificationController::class, 'index']);
    Route::patch('/absences/{absenceJustification}/status', [AbsenceJustificationController::class, 'updateStatus']);
    Route::delete('/absences/{absenceJustification}', [AbsenceJustificationController::class, 'destroy']);

    Route::get('/admin/absences-justifications', [AbsenceJustificationController::class, 'index']);
    Route::patch('/admin/absences-justifications/{absenceJustification}/status', [AbsenceJustificationController::class, 'updateStatus']);
    Route::delete('/admin/absences-justifications/{absenceJustification}', [AbsenceJustificationController::class, 'destroy']);
    Route::get('/admin/absences', [AbsenceJustificationController::class, 'index']);
    Route::patch('/admin/absences/{absenceJustification}/status', [AbsenceJustificationController::class, 'updateStatus']);
    Route::delete('/admin/absences/{absenceJustification}', [AbsenceJustificationController::class, 'destroy']);
});

// Authenticated document streaming and previously exposed admin endpoints
$staffRoles = 'role:admin|super-admin|institution-admin|director|scolarite|pedagogy-officer|pedagogy_officer|department-head|filiere-head|professor|vacataire|finance-officer|hr-officer|library-manager|discipline-committee';

Route::middleware(['auth:sanctum', 'institution.context', $staffRoles])->group(function () {
    Route::get('/students/{student}/transcript', [StudentTranscriptController::class, 'generateForAdmin']);
    Route::get('/admin/students/{student}/transcript', [StudentTranscriptController::class, 'generateForAdmin']);
    Route::get('/v1/admin/students/{student}/transcript', [StudentTranscriptController::class, 'generateForAdmin']);
    Route::get('/students/bulk-export-zip', [AdminDocumentRequestController::class, 'bulkExportZip']);
    Route::get('/admin/students/bulk-export-zip', [AdminDocumentRequestController::class, 'bulkExportZip']);
    Route::get('/v1/admin/students/bulk-export-zip', [AdminDocumentRequestController::class, 'bulkExportZip']);
    // Background (queued) exports — status polling & download, private to the launching user
    Route::get('/export-jobs', [ExportJobController::class, 'index']);
    Route::get('/export-jobs/{uuid}', [ExportJobController::class, 'show'])->whereUuid('uuid');
    Route::get('/export-jobs/{uuid}/download', [ExportJobController::class, 'download'])->whereUuid('uuid');
    Route::get('/document-requests/{id}/preview', [AdminDocumentRequestController::class, 'preview']);
    Route::get('/document-requests/{id}/download', [AdminDocumentRequestController::class, 'download']);
    Route::get('/admin/document-requests/{id}/preview', [AdminDocumentRequestController::class, 'preview']);
    Route::get('/admin/document-requests/{id}/download', [AdminDocumentRequestController::class, 'download']);
    Route::get('/v1/admin/document-requests/{id}/preview', [AdminDocumentRequestController::class, 'preview']);
    Route::get('/v1/admin/document-requests/{id}/download', [AdminDocumentRequestController::class, 'download']);
    Route::post('/document-requests/bulk-approve', [AdminDocumentRequestController::class, 'bulkApprove']);
    Route::post('/admin/document-requests/bulk-approve', [AdminDocumentRequestController::class, 'bulkApprove']);
    Route::post('/v1/admin/document-requests/bulk-approve', [AdminDocumentRequestController::class, 'bulkApprove']);
    Route::get('/professor-assignments/ordre-de-service-pdf', [PdfExportController::class, 'exportProfessorOrdreDeServicePdf']);
    Route::post('/professor-assignments/ordre-de-service-pdf', [PdfExportController::class, 'exportProfessorOrdreDeServicePdfFromBody']);
    Route::get('/admin/professor-assignments/ordre-de-service-pdf', [PdfExportController::class, 'exportProfessorOrdreDeServicePdf']);
    Route::post('/admin/professor-assignments/ordre-de-service-pdf', [PdfExportController::class, 'exportProfessorOrdreDeServicePdfFromBody']);
    Route::get('/v1/professor-assignments/ordre-de-service-pdf', [PdfExportController::class, 'exportProfessorOrdreDeServicePdf']);
    Route::post('/v1/professor-assignments/ordre-de-service-pdf', [PdfExportController::class, 'exportProfessorOrdreDeServicePdfFromBody']);
    Route::get('/v1/admin/professor-assignments/ordre-de-service-pdf', [PdfExportController::class, 'exportProfessorOrdreDeServicePdf']);
    Route::post('/v1/admin/professor-assignments/ordre-de-service-pdf', [PdfExportController::class, 'exportProfessorOrdreDeServicePdfFromBody']);
    Route::get('/v1/admin/professors/{professor}/ordre-de-service-pdf', [PdfExportController::class, 'downloadProfessorOrdreDeServicePdf']);
    Route::get('/admin/professors/{professor}/ordre-de-service-pdf', [PdfExportController::class, 'downloadProfessorOrdreDeServicePdf']);
    Route::get('/v1/me/ordre-de-service-pdf', [PdfExportController::class, 'downloadMyOrdreDeServicePdf']);
    Route::get('/me/ordre-de-service-pdf', [PdfExportController::class, 'downloadMyOrdreDeServicePdf']);

    Route::get('/departments/arrete-nomination-pdf', [PdfExportController::class, 'exportArreteNominationPdf']);
    Route::get('/admin/departments/arrete-nomination-pdf', [PdfExportController::class, 'exportArreteNominationPdf']);
    Route::get('/v1/departments/arrete-nomination-pdf', [PdfExportController::class, 'exportArreteNominationPdf']);
    Route::get('/v1/admin/departments/arrete-nomination-pdf', [PdfExportController::class, 'exportArreteNominationPdf']);
    Route::get('/v1/admin/departments/{department}/arrete-nomination-pdf', [PdfExportController::class, 'downloadDepartmentArreteNominationPdf']);
    Route::get('/admin/departments/{department}/arrete-nomination-pdf', [PdfExportController::class, 'downloadDepartmentArreteNominationPdf']);

    Route::get('/filieres/maquette-pdf', [PdfExportController::class, 'exportMaquetteFilierePdf']);
    Route::get('/admin/filieres/maquette-pdf', [PdfExportController::class, 'exportMaquetteFilierePdf']);
    Route::get('/v1/filieres/maquette-pdf', [PdfExportController::class, 'exportMaquetteFilierePdf']);
    Route::get('/v1/admin/filieres/maquette-pdf', [PdfExportController::class, 'exportMaquetteFilierePdf']);
    Route::get('/filieres/maquette pdf', [PdfExportController::class, 'exportMaquetteFilierePdf']);
    Route::get('/v1/filieres/maquette pdf', [PdfExportController::class, 'exportMaquetteFilierePdf']);
    Route::get('/admin/filieres/maquette pdf', [PdfExportController::class, 'exportMaquetteFilierePdf']);
    Route::get('/v1/admin/filieres/maquette pdf', [PdfExportController::class, 'exportMaquetteFilierePdf']);
    Route::get('/filieres/maquette_pdf', [PdfExportController::class, 'exportMaquetteFilierePdf']);
    Route::get('/v1/filieres/maquette_pdf', [PdfExportController::class, 'exportMaquetteFilierePdf']);
    Route::get('/admin/filieres/maquette_pdf', [PdfExportController::class, 'exportMaquetteFilierePdf']);
    Route::get('/v1/admin/filieres/maquette_pdf', [PdfExportController::class, 'exportMaquetteFilierePdf']);

    Route::get('/modules/syllabique-pdf', [PdfExportController::class, 'exportSyllabiqueModulePdf']);
    Route::get('/admin/modules/syllabique-pdf', [PdfExportController::class, 'exportSyllabiqueModulePdf']);
    Route::get('/v1/modules/syllabique-pdf', [PdfExportController::class, 'exportSyllabiqueModulePdf']);
    Route::get('/v1/admin/modules/syllabique-pdf', [PdfExportController::class, 'exportSyllabiqueModulePdf']);

    Route::get('/modules/pv-accreditation-pdf', [PdfExportController::class, 'exportPvAccreditationModulePdf']);
    Route::get('/admin/modules/pv-accreditation-pdf', [PdfExportController::class, 'exportPvAccreditationModulePdf']);
    Route::get('/v1/modules/pv-accreditation-pdf', [PdfExportController::class, 'exportPvAccreditationModulePdf']);
    Route::get('/v1/admin/modules/pv-accreditation-pdf', [PdfExportController::class, 'exportPvAccreditationModulePdf']);

    // Émargement — id only in path, no PII query string (CIN/CNE/filière)
    Route::get('/v1/admin/exams/{exam}/emargement-pdf', [PdfExportController::class, 'exportExamEmargementPdf']);
    Route::get('/admin/exams/{exam}/emargement-pdf', [PdfExportController::class, 'exportExamEmargementPdf']);
    Route::get('/v1/admin/groups/{group}/emargement-pdf', [PdfExportController::class, 'exportGroupEmargementPdf']);
    Route::get('/admin/groups/{group}/emargement-pdf', [PdfExportController::class, 'exportGroupEmargementPdf']);
    // Legacy query-string URLs — hard-disabled (410)
    Route::get('/groups/emargement-pdf', [PdfExportController::class, 'exportEmargementGroupePdf']);
    Route::get('/admin/groups/emargement-pdf', [PdfExportController::class, 'exportEmargementGroupePdf']);
    Route::get('/v1/groups/emargement-pdf', [PdfExportController::class, 'exportEmargementGroupePdf']);
    Route::get('/v1/admin/groups/emargement-pdf', [PdfExportController::class, 'exportEmargementGroupePdf']);

    Route::get('/v1/admin/students/{student}/attestation-pdf', [PdfExportController::class, 'downloadAttestationInscriptionPdf']);
    Route::get('/admin/students/{student}/attestation-pdf', [PdfExportController::class, 'downloadAttestationInscriptionPdf']);

    Route::get('/enrollments/attestation-pdf', [PdfExportController::class, 'exportAttestationInscriptionPdf']);
    Route::post('/enrollments/attestation-pdf', [PdfExportController::class, 'exportAttestationInscriptionPdfFromBody']);
    Route::get('/admin/enrollments/attestation-pdf', [PdfExportController::class, 'exportAttestationInscriptionPdf']);
    Route::post('/admin/enrollments/attestation-pdf', [PdfExportController::class, 'exportAttestationInscriptionPdfFromBody']);
    Route::get('/v1/enrollments/attestation-pdf', [PdfExportController::class, 'exportAttestationInscriptionPdf']);
    Route::post('/v1/enrollments/attestation-pdf', [PdfExportController::class, 'exportAttestationInscriptionPdfFromBody']);
    Route::get('/v1/admin/enrollments/attestation-pdf', [PdfExportController::class, 'exportAttestationInscriptionPdf']);
    Route::post('/v1/admin/enrollments/attestation-pdf', [PdfExportController::class, 'exportAttestationInscriptionPdfFromBody']);

    // ── Reçu de Dépôt Complémentaire (document apporté après inscription initiale)
    Route::get('/enrollments/recu-depot-comp', [PdfExportController::class, 'downloadRecepisseDepotPdf']);
    Route::get('/admin/enrollments/recu-depot-comp', [PdfExportController::class, 'downloadRecepisseDepotPdf']);
    Route::get('/v1/enrollments/recu-depot-comp', [PdfExportController::class, 'downloadRecepisseDepotPdf']);
    Route::get('/v1/admin/enrollments/recu-depot-comp', [PdfExportController::class, 'downloadRecepisseDepotPdf']);

    Route::get('/tafem/etiquettes-pdf', [PdfExportController::class, 'exportEtiquettesTableTafemPdf']);
    Route::get('/admin/tafem/etiquettes-pdf', [PdfExportController::class, 'exportEtiquettesTableTafemPdf']);
    Route::get('/v1/tafem/etiquettes-pdf', [PdfExportController::class, 'exportEtiquettesTableTafemPdf']);
    Route::get('/v1/admin/tafem/etiquettes-pdf', [PdfExportController::class, 'exportEtiquettesTableTafemPdf']);

    // ──────────────────────────────────────────────────────────────────────────────
    // AI Chatbot (Gemini) — Student & Admin Assistant
    // ──────────────────────────────────────────────────────────────────────────────
    Route::post('/ai/chat', [StudentChatbotController::class, 'chat']);
    Route::post('/admin/ai/chat', [StudentChatbotController::class, 'chat']);

    // ──────────────────────────────────────────────────────────────────────────────
    // Alertes Centralisées
    // ──────────────────────────────────────────────────────────────────────────────
    Route::get('/admin/alerts', [AdminAlertsController::class, 'getAlerts']);

    // ──────────────────────────────────────────────────────────────────────────────
    // Rapport Ministère MESRSFC
    // ──────────────────────────────────────────────────────────────────────────────
    Route::get('/admin/ministry-report', [AdminMinistryReportController::class, 'getReport']);
    Route::get('/admin/ministry-report/pdf', [AdminMinistryReportController::class, 'exportPdf']);

    // ──────────────────────────────────────────────────────────────────────────────
    // Calendrier Académique
    // ──────────────────────────────────────────────────────────────────────────────
    Route::get('/admin/academic-calendar/events', function () {
        try {
            $events = [];

            // Exams
            if (Schema::hasTable('exams')) {
                $exams = DB::table('exams')
                    ->join('modules', 'exams.module_id', '=', 'modules.id')
                    ->select('exams.id', 'modules.name as title', 'exams.date as start', 'exams.start_time', 'exams.end_time')
                    ->get();
                foreach ($exams as $e) {
                    $events[] = [
                        'id' => 'exam-'.$e->id,
                        'title' => '📝 '.$e->title,
                        'start' => $e->start,
                        'type' => 'exam',
                        'color' => '#ef4444',
                    ];
                }
            }

            // Holidays
            if (Schema::hasTable('academic_holidays')) {
                $holidays = DB::table('academic_holidays')
                    ->select('id', 'name as title', 'start_date as start', 'end_date as end')
                    ->get();
                foreach ($holidays as $h) {
                    $events[] = [
                        'id' => 'holiday-'.$h->id,
                        'title' => '🏖️ '.$h->title,
                        'start' => $h->start,
                        'end' => $h->end,
                        'type' => 'holiday',
                        'color' => '#10b981',
                    ];
                }
            }

            // PFE Soutenances
            if (Schema::hasTable('final_projects')) {
                $soutenances = DB::table('final_projects')
                    ->whereNotNull('soutenance_date')
                    ->select('id', 'title', 'soutenance_date as start')
                    ->get();
                foreach ($soutenances as $s) {
                    $events[] = [
                        'id' => 'pfe-'.$s->id,
                        'title' => '🎓 Soutenance PFE — '.$s->title,
                        'start' => $s->start,
                        'type' => 'soutenance',
                        'color' => '#8b5cf6',
                    ];
                }
            }

            return response()->json(['success' => true, 'events' => $events]);
        } catch (Exception $e) {
            return response()->json(['success' => true, 'events' => [], 'error' => 'Une erreur interne est survenue.']);
        }
    });

    // ──────────────────────────────────────────────────────────────────────────────
    // PFE Workflow
    // ──────────────────────────────────────────────────────────────────────────────
    Route::get('/admin/pfe/workflow', function (Request $request) {
        try {
            $table = Schema::hasTable('final_projects') ? 'final_projects' : null;
            if (! $table) {
                return response()->json(['success' => true, 'stages' => [], 'stats' => []]);
            }

            $institutionId = $request->user()?->institution_id;

            $allPfe = DB::table($table)
                ->leftJoin('students', $table.'.student_id', '=', 'students.id')
                ->leftJoin('users as su', 'students.user_id', '=', 'su.id')
                ->leftJoin('users as prof', $table.'.supervisor_id', '=', 'prof.id')
                ->leftJoin('professors as prf', $table.'.supervisor_id', '=', 'prf.id')
                ->leftJoin('users as prof_user', 'prf.user_id', '=', 'prof_user.id')
                ->when($institutionId, fn ($q) => $q->where('students.institution_id', $institutionId))
                ->select(
                    $table.'.id',
                    $table.'.title',
                    $table.'.status',
                    $table.'.created_at',
                    $table.'.soutenance_date',
                    'su.name as student_name',
                    DB::raw('COALESCE(prof.name, prof_user.name) as supervisor_name')
                )
                ->orderBy($table.'.created_at', 'desc')
                ->get();

            $stages = [
                'soumis' => $allPfe->whereIn('status', ['submitted', 'pending', 'soumis'])->values(),
                'en_revue' => $allPfe->whereIn('status', ['under_review', 'en_revue', 'reviewing'])->values(),
                'valide' => $allPfe->whereIn('status', ['validated', 'approved', 'valide'])->values(),
                'encadreur_affecte' => $allPfe->whereIn('status', ['assigned', 'in_progress', 'encadre'])->values(),
                'soutenance' => $allPfe->whereIn('status', ['completed', 'soutenu'])->values(),
            ];

            return response()->json([
                'success' => true,
                'stages' => $stages,
                'stats' => [
                    'total' => $allPfe->count(),
                    'soumis' => $stages['soumis']->count(),
                    'en_revue' => $stages['en_revue']->count(),
                    'valides' => $stages['valide']->count(),
                    'en_cours' => $stages['encadreur_affecte']->count(),
                    'soutenus' => $stages['soutenance']->count(),
                ],
            ]);
        } catch (Exception $e) {
            return response()->json(['success' => false, 'error' => 'Une erreur interne est survenue.', 'stages' => [], 'stats' => []]);
        }
    })->middleware('role:admin|super-admin|super_admin|institution-admin|institution_admin|director|scolarite|department-head|filiere-head|professor');

    Route::patch('/admin/pfe/{id}/status', function (Request $request, $id) {
        $validated = $request->validate([
            'status' => 'required|string|max:50|in:submitted,pending,soumis,under_review,en_revue,reviewing,validated,approved,valide,assigned,in_progress,encadre,completed,soutenu,rejected,rejete,defended',
            'supervisor_id' => 'nullable|integer',
        ]);

        try {
            $user = $request->user();
            $table = Schema::hasTable('final_projects') ? 'final_projects' : 'internships';

            $record = DB::table($table)
                ->leftJoin('students', $table.'.student_id', '=', 'students.id')
                ->select($table.'.*', 'students.institution_id as student_institution_id')
                ->where($table.'.id', (int) $id)
                ->first();

            if (! $record) {
                return response()->json(['success' => false, 'message' => 'Projet introuvable.'], 404);
            }

            if ($user?->institution_id && $record->student_institution_id && (int) $record->student_institution_id !== (int) $user->institution_id) {
                return response()->json(['success' => false, 'message' => 'Accès refusé (établissement différent).'], 403);
            }

            $isAdminOrHead = $user && $user->hasAnyRole([
                'admin', 'super-admin', 'super_admin', 'institution-admin', 'institution_admin',
                'director', 'scolarite', 'department-head', 'filiere-head',
            ]);

            if (! $isAdminOrHead) {
                $profId = $user?->professor?->id;
                $isSupervisor = ((int) ($record->supervisor_id ?? 0) === (int) $user?->id)
                    || ($profId && (int) ($record->supervisor_id ?? 0) === (int) $profId);

                $isJuryMember = false;
                if (! $isSupervisor && Schema::hasTable('final_project_juries')) {
                    $isJuryMember = DB::table('final_project_juries')
                        ->where('final_project_id', (int) $id)
                        ->where(function ($q) use ($user, $profId) {
                            $q->where('professor_id', $user?->id);
                            if ($profId) {
                                $q->orWhere('professor_id', $profId);
                            }
                        })
                        ->exists();
                }

                if (! $isSupervisor && ! $isJuryMember) {
                    return response()->json(['success' => false, 'message' => 'Accès refusé : vous n\'êtes ni encadrant ni membre du jury de ce PFE.'], 403);
                }
            }

            $updatePayload = [
                'status' => $validated['status'],
                'updated_at' => now(),
            ];
            if ($isAdminOrHead && array_key_exists('supervisor_id', $validated)) {
                $updatePayload['supervisor_id'] = $validated['supervisor_id'];
            }

            DB::table($table)->where('id', (int) $id)->update($updatePayload);

            return response()->json(['success' => true, 'message' => 'Statut PFE mis à jour.']);
        } catch (Exception $e) {
            return response()->json(['success' => false, 'error' => 'Une erreur interne est survenue.'], 500);
        }
    })->middleware('role:admin|super-admin|super_admin|institution-admin|institution_admin|director|scolarite|department-head|filiere-head|professor');

    // Student Progress Report (full DB pull for one student)
    Route::get('/admin/students/{id}/progress-report', function (Request $request, int $id) {
        try {
            $institutionId = $request->user()->institution_id;
            $student = DB::table('students')
                ->join('users', 'students.user_id', '=', 'users.id')
                ->leftJoin('student_pathways', function ($join) {
                    $join->on('students.id', '=', 'student_pathways.student_id')
                        ->where('student_pathways.is_current', '=', true);
                })
                ->leftJoin('filieres', 'student_pathways.filiere_id', '=', 'filieres.id')
                ->where('students.id', $id)
                ->where('students.institution_id', $institutionId)
                ->select(
                    'students.id', 'students.cne', 'students.student_number as apogee_code',
                    'users.name', 'users.email',
                    'filieres.name as filiere'
                )->first();

            if (! $student) {
                return response()->json(['success' => false, 'message' => 'Étudiant introuvable'], 404);
            }

            $grades = DB::table('grades')
                ->join('assessments', 'grades.assessment_id', '=', 'assessments.id')
                ->join('modules', 'assessments.module_id', '=', 'modules.id')
                ->where('grades.student_id', $id)
                ->where('modules.institution_id', $institutionId)
                ->select('modules.name as module', 'modules.code', 'grades.value as grade', 'assessments.type')
                ->get();

            $absences = DB::table('attendances')
                ->join('attendance_sessions', 'attendances.attendance_session_id', '=', 'attendance_sessions.id')
                ->join('modules', 'attendance_sessions.module_id', '=', 'modules.id')
                ->where('attendances.student_id', $id)
                ->where('modules.institution_id', $institutionId)
                ->whereIn('attendances.status', ['absent', 'excused'])
                ->select('attendance_sessions.session_date as date', 'attendances.is_justified', 'attendances.notes as reason')
                ->orderByDesc('attendance_sessions.session_date')
                ->get();

            $internships = DB::table('internships')
                ->where('student_id', $id)
                ->when(Schema::hasColumn('internships', 'institution_id'), fn ($query) => $query->where('institution_id', $institutionId))
                ->select('company_name', 'status', 'start_date', 'end_date', 'type')
                ->get();

            $clubMemberships = Schema::hasTable('club_members')
                ? DB::table('club_members')
                    ->join('clubs', 'club_members.club_id', '=', 'clubs.id')
                    ->join('students', 'club_members.user_id', '=', 'students.user_id')
                    ->where('students.id', $id)
                    ->where('clubs.institution_id', $institutionId)
                    ->select('clubs.name as club')
                    ->get()
                : collect([]);

            $avgGrade = $grades->avg('grade');
            $totalAbsences = $absences->count();
            $justifiedAbsences = $absences->where('is_justified', true)->count();

            return response()->json([
                'success' => true,
                'student' => $student,
                'summary' => [
                    'average_grade' => round($avgGrade ?? 0, 2),
                    'total_absences' => $totalAbsences,
                    'justified_absences' => $justifiedAbsences,
                    'total_modules' => $grades->count(),
                    'passed_modules' => $grades->where('grade', '>=', 10)->count(),
                ],
                'grades' => $grades,
                'absences' => $absences,
                'internships' => $internships,
                'clubs' => $clubMemberships,
            ]);
        } catch (Exception $e) {
            report($e);

            return response()->json(['success' => false, 'error' => 'Une erreur interne est survenue.'], 500);
        }
    })->middleware('role:admin|super-admin|institution-admin|director');

    // ──────────────────────────────────────────────────────────────────────────────
    // Correction Automatique de Compte-Rendus (Professeurs) & Analyse de Cours (Étudiants)
    // ──────────────────────────────────────────────────────────────────────────────
    Route::post('/professor/ai/grade-report', [ProfessorAiController::class, 'gradeReport']);

    Route::middleware(['auth:sanctum', 'institution.context'])->prefix('v1/admin/substitutions')->group(function () {
        Route::get('/', [ProfessorSubstitutionController::class, 'index']);
        Route::post('/', [ProfessorSubstitutionController::class, 'store']);
        Route::post('/{id}/revoke', [ProfessorSubstitutionController::class, 'revoke']);
    });

    Route::middleware(['role:super-admin|super_admin|institution-admin|institution_admin|director|admin'])->group(function () {
        Route::prefix('v1/admin/roles-permissions')->group(function () {
            Route::get('/data', [AdminRolePermissionController::class, 'getData']);
            Route::post('/users/{user}', [AdminRolePermissionController::class, 'updateUserPermissions']);
            Route::post('/users/{user}/toggle-active', [AdminRolePermissionController::class, 'toggleUserActive']);
            Route::post('/users/{user}/revoke-sessions', [AdminRolePermissionController::class, 'revokeUserSessions']);
        });
        Route::prefix('admin/roles-permissions')->group(function () {
            Route::get('/data', [AdminRolePermissionController::class, 'getData']);
            Route::post('/users/{user}', [AdminRolePermissionController::class, 'updateUserPermissions']);
            Route::post('/users/{user}/toggle-active', [AdminRolePermissionController::class, 'toggleUserActive']);
            Route::post('/users/{user}/revoke-sessions', [AdminRolePermissionController::class, 'revokeUserSessions']);
        });
    });
    // (POST /student/ai/analyze-course déplacé dans routes/api/student.php pour accès étudiant)

    // ──────────────────────────────────────────────────────────────────────────────
    // Nouvelles Fonctionnalités IA Avancées (PFE Matching, Anomalies, Recommandations)
    // ──────────────────────────────────────────────────────────────────────────────
    Route::post('/admin/ai/match-pfe-supervisor', [AdminAiController::class, 'matchPfeSupervisor']);
    Route::get('/admin/ai/grade-anomalies', [AdminAiController::class, 'detectGradeAnomalies']);
    Route::post('/admin/students/{id}/recommendation-letter', [AdminAiController::class, 'generateRecommendationLetter']);

    // ──────────────────────────────────────────────────────────────────────────────
    // Lettres de Recommandation (Workflow Professeur -> Signature & Email ; côté étudiant dans student.php)
    // ──────────────────────────────────────────────────────────────────────────────
    Route::get('/professor/recommendations', [RecommendationLetterController::class, 'getProfessorRequests']);
    Route::post('/professor/recommendations/{id}/approve', [RecommendationLetterController::class, 'approveRequest']);

    // ──────────────────────────────────────────────────────────────────────────────
    // APOGEE Inscriptions Engine & Moteur Paie Vacataires RH/DAF
    // ──────────────────────────────────────────────────────────────────────────────
    Route::post('/academic/candidates/validate', [ApogeeEngineController::class, 'validateCandidate']);
    Route::get('/hr/vacataires/payroll', [ApogeeEngineController::class, 'calculateVacationPayroll'])
        ->middleware(['role:super-admin|institution-admin|director|finance-officer|hr-officer', 'require-admin-2fa']);

    // ──────────────────────────────────────────────────────────────────────────────
    // Inscriptions TAFEM Ministère & Vérification des Dossiers Physiques à l'ENCG Fès
    // ──────────────────────────────────────────────────────────────────────────────
    Route::get('/admin/tafem/ministry-list', [AdmissionController::class, 'getMinistryTafemList']);

    Route::get('/admin/tafem/stats', [AdmissionController::class, 'getTafemStats']);
    Route::get('/admin/admissions/tafem-stats', [AdmissionController::class, 'getTafemStats']);
    Route::get('/admissions/tafem-stats', [AdmissionController::class, 'getTafemStats']);
    Route::get('/admin/tafem/export-deliberation-pdf', [PdfExportController::class, 'exportTafemDeliberationPdf']);
    Route::get('/v1/tafem/export-deliberation-pdf', [PdfExportController::class, 'exportTafemDeliberationPdf']);

    // ── Forensic Audit Trail & CNDP Law 09-08 Compliance ──
    Route::get('/admin/audit-logs', [AuditForensicController::class, 'index']);
    Route::get('/admin/audit-logs/stats', [AuditForensicController::class, 'stats']);
    Route::get('/admin/audit-logs/verify-chain', [AuditForensicController::class, 'verifyChain']);
    Route::get('/admin/audit-logs/export-csv', [AuditForensicController::class, 'exportCsv']);
    Route::get('/admin/audit-logs/export-pdf', [AuditForensicController::class, 'exportPdf']);
    Route::get('/admin/audit-logs/{id}', [AuditForensicController::class, 'show'])->whereNumber('id');
    Route::get('/admin/audit-logs/entity/{type}/{id}', [AuditForensicController::class, 'entityHistory']);
    Route::get('/admin/activity-logs', [AuditForensicController::class, 'index']);
    Route::get('/activity-logs', [AuditForensicController::class, 'index']);
    Route::get('/admin/privacy/requests', [PrivacyController::class, 'adminIndex']);
    Route::patch('/admin/privacy/requests/{id}/status', [PrivacyController::class, 'adminUpdateStatus']);
    Route::post('/students/{student}/biometric-match', [StudentController::class, 'runBiometricMatch']);

    Route::get('/v1/enrollments/scolarite-print-hub', [PdfExportController::class, 'scolaritePrintHub']);
    Route::get('/v1/enrollments/dossier-complet-pdf', [PdfExportController::class, 'exportDossierCompletPdf']);
    Route::get('/v1/assignments/ordre-de-service-pdf/{id}', [PdfExportController::class, 'exportOrdreDeServicePdf']);
    Route::get('/admin/students/engagement-pdf', [PdfExportController::class, 'engagementPdf']);
    Route::get('/admin/students/fiche-medicale-pdf', [PdfExportController::class, 'ficheMedicalePdf']);
    Route::get('/students/engagement-pdf', [PdfExportController::class, 'engagementPdf']);
    Route::get('/students/fiche-medicale-pdf', [PdfExportController::class, 'ficheMedicalePdf']);

    // Cahiers de Texte & Visa Chef de Département / Scolarité
    Route::get('/admin/textbooks', [AdminTextbookController::class, 'index']);
    Route::post('/admin/textbooks/{id}/validate', [AdminTextbookController::class, 'validateSession']);
    Route::get('/v1/admin/textbooks', [AdminTextbookController::class, 'index']);
    Route::post('/v1/admin/textbooks/{id}/validate', [AdminTextbookController::class, 'validateSession']);

    // Réclamations de Notes LMD 48h (Administration / Scolarité)
    Route::post('/admin/grade-publications', [GradeAppealController::class, 'publish']);
    Route::get('/admin/grade-appeals', [GradeAppealController::class, 'index']);
    Route::post('/admin/grade-appeals/{id}/resolve', [GradeAppealController::class, 'resolve']);
    Route::get('/v1/admin/grade-appeals', [GradeAppealController::class, 'index']);
    Route::post('/v1/admin/grade-appeals/{id}/resolve', [GradeAppealController::class, 'resolve']);

    // Orientation & Choix de Spécialité (Simulation & Allocation Gale-Shapley)
    Route::get('/admin/specialty-allocation/simulation', [SpecialtyOrientationController::class, 'adminGetSimulation']);
    Route::post('/admin/specialty-allocation/run', [SpecialtyOrientationController::class, 'adminRunAllocation']);
    Route::post('/admin/specialty-allocation/preview', [SpecialtyOrientationController::class, 'preview']);
    Route::put('/admin/specialty-allocation/campaign', [SpecialtyOrientationController::class, 'configure']);
    Route::put('/admin/specialty-allocation/quotas', [SpecialtyOrientationController::class, 'saveQuotas']);
    Route::get('/v1/admin/specialty-allocation/simulation', [SpecialtyOrientationController::class, 'adminGetSimulation']);
    Route::post('/v1/admin/specialty-allocation/run', [SpecialtyOrientationController::class, 'adminRunAllocation']);

    // Conventions de Stage Tripartites Dématérialisées (Admin)
    Route::get('/admin/internships/conventions', [InternshipConventionController::class, 'adminIndex']);
    Route::post('/admin/internships/{id}/review-convention', [InternshipConventionController::class, 'reviewConvention']);
    Route::get('/admin/internships/{id}/convention-pdf', [InternshipConventionController::class, 'downloadConventionPdf']);
    Route::get('/v1/admin/internships/{id}/convention-pdf', [InternshipConventionController::class, 'downloadConventionPdf']);

    // Diploma Supplement 300 ECTS (Export Officiel Étudiant)
    Route::get('/admin/students/{id}/diploma-supplement/pdf', [DiplomaSupplementController::class, 'download']);
    Route::get('/v1/admin/students/{id}/diploma-supplement/pdf', [DiplomaSupplementController::class, 'download']);

    // Gestion de la Bibliothèque & Fonds Documentaire (Administration & Bibliothécaire)
    Route::prefix('admin/library')->middleware('role:admin|super-admin|institution-admin|director|library-manager')->group(function () {
        Route::get('/stats', [AdminLibraryController::class, 'getStats']);
        Route::get('/books', [AdminLibraryController::class, 'indexBooks']);
        Route::post('/books', [AdminLibraryController::class, 'storeBook']);
        Route::put('/books/{id}', [AdminLibraryController::class, 'updateBook']);
        Route::delete('/books/{id}', [AdminLibraryController::class, 'deleteBook']);
        Route::get('/borrowings', [AdminLibraryController::class, 'indexBorrowings']);
        Route::post('/borrowings', [AdminLibraryController::class, 'storeBorrowing']);
        Route::post('/borrowings/{id}/return', [AdminLibraryController::class, 'returnBorrowing']);
    });
    Route::prefix('v1/admin/library')->middleware('role:admin|super-admin|institution-admin|director|library-manager')->group(function () {
        Route::get('/stats', [AdminLibraryController::class, 'getStats']);
        Route::get('/books', [AdminLibraryController::class, 'indexBooks']);
        Route::post('/books', [AdminLibraryController::class, 'storeBook']);
        Route::put('/books/{id}', [AdminLibraryController::class, 'updateBook']);
        Route::delete('/books/{id}', [AdminLibraryController::class, 'deleteBook']);
        Route::get('/borrowings', [AdminLibraryController::class, 'indexBorrowings']);
        Route::post('/borrowings', [AdminLibraryController::class, 'storeBorrowing']);
        Route::post('/borrowings/{id}/return', [AdminLibraryController::class, 'returnBorrowing']);
    });
});

// ──────────────────────────────────────────────────────────────────────────────
// Agent Communication & Vie Associative (Accès strictement isolé aux Clubs)
// ──────────────────────────────────────────────────────────────────────────────
Route::middleware(['auth:sanctum', 'institution.context', 'role:communication-clubs|admin|super-admin|super_admin|institution-admin|institution_admin|director'])->group(function () {
    Route::get('clubs/communication/overview', [ClubCommunicationController::class, 'overview']);
    Route::post('clubs/communication/clubs', [ClubCommunicationController::class, 'storeClub']);
    Route::get('clubs/communication/students-search', [ClubCommunicationController::class, 'searchStudents']);
    Route::post('clubs/communication/creation-requests/{reqId}/review', [ClubCommunicationController::class, 'reviewClubCreationRequest']);
    Route::post('clubs/communication/passation-requests/{passationId}/review', [ClubCommunicationController::class, 'reviewPassationRequest']);
    Route::post('clubs/communication/annual-programs/{programId}/review', [ClubCommunicationController::class, 'reviewAnnualProgram']);
    Route::get('clubs/communication/activities/{activityId}/post-report-pdf', [ClubCommunicationController::class, 'downloadPostEventReportPdf']);
    Route::get('clubs/communication/activities/{activityId}/post-report-word', [ClubCommunicationController::class, 'downloadPostEventReportWord']);
    Route::get('clubs/communication/activities/{activityId}/archive-zip', [ClubCommunicationController::class, 'exportActivityArchiveZip']);
    Route::get('clubs/communication/activities/{activityId}/technical-sheet-pdf', [ClubCommunicationController::class, 'downloadTechnicalSheetPdf']);
    Route::get('clubs/communication/activities/{activityId}/qr-poster-pdf', [ClubCommunicationController::class, 'downloadQrPosterPdf']);
    Route::post('clubs/communication/activities/{activityId}/scan-ticket', [ClubCommunicationController::class, 'scanIndividualTicket']);
    Route::post('clubs/communication/activities/{activityId}/ai-generate', [ClubCommunicationController::class, 'aiGenerateCommunication']);
    Route::post('clubs/communication/activities/{activityId}/send-survey-email', [ClubCommunicationController::class, 'sendSatisfactionSurveyEmail']);
    Route::post('clubs/communication/activities/{activityId}/remind-club', [ClubCommunicationController::class, 'remindClubForActivity']);
    Route::post('clubs/communication/activities/{activityId}/duplicate', [ClubCommunicationController::class, 'duplicateActivity']);
    Route::patch('clubs/communication/clubs/{clubId}/president', [ClubCommunicationController::class, 'assignClubPresident'])->whereNumber('clubId');
    Route::patch('clubs/communication/clubs/{clubId}/profile', [ClubCommunicationController::class, 'updateClubProfile'])->whereNumber('clubId');
    Route::post('clubs/communication/clubs/{clubId}/logo', [ClubCommunicationController::class, 'uploadClubLogo'])->whereNumber('clubId')->middleware('throttle:uploads');
    Route::post('clubs/communication/clubs/{clubId}/stamp', [ClubCommunicationController::class, 'uploadClubStamp'])->whereNumber('clubId')->middleware('throttle:uploads');
    Route::patch('clubs/communication/clubs/{clubId}/budget', [ClubCommunicationController::class, 'updateClubBudget'])->whereNumber('clubId');
    Route::post('clubs/communication/activities', [ClubCommunicationController::class, 'storeActivity']);
    Route::patch('clubs/communication/activities/{activityId}', [ClubCommunicationController::class, 'updateActivity']);
    Route::post('clubs/communication/activities/{activityId}/poster', [ClubCommunicationController::class, 'uploadPoster'])->middleware('throttle:uploads');
    Route::patch('clubs/communication/activities/{activityId}/poster-review', [ClubCommunicationController::class, 'reviewPoster']);
    Route::post('clubs/communication/activities/{activityId}/expenses', [ClubCommunicationController::class, 'addExpense']);
    Route::patch('clubs/communication/activities/{activityId}/expenses/{expenseId}/receipt-review', [ClubCommunicationController::class, 'reviewExpenseReceipt']);
    Route::delete('clubs/communication/activities/{activityId}/expenses/{expenseId}', [ClubCommunicationController::class, 'deleteExpense']);
    Route::get('clubs/communication/receipts-zip', [ClubCommunicationController::class, 'exportReceiptsZip']);
    Route::post('clubs/communication/activities/{activityId}/photos', [ClubCommunicationController::class, 'uploadPhoto'])->middleware('throttle:uploads');
    Route::delete('clubs/communication/activities/{activityId}/photos/{photoId}', [ClubCommunicationController::class, 'deletePhoto']);
    Route::post('clubs/communication/activities/{activityId}/media-docs', [ClubCommunicationController::class, 'addMediaDoc'])->middleware('throttle:uploads');
    Route::delete('clubs/communication/activities/{activityId}/media-docs/{docId}', [ClubCommunicationController::class, 'deleteMediaDoc']);
    Route::get('clubs/communication/activities/{activityId}/authorization-pdf', [ClubCommunicationController::class, 'downloadAuthorizationPdf']);
    Route::get('clubs/communication/activities/{activityId}/certificate-pdf', [ClubCommunicationController::class, 'downloadCertificatePdf']);
    Route::get('clubs/communication/activities/{activityId}/certificates-batch-pdf', [ClubCommunicationController::class, 'downloadCertificatesBatchPdf']);
    Route::post('clubs/communication/activities/{activityId}/attendees', [ClubCommunicationController::class, 'addManualAttendee']);
    Route::post('clubs/communication/activities/{activityId}/attendees/import-csv', [ClubCommunicationController::class, 'importAttendeesCsv'])->middleware('throttle:uploads');
    Route::post('clubs/communication/activities/{activityId}/send-certificates-email', [ClubCommunicationController::class, 'sendCertificatesEmail']);
    Route::get('clubs/communication/activities/{activityId}/attendance-pdf', [ClubCommunicationController::class, 'downloadAttendanceListPdf']);
    Route::get('clubs/communication/activities/{activityId}/attendance-csv', [ClubCommunicationController::class, 'exportAttendanceCsv']);
    Route::get('clubs/communication/annual-report-pdf', [ClubCommunicationController::class, 'downloadAnnualReportPdf']);
    Route::patch('clubs/communication/applications/{appId}', [ClubCommunicationController::class, 'reviewApplication']);
    Route::post('clubs/communication/clubs/{clubId}/sponsors', [ClubCommunicationController::class, 'addSponsor'])->whereNumber('clubId');
    Route::delete('clubs/communication/clubs/{clubId}/sponsors/{sponsorId}', [ClubCommunicationController::class, 'deleteSponsor'])->whereNumber('clubId');
    Route::get('clubs/communication/clubs/{clubId}/sponsoring-dossier-pdf', [ClubCommunicationController::class, 'downloadSponsoringDossierPdf'])->whereNumber('clubId');
    Route::get('clubs/communication/clubs/{clubId}/passation-pdf', [ClubCommunicationController::class, 'downloadPassationPdf'])->whereNumber('clubId');
    Route::get('clubs/communication/clubs/{clubId}/accreditation-pdf', [ClubCommunicationController::class, 'downloadClubAccreditationPdf'])->whereNumber('clubId');
    Route::get('clubs/communication/clubs/{clubId}/member-badge-pdf', [ClubCommunicationController::class, 'downloadMemberBadgePdf'])->whereNumber('clubId');
    Route::get('clubs/communication/budgets-excel', [ClubCommunicationController::class, 'exportBudgetsExcel']);
    Route::post('clubs/communication/equipment', [ClubCommunicationController::class, 'storeEquipment']);
    Route::post('clubs/communication/equipment/{equipmentId}/loan', [ClubCommunicationController::class, 'loanEquipment']);
    Route::post('clubs/communication/equipment/{equipmentId}/return', [ClubCommunicationController::class, 'returnEquipment']);
    Route::get('clubs/communication/equipment/{equipmentId}/discharge-pdf', [ClubCommunicationController::class, 'downloadEquipmentDischargePdf']);
    Route::delete('clubs/communication/equipment/{equipmentId}', [ClubCommunicationController::class, 'deleteEquipment']);
    Route::post('clubs/communication/messages', [ClubCommunicationController::class, 'storeMessageThread']);
    Route::post('clubs/communication/messages/{threadId}/reply', [ClubCommunicationController::class, 'replyMessageThread']);
    Route::patch('clubs/communication/messages/{threadId}/status', [ClubCommunicationController::class, 'updateMessageThreadStatus']);
    Route::get('communication/clubs/{id}/agrement-pdf', [ClubController::class, 'downloadAgrementPdf'])->whereNumber('id');
    Route::get('communication/room-bookings', [RoomBookingController::class, 'index']);
    Route::put('communication/room-bookings/{id}/status', [RoomBookingController::class, 'updateStatus']);
    Route::get('communication/room-bookings/{id}/autorisation-pdf', [PdfExportController::class, 'exportAutorisationSallePdf']);
});

// Public QR Attendance Check-In, Feedback, Club Showcase, Recruitment, Awards Vote, TV Kiosk & Club Direct Reply (Zero Login)
Route::prefix('admin/global-control')
    ->middleware(['auth:sanctum', 'institution.context', 'role:admin|super-admin|super_admin|institution-admin|institution_admin|director'])
    ->group(function () {
        Route::get('overview', [AdminGlobalControlController::class, 'overview']);
        Route::get('system-health', [AdminGlobalControlController::class, 'systemHealth']);
        Route::post('backup-now', [AdminGlobalControlController::class, 'triggerBackup']);
        Route::get('backups/{filename}/download', [AdminGlobalControlController::class, 'downloadBackup']);
        Route::post('enforce-admin-2fa', [AdminGlobalControlController::class, 'enforceAdmin2fa']);
        Route::get('cndp-audit-pdf', [AdminGlobalControlController::class, 'exportCndpAuditPdf']);
        Route::get('export-csv', [AdminGlobalControlController::class, 'exportSessionsCsv']);
        Route::post('maintenance', [AdminGlobalControlController::class, 'updateMaintenance']);
        Route::post('broadcast', [AdminGlobalControlController::class, 'updateBroadcast']);
        Route::post('users/{userId}/suspend', [AdminGlobalControlController::class, 'suspendUser'])->whereNumber('userId');
        Route::post('users/{userId}/reactivate', [AdminGlobalControlController::class, 'reactivateUser'])->whereNumber('userId');
        Route::post('users/{userId}/force-logout', [AdminGlobalControlController::class, 'forceLogoutUser'])->whereNumber('userId');
        Route::post('ips/block', [AdminGlobalControlController::class, 'blockIp']);
        Route::delete('ips/{id}', [AdminGlobalControlController::class, 'unblockIp'])->whereNumber('id');
    });

Route::prefix('admin/campus-tv')
    ->middleware(['auth:sanctum', 'institution.context', 'role:admin|super-admin|super_admin|institution-admin|institution_admin|director|communication-clubs'])
    ->group(function () {
        Route::get('config', [AdminCampusTvController::class, 'getConfig']);
        Route::put('config', [AdminCampusTvController::class, 'updateConfig']);
        Route::post('slides', [AdminCampusTvController::class, 'storeSlide']);
        Route::patch('slides/{slideId}', [AdminCampusTvController::class, 'updateSlide']);
        Route::post('slides/reorder', [AdminCampusTvController::class, 'reorderSlides']);
        Route::delete('slides/{slideId}', [AdminCampusTvController::class, 'deleteSlide']);
    });

// Public QR Attendance Check-In, Feedback, Club Showcase, Recruitment, Awards Vote, TV Kiosk & Club Direct Reply (Zero Login)
Route::middleware('throttle:30,1')->group(function () {
    Route::get('public/clubs', [ClubCommunicationController::class, 'publicClubsShowcase']);
    Route::post('public/clubs/{clubId}/apply', [ClubCommunicationController::class, 'publicApplyClub'])->whereNumber('clubId');
    Route::post('public/clubs/awards/vote', [ClubCommunicationController::class, 'publicVoteAward']);
    Route::get('public/campus-tv', [ClubCommunicationController::class, 'publicTvDisplay']);
    Route::get('public/club-messages/{token}', [ClubCommunicationController::class, 'publicThreadInfo']);
    Route::post('public/club-messages/{token}/reply', [ClubCommunicationController::class, 'publicThreadReply']);
    Route::get('public/events', [ClubCommunicationController::class, 'publicEventsAgenda']);
    Route::get('public/club-host/{hostToken}', [ClubCommunicationController::class, 'publicHostEventInfo']);
    Route::post('public/club-host/{hostToken}/scan', [ClubCommunicationController::class, 'publicHostScanTicket']);
    Route::post('public/club-host/{hostToken}/manual-checkin', [ClubCommunicationController::class, 'publicHostManualCheckin']);
    Route::get('public/club-events/{token}', [ClubCommunicationController::class, 'publicEventInfo']);
    Route::post('public/club-events/{token}/register', [ClubCommunicationController::class, 'publicEventRegister']);
    Route::post('public/club-events/{token}/checkin', [ClubCommunicationController::class, 'publicEventCheckin']);
    Route::post('public/club-events/{token}/feedback', [ClubCommunicationController::class, 'publicEventFeedback']);
    Route::get('public/club-events/{token}/certificate-pdf', [ClubCommunicationController::class, 'publicCertificatePdf']);
    Route::get('public/club-certificates/{ref}', [ClubCommunicationController::class, 'publicVerifyCertificate']);
});

// ──────────────────────────────────────────────────────────────────────────────
// Public Unauthenticated Endpoints (candidate TAFEM + document verify only)
// ──────────────────────────────────────────────────────────────────────────────
Route::middleware('throttle:20,1')->group(function () {

    Route::get('/public/recepisse-tafem-pdf', [PdfExportController::class, 'exportRecepisseTafemPdf'])->middleware(['auth:sanctum', 'institution.context']);
    Route::get('/public/engagement-pdf', [PdfExportController::class, 'engagementPdf'])->middleware(['auth:sanctum', 'institution.context']);
    Route::get('/public/fiche-medicale-pdf', [PdfExportController::class, 'ficheMedicalePdf'])->middleware(['auth:sanctum', 'institution.context']);
    Route::get('/public/serve-document/{type}/{cne}', [AdmissionController::class, 'serveCandidateDocumentPublic']);
    Route::get('/public/inscription/status', [StudentController::class, 'getInscriptionStatusPublic']);
    Route::post('/public/validate-photo-quality', [StudentController::class, 'validatePhotoQuality'])->middleware('throttle:uploads');
    Route::post('/public/scolarbot/chat', [AiScolarBotController::class, 'chat'])->middleware('throttle:10,1');
    Route::post('/public/convention-sign/{token}', [InternshipConventionController::class, 'publicSignCompany']);
    Route::post('/public/convention-sign/{token}/evaluate', [InternshipConventionController::class, 'publicEvaluateCompany'])->middleware('throttle:10,1');
    Route::get('/public/convention-sign/{token}', [InternshipConventionController::class, 'companyPreview'])->middleware('throttle:20,1');
});

Route::middleware(['auth:sanctum', 'institution.context'])->group(function () {
    Route::get('/public/track-dossier', [AdmissionController::class, 'trackCandidateDossier']);
    Route::post('/public/update-candidate-dossier', [AdmissionController::class, 'updateCandidateDossier']);
    Route::post('/public/upload-candidate-document', [AdmissionController::class, 'uploadCandidateDocument'])->middleware('throttle:uploads');
    Route::delete('/public/delete-candidate-document', [AdmissionController::class, 'deleteCandidateDocument']);
    Route::post('/public/ocr-extract-documents', [AdmissionController::class, 'extractDocumentDataOcr'])->middleware('throttle:ocr');
    Route::post('/public/preinscription', [AdmissionController::class, 'submitOnlinePreinscription']);
    Route::post('/public/send-convocation-email', [AdmissionController::class, 'sendCandidateConvocationEmail'])->middleware('throttle:3,1');
    Route::post('/public/toggle-lock-candidate-dossier', [AdmissionController::class, 'toggleLockCandidateDossier']);
    Route::post('/admin/tafem/verify-physical-dossier', [AdmissionController::class, 'verifyPhysicalDossier']);
    Route::get('/admin/tafem/scan-envelope/{token}', [AdmissionController::class, 'scanEnvelopeQrCode']);
    Route::get('/admin/tafem/enrollment-stats', [AdmissionController::class, 'getEnrollmentStats']);
    Route::get('/admin/tafem/security-daily-list', [AdmissionController::class, 'getSecurityDailyList']);
    Route::post('/admin/tafem/auto-repartition', [AdmissionController::class, 'runAutoRepartition']);
    Route::post('/admin/tafem/promote-waiting-list', [AdmissionController::class, 'promoteWaitingList']);
    Route::get('/admin/security/ledger-verify', [AdminDashboardController::class, 'verifyCryptoLedger']);
    Route::post('/admin/security/ledger-seal', [AdminDashboardController::class, 'sealCryptoLedger'])->middleware('sudo.confirm');
    Route::get('/admin/security/grade-rectifications', [AdminDashboardController::class, 'listGradeRectifications']);
    Route::post('/admin/security/grade-rectifications/{rectificationId}/approve', [AdminDashboardController::class, 'approveGradeRectification'])->middleware('sudo.confirm');
    Route::get('/admin/security/posture-summary', [AdminDashboardController::class, 'getSecurityPostureSummary']);
});
