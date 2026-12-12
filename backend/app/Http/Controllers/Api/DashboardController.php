<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\Academic\StudentPortalService;
use App\Services\Analytics\DashboardAnalyticsService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DashboardController extends Controller
{
    public function __construct(
        private DashboardAnalyticsService $analyticsService
    ) {}

    /**
     * Statistiques selon le rôle.
     */
    public function getStats(Request $request): JsonResponse
    {
        $user = $request->user();
        $forceRefresh = $request->boolean('refresh');

        if ($user->hasAnyRole(['super-admin', 'institution-admin', 'director', 'department-head', 'filiere-head'])) {
            return response()->json($this->analyticsService->getAdminStats($forceRefresh));
        }

        if ($user->hasAnyRole(['professor', 'vacataire'])) {
            return response()->json($this->analyticsService->getProfessorStats($user->id, $forceRefresh));
        }

        $student = $user->student;
        if ($student) {
            $stats = app(StudentPortalService::class)->getDashboardStats($student->id);

            return response()->json([
                'success' => true,
                'data' => $stats,
            ]);
        }

        return response()->json(['success' => true, 'data' => []]);
    }

    /**
     * Stats admin.
     */
    public function getAdminStats(Request $request): JsonResponse
    {
        return response()->json($this->analyticsService->getAdminStats($request->boolean('refresh')));
    }

    /**
     * Stats direction.
     */
    public function getExecutiveStats(Request $request): JsonResponse
    {
        return response()->json($this->analyticsService->getGlobalMetrics($request->boolean('refresh')));
    }

    /**
     * Stats étudiant.
     */
    public function getStudentStats(Request $request): JsonResponse
    {
        $user = $request->user();
        $student = $user->student;
        if (! $student) {
            return response()->json(['success' => false, 'message' => 'Profil étudiant introuvable'], 404);
        }

        $stats = app(StudentPortalService::class)->getDashboardStats($student->id);

        return response()->json([
            'success' => true,
            'data' => $stats,
        ]);
    }

    /**
     * Stats professeur.
     */
    public function getProfessorStats(Request $request): JsonResponse
    {
        return response()->json($this->analyticsService->getProfessorStats($request->user()->id, $request->boolean('refresh')));
    }
}
