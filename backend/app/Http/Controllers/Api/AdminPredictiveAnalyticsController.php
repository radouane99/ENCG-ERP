<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Student;
use App\Notifications\SystemNotification;
use App\Services\Core\AiService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class AdminPredictiveAnalyticsController extends Controller
{
    public function __construct(private AiService $aiService) {}

    /**
     * GET /api/admin/predictive-analytics
     * Returns real dropout-risk scores + AI narrative, cached for 15 min.
     */
    public function index(Request $request): JsonResponse
    {
        $data = Cache::remember('admin_predictive_analytics', 900, function () {
            return $this->aiService->getPredictiveAnalytics();
        });

        return response()->json(['success' => true, 'data' => $data]);
    }

    /**
     * POST /api/admin/predictive-analytics/refresh
     * Force-refresh (invalidate cache) and re-compute.
     */
    public function refresh(): JsonResponse
    {
        Cache::forget('admin_predictive_analytics');
        $data = $this->aiService->getPredictiveAnalytics();
        Cache::put('admin_predictive_analytics', $data, 900);

        return response()->json(['success' => true, 'data' => $data]);
    }

    /**
     * POST /api/admin/predictive-analytics/notify
     * Envoie une convocation pédagogique ciblée uniquement à l'étudiant concerné.
     */
    public function notifyStudent(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'student_id' => 'required|integer|exists:students,id',
            'message' => 'nullable|string|max:1000',
        ]);

        $student = Student::with('user')->findOrFail($validated['student_id']);
        $targetUser = $student->user;

        if (! $targetUser) {
            return response()->json([
                'success' => false,
                'message' => 'Aucun compte utilisateur portail associé à cet étudiant.',
            ], 422);
        }

        $body = trim((string) ($validated['message'] ?? ''))
            ?: "Bonjour {$targetUser->name}, la Direction Pédagogique vous invite à prendre contact avec votre coordinateur de filière pour un entretien de suivi académique.";

        $targetUser->notify(new SystemNotification(
            'Convocation Pédagogique — Suivi Académique',
            $body,
            'warning',
            '/student/grades'
        ));

        return response()->json([
            'success' => true,
            'message' => "Convocation pédagogique envoyée sur le portail de {$targetUser->name}.",
        ]);
    }
}
