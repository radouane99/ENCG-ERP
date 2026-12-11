<?php

namespace App\Http\Controllers\Api\Student;

use App\Http\Controllers\Controller;
use App\Models\JobApplication;
use App\Models\JobOffer;
use App\Models\Student;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class JobOfferController extends Controller
{
    /**
     * Liste des offres d'emploi et de stages + offres déjà postulées par l'étudiant.
     */
    public function index(Request $request): JsonResponse
    {
        $offers = JobOffer::latest()->get();
        $appliedOfferIds = [];

        if ($request->user()) {
            $student = Student::where('user_id', $request->user()->id)->first();
            if ($student) {
                $appliedOfferIds = JobApplication::where('student_id', $student->id)
                    ->pluck('job_offer_id')
                    ->map(fn ($id) => (int) $id)
                    ->values()
                    ->all();
            }
        }

        return response()->json([
            'success' => true,
            'data' => $offers,
            'applied_offer_ids' => $appliedOfferIds,
        ]);
    }

    /**
     * Enregistre une candidature étudiante 1-clic pour une offre de stage / emploi.
     */
    public function apply(Request $request, JobOffer $jobOffer): JsonResponse
    {
        $user = $request->user();
        $student = Student::where('user_id', $user->id)->first();
        if (! $student) {
            return response()->json([
                'success' => false,
                'message' => 'Profil étudiant introuvable.',
            ], 403);
        }

        $validated = $request->validate([
            'cover_note' => 'nullable|string|max:2000',
        ]);

        $application = JobApplication::firstOrCreate(
            [
                'job_offer_id' => $jobOffer->id,
                'student_id' => $student->id,
            ],
            [
                'user_id' => $user->id,
                'cover_note' => $validated['cover_note'] ?? null,
                'status' => 'submitted',
            ]
        );

        return response()->json([
            'success' => true,
            'message' => $application->wasRecentlyCreated
                ? 'Candidature enregistrée avec succès.'
                : 'Vous avez déjà postulé à cette offre.',
            'data' => $application,
        ], $application->wasRecentlyCreated ? 201 : 200);
    }
}
