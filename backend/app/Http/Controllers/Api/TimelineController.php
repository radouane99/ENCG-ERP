<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;
use Spatie\Activitylog\Models\Activity;

class TimelineController extends Controller
{
    /**
     * Retrieve the centralized activity timeline.
     */
    public function index(Request $request): JsonResponse
    {
        if (! class_exists('Spatie\Activitylog\Models\Activity')) {
            return response()->json(['success' => false, 'message' => 'Module d’activité introuvable.'], 500);
        }

        try {
            $query = Activity::with(['causer', 'subject'])->latest();

            if ($request->has('role') && $request->role !== 'all') {
                $query->whereHasMorph('causer', [User::class], function ($q) use ($request) {
                    $q->role($request->role);
                });
            }

            $activities = $query->paginate(15);

            return response()->json([
                'success' => true,
                'data' => $activities,
            ]);
        } catch (\Exception $e) {
            Log::error('TimelineController index error', ['message' => $e->getMessage()]);

            return response()->json([
                'success' => false,
                'message' => 'Impossible de charger le journal d’activité pour le moment.',
            ], 500);
        }
    }
}
