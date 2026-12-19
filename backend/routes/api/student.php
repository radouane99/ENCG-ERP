<?php

use App\Http\Controllers\Api\Academic\DiplomaSupplementController;
use App\Http\Controllers\Api\Academic\GradeAppealController;
use App\Http\Controllers\Api\Academic\InternshipConventionController;
use App\Http\Controllers\Api\Academic\SpecialtyOrientationController;
use App\Http\Controllers\Api\AiCourseTutorController;
use App\Http\Controllers\Api\AttendanceController;
use App\Http\Controllers\Api\CedocController;
use App\Http\Controllers\Api\ComplaintController;
use App\Http\Controllers\Api\DeliberationController;
use App\Http\Controllers\Api\Mobile\MobileStudentController;
use App\Http\Controllers\Api\OrientationAdvisorController;
use App\Http\Controllers\Api\ReinscriptionController;
use App\Http\Controllers\Api\Student\ClubController;
use App\Http\Controllers\Api\Student\JobOfferController;
use App\Http\Controllers\Api\Student\StudentAbsenceController;
use App\Http\Controllers\Api\Student\StudentAiController;
use App\Http\Controllers\Api\Student\StudentConvocationController;
use App\Http\Controllers\Api\Student\StudentDocumentRequestController;
use App\Http\Controllers\Api\Student\StudentInternshipController;
use App\Http\Controllers\Api\Student\StudentMobilityController;
use App\Http\Controllers\Api\StudentCardController;
use App\Http\Controllers\Api\StudentPortalController;
use App\Http\Controllers\Api\StudentTranscriptController;
use App\Http\Controllers\Api\UnifiedStudentRecordController;
use App\Http\Controllers\Api\UserActionCenterController;
use App\Http\Middleware\EnsureInstitutionContext;
use Illuminate\Support\Facades\Route;

// Mobile App Student Portal API
Route::middleware(['auth:sanctum', 'institution.context', 'role:student', EnsureInstitutionContext::class])->prefix('v1/mobile/student')->group(function () {
    Route::get('/profile', [MobileStudentController::class, 'profile']);
    Route::get('/schedule', [MobileStudentController::class, 'schedule']);
    Route::get('/grades', [MobileStudentController::class, 'grades']);
    Route::get('/card', [StudentCardController::class, 'show']);
    Route::post('/card/preview', [StudentCardController::class, 'preview']);
    Route::post('/card', [StudentCardController::class, 'store']);
    Route::post('/attendance/scan', [AttendanceController::class, 'scanQr']);
});

// Web App Student Portal API (`/v1/...` and `/student-portal/...` — frontend often omits v1)
$studentPortalRoutes = function () {
    Route::get('/actions', [UserActionCenterController::class, 'student']);
    Route::get('/my-dossier', [UnifiedStudentRecordController::class, 'myDossier']);
    Route::get('/dashboard', [StudentPortalController::class, 'getDashboardStats']);
    Route::get('/schedule', [StudentPortalController::class, 'getSchedule']);
    Route::get('/grades', [StudentPortalController::class, 'getGrades']);
    Route::get('/absences', [StudentAbsenceController::class, 'index']);
    Route::post('/absences', [StudentPortalController::class, 'submitAbsence']);
    Route::post('/absences/justify', [StudentPortalController::class, 'submitAbsenceJustification']);
    Route::get('/card', [StudentCardController::class, 'show']);
    Route::post('/card/preview', [StudentCardController::class, 'preview']);
    Route::post('/card', [StudentCardController::class, 'store']);
    Route::get('/portfolio', [StudentPortalController::class, 'getPortfolio']);

    // Apogée Deliberation Engine - Transcript
    Route::get('/transcript', [DeliberationController::class, 'getStudentTranscript']);

    // Student AI Suite
    Route::prefix('ai')->group(function () {
        Route::post('tutor', [StudentAiController::class, 'tutorQuery']);
        Route::get('simulate-grade', [StudentAiController::class, 'simulateGrade']);
        Route::post('simulate-semester', [StudentAiController::class, 'simulateSemesterCompensation']);
        Route::post('lmd-judge', [StudentAiController::class, 'lmdJudge']);
        Route::post('pfe-oral', [StudentAiController::class, 'pfeOral']);
        Route::get('career-recommendations', [StudentAiController::class, 'getCareerRecommendations']);
        Route::post('exam-assistant', [StudentAiController::class, 'examAssistant']);
    });

    // Digital Library & Prêts d'ouvrages
    Route::prefix('library')->group(function () {
        Route::get('/', [StudentPortalController::class, 'getLibraryMaterials']);
        Route::post('/borrow', [StudentPortalController::class, 'borrowBook']);
        Route::post('/extend/{id}', [StudentPortalController::class, 'extendBorrowing']);
    });
    Route::get('/library', [StudentPortalController::class, 'getLibraryMaterials']);

    // Internships
    Route::prefix('internships')->group(function () {
        Route::get('/', [StudentInternshipController::class, 'index']);
        Route::post('/', [StudentInternshipController::class, 'store']);
        Route::post('/{id}/documents', [StudentInternshipController::class, 'uploadDocument']);
    });

    // Convocations (Exams)
    Route::prefix('convocations')->group(function () {
        Route::get('/', [StudentConvocationController::class, 'index']);
        Route::get('/{id}/download', [StudentConvocationController::class, 'download']);
        Route::get('/{id}/wallet-pass', [StudentConvocationController::class, 'walletPass']);
        Route::post('/{id}/declare-absence', [StudentConvocationController::class, 'declareAbsence']);
    });

    // CEDOC Dashboard
    Route::get('/cedoc/dashboard', [CedocController::class, 'getDashboardStats']);

    // Document Requests (Guichet Électronique)
    Route::prefix('document-requests')->group(function () {
        Route::get('/', [StudentDocumentRequestController::class, 'index']);
        Route::post('/', [StudentDocumentRequestController::class, 'store']);
        Route::get('/{id}/preview', [StudentDocumentRequestController::class, 'preview']);
        Route::get('/{id}/download', [StudentDocumentRequestController::class, 'download']);
    });

    Route::get('/complaints', [ComplaintController::class, 'index']);
    Route::post('/complaints', [ComplaintController::class, 'store']);
    Route::get('/complaints/{id}', [ComplaintController::class, 'show']);

    // International Mobility
    Route::prefix('mobility')->group(function () {
        Route::get('/partners', [StudentMobilityController::class, 'getPartners']);
        Route::post('/voeux', [StudentMobilityController::class, 'saveVoeux']);
    });

    // Job Offers & Market
    Route::get('/job-offers', [JobOfferController::class, 'index']);
    Route::post('/job-offers/{jobOffer}/apply', [JobOfferController::class, 'apply'])->middleware('throttle:20,1');

    // Clubs & Vie associative
    Route::prefix('clubs')->group(function () {
        Route::get('/', [ClubController::class, 'index']);
        Route::post('/', [ClubController::class, 'store']);
        Route::post('/{id}/join', [ClubController::class, 'join']);
        Route::post('/{id}/leave', [ClubController::class, 'leave']);
        Route::post('/events', [ClubController::class, 'createEvent']);
        Route::post('/events/{id}/participate', [ClubController::class, 'participate']);
        Route::post('/activities', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'storeActivity']);
        Route::post('/creation-requests', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentRequestClubCreation']);
        Route::get('/students-search', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'searchStudents']);
        Route::get('/my-club', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClub']);
        Route::get('/my-club/accreditation-pdf', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubAccreditationPdf']);
        Route::put('/my-club/bureau', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentUpdateBureau']);
        Route::post('/my-club/passation-request', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubSubmitPassation']);
        Route::post('/my-club/annual-program', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubSubmitAnnualProgram']);
        Route::get('/my-club/activities/{activityId}/post-report-pdf', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubPostEventReportPdf']);
        Route::get('/my-club/activities/{activityId}/post-report-word', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubPostEventReportWord']);
        Route::get('/my-club/activities/{activityId}/technical-sheet-pdf', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubTechnicalSheetPdf']);
        Route::get('/my-club/activities/{activityId}/qr-poster-pdf', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubQrPosterPdf']);
        Route::post('/my-club/activities/{activityId}/scan-ticket', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubScanTicket']);
        Route::post('/my-club/activities/{activityId}/ai-generate', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubAiGenerate']);
        Route::post('/my-club/activities/{activityId}/send-survey-email', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubSendSurveyEmail']);
        Route::post('/my-club/activities/{activityId}/duplicate', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubDuplicateActivity']);
        Route::post('/my-club/stamp', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubUploadStamp'])->middleware('throttle:uploads');
        Route::put('/my-club/certificate-theme', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubUpdateCertTheme']);
        Route::patch('/my-club/activities/{activityId}', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubUpdateActivity']);
        Route::post('/my-club/activities/{activityId}/poster', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubUploadPoster'])->middleware('throttle:uploads');
        Route::post('/my-club/activities/{activityId}/expenses', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubAddExpense']);
        Route::delete('/my-club/activities/{activityId}/expenses/{expenseId}', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubDeleteExpense']);
        Route::post('/my-club/activities/{activityId}/photos', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubUploadPhoto'])->middleware('throttle:uploads');
        Route::delete('/my-club/activities/{activityId}/photos/{photoId}', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubDeletePhoto']);
        Route::post('/my-club/activities/{activityId}/media-docs', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubAddMediaDoc'])->middleware('throttle:uploads');
        Route::delete('/my-club/activities/{activityId}/media-docs/{docId}', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubDeleteMediaDoc']);
        Route::get('/my-club/activities/{activityId}/authorization-pdf', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubAuthorizationPdf']);
        Route::get('/my-club/activities/{activityId}/certificate-pdf', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubCertificatePdf']);
        Route::get('/my-club/activities/{activityId}/certificates-batch-pdf', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubCertificatesBatchPdf']);
        Route::post('/my-club/activities/{activityId}/attendees', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubAddManualAttendee']);
        Route::post('/my-club/activities/{activityId}/attendees/import-csv', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubImportAttendeesCsv'])->middleware('throttle:uploads');
        Route::post('/my-club/activities/{activityId}/send-certificates-email', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubSendCertificatesEmail']);
        Route::get('/my-club/activities/{activityId}/attendance-pdf', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubAttendancePdf']);
        Route::get('/my-club/activities/{activityId}/attendance-csv', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubAttendanceCsv']);
        Route::post('/my-club/messages', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubCreateThread']);
        Route::post('/my-club/messages/{threadId}/reply', [\App\Http\Controllers\Api\ClubCommunicationController::class, 'studentMyClubReplyThread']);
    });

    // Official Documents PDF (Relevé, Attestation de Réussite, Diplôme d'État ENCG)
    Route::get('/transcript/pdf', [StudentTranscriptController::class, 'generateForStudent']);
    Route::get('/attestation-reussite/pdf', [StudentTranscriptController::class, 'generateAttestationReussiteForStudent']);
    Route::get('/diplome-officiel/pdf', [StudentTranscriptController::class, 'generateDiplomeForStudent']);

    // Re-inscription en ligne (Confirmation pour l'année supérieure)
    Route::get('/reinscription/status', [ReinscriptionController::class, 'getStatus']);
    Route::post('/reinscription/simulate-pay', [ReinscriptionController::class, 'simulatePay']);
    Route::post('/reinscription/confirm', [ReinscriptionController::class, 'confirm']);

    // AI Course Tutor (RAG anchored on ENCG handouts)
    Route::post('/ai-tutor/chat', [AiCourseTutorController::class, 'chat']);
    Route::get('/ai-tutor/quiz', [AiCourseTutorController::class, 'getQuiz']);

    // AI Path Advisor & LMD Simulator (Orientation Master & Compensation)
    Route::prefix('orientation')->group(function () {
        Route::get('/profile', [OrientationAdvisorController::class, 'getStudentProfile']);
        Route::post('/simulate-compensation', [OrientationAdvisorController::class, 'simulateCompensation']);
        Route::get('/live-ranking', [OrientationAdvisorController::class, 'getLiveQuotaRanking']);
    });

    // Quitus Numérique Automatisé en 1 Clic & Lettres de Recommandation Certifiées QR
    Route::get('/quitus', [StudentPortalController::class, 'getDigitalQuitus']);
    Route::get('/recommendation-letters', [StudentPortalController::class, 'getRecommendationLetters']);
    Route::post('/recommendation-letters', [StudentPortalController::class, 'requestRecommendationLetter']);

    // Bourse d'Échange de Sous-Groupes TD 1-pour-1, Bourses ONOUSC/Minhaty & Calendrier Dynamique .ics
    Route::get('/td-swap', [StudentPortalController::class, 'getTdSubGroupSwaps']);
    Route::post('/td-swap', [StudentPortalController::class, 'proposeTdSubGroupSwap']);
    Route::post('/td-swap/{swapId}/accept', [StudentPortalController::class, 'acceptTdSubGroupSwap']);
    Route::get('/scholarship-excellence', [StudentPortalController::class, 'getScholarshipAndExcellenceStatus']);
    Route::get('/calendar/ics', [StudentPortalController::class, 'exportDynamicCalendarIcs']);
    Route::get('/campus-pass', [StudentPortalController::class, 'getDynamicCampusPass']);

    // Grade Appeals (Guichet Numérique LMD 48h)
    Route::get('/grade-appeals', [GradeAppealController::class, 'studentIndex']);
    Route::post('/grade-appeals', [GradeAppealController::class, 'studentStore']);

    // Orientation & Choix de Spécialité (S6/S7 Numerus Clausus)
    Route::get('/specialty-wishes', [SpecialtyOrientationController::class, 'studentGetChoices']);
    Route::post('/specialty-wishes', [SpecialtyOrientationController::class, 'studentSubmitChoices']);

    // Conventions de Stage Tripartites Dématérialisées & Assurance RC
    Route::prefix('internships')->group(function () {
        Route::get('/conventions', [InternshipConventionController::class, 'studentIndex']);
        Route::post('/conventions', [InternshipConventionController::class, 'studentStore']);
        Route::get('/{id}/convention-pdf', [InternshipConventionController::class, 'downloadConventionPdf']);
    });

    // Diploma Supplement (300 ECTS Bologne / EHEA bilingue FR/EN)
    Route::get('/diploma-supplement/pdf', [DiplomaSupplementController::class, 'download']);
};

Route::middleware(['auth:sanctum', 'institution.context', 'role:student'])->prefix('v1/student-portal')->group($studentPortalRoutes);
Route::middleware(['auth:sanctum', 'institution.context', 'role:student'])->prefix('student-portal')->group($studentPortalRoutes);
Route::middleware(['auth:sanctum', 'institution.context', 'role:student'])->prefix('v1/student')->group($studentPortalRoutes);
Route::middleware(['auth:sanctum', 'institution.context', 'role:student'])->prefix('student')->group($studentPortalRoutes);
