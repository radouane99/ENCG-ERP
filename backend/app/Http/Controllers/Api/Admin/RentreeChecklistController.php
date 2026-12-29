<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Services\Core\RentreeChecklistService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class RentreeChecklistController extends Controller
{
    private const ADMIN_ROLES = [
        'admin',
        'super-admin',
        'super_admin',
        'institution-admin',
        'institution_admin',
        'director',
    ];

    public function __construct(
        private RentreeChecklistService $service
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->assertAdmin($request);

        return response()->json([
            'success' => true,
            'data' => $this->service->status($request->user()),
        ]);
    }

    public function dispatchSubgroups(Request $request): JsonResponse
    {
        $this->assertAdmin($request);
        $result = $this->service->dispatchSubgroups($request->user());

        return response()->json([
            'success' => true,
            'message' => "Répartition TD effectuée : {$result['groups_processed']} section(s), {$result['students_dispatched']} étudiant(s).",
            'data' => $result,
        ]);
    }

    public function saveOfficialDates(Request $request): JsonResponse
    {
        $this->assertAdmin($request);
        $validated = $request->validate([
            'cours_start' => 'required|string|max:120',
            'td_tp_start' => 'required|string|max:120',
        ]);

        $result = $this->service->saveOfficialDates($request->user(), $validated);

        return response()->json([
            'success' => true,
            'message' => 'Dates officielles de rentrée enregistrées.',
            'data' => $result,
        ]);
    }

    public function toggleReinscriptions(Request $request): JsonResponse
    {
        $this->assertAdmin($request);
        $validated = $request->validate([
            'is_open' => 'required|boolean',
            'opens_on' => 'nullable|date',
            'closes_on' => 'nullable|date|after_or_equal:opens_on',
        ]);

        $result = $this->service->toggleReinscriptions(
            $request->user(),
            (bool) $validated['is_open'],
            $validated['opens_on'] ?? null,
            $validated['closes_on'] ?? null
        );

        return response()->json([
            'success' => true,
            'message' => $validated['is_open']
                ? 'Campagne de réinscriptions ouverte.'
                : 'Campagne de réinscriptions fermée.',
            'data' => $result,
        ]);
    }

    private function assertAdmin(Request $request): void
    {
        abort_unless(
            $request->user()?->hasAnyRole(self::ADMIN_ROLES),
            403,
            'Accès strictement réservé à la direction et aux administrateurs.'
        );
    }
}
