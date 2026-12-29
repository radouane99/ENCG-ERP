<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Services\Core\SignatureDelegationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SignatureDelegationController extends Controller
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
        private SignatureDelegationService $service
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->assertAdmin($request);
        $institutionId = (int) $request->user()->institution_id;

        return response()->json([
            'success' => true,
            'data' => $this->service->list($institutionId),
            'active_signatory' => $this->service->resolveActiveSignatory($institutionId, 'all'),
            'eligible_staff' => $this->service->eligibleStaff($institutionId),
            'scopes' => SignatureDelegationService::VALID_SCOPES,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $this->assertAdmin($request);
        $validated = $request->validate([
            'delegate_user_id' => 'required|integer|exists:users,id',
            'delegator_name' => 'nullable|string|max:160',
            'delegator_title' => 'nullable|string|max:120',
            'delegate_title' => 'nullable|string|max:120',
            'scope' => 'required|string|in:'.implode(',', SignatureDelegationService::VALID_SCOPES),
            'starts_at' => 'required|date',
            'ends_at' => 'required|date|after_or_equal:starts_at',
            'reason' => 'nullable|string|max:300',
        ]);

        $institutionId = (int) $request->user()->institution_id;
        $record = $this->service->create($institutionId, $validated, $request->user());

        return response()->json([
            'success' => true,
            'message' => 'Délégation de signature enregistrée avec succès.',
            'data' => $record,
            'active_signatory' => $this->service->resolveActiveSignatory($institutionId, 'all'),
        ], 201);
    }

    public function revoke(Request $request, string $id): JsonResponse
    {
        $this->assertAdmin($request);
        $institutionId = (int) $request->user()->institution_id;
        $record = $this->service->revoke($institutionId, $id, $request->user());

        return response()->json([
            'success' => true,
            'message' => 'Délégation révoquée immédiatement.',
            'data' => $record,
            'active_signatory' => $this->service->resolveActiveSignatory($institutionId, 'all'),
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
