<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Services\Core\DynamicGuichetService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class DynamicGuichetController extends Controller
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
        private DynamicGuichetService $service
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->assertAdmin($request);

        return response()->json([
            'success' => true,
            'data' => $this->service->list((int) $request->user()->institution_id),
            'validator_roles' => DynamicGuichetService::VALIDATOR_ROLES,
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $this->assertAdmin($request);
        $validated = $request->validate([
            'name' => 'required|string|min:3|max:160',
            'code' => 'nullable|string|max:40',
            'fee_amount' => 'nullable|numeric|min:0|max:5000',
            'is_active' => 'nullable|boolean',
            'description' => 'nullable|string|max:500',
            'required_attachments' => 'nullable|array|max:10',
            'required_attachments.*' => 'string|max:120',
            'sla_hours' => 'nullable|integer|min:4|max:336',
            'validator_role' => 'nullable|in:'.implode(',', DynamicGuichetService::VALIDATOR_ROLES),
            'requires_motif' => 'nullable|boolean',
            'custom_body_template' => 'nullable|string|max:4000',
        ]);

        $created = $this->service->create((int) $request->user()->institution_id, $validated);

        activity()
            ->causedBy($request->user())
            ->withProperties(['document_type_id' => $created['id'], 'code' => $created['code']])
            ->log('guichet_service_created');

        return response()->json([
            'success' => true,
            'message' => 'Nouveau service créé et disponible au Guichet Unique.',
            'data' => $created,
        ], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $this->assertAdmin($request);
        $validated = $request->validate([
            'name' => 'sometimes|required|string|min:3|max:160',
            'fee_amount' => 'nullable|numeric|min:0|max:5000',
            'is_active' => 'nullable|boolean',
            'description' => 'nullable|string|max:500',
            'required_attachments' => 'nullable|array|max:10',
            'required_attachments.*' => 'string|max:120',
            'sla_hours' => 'nullable|integer|min:4|max:336',
            'validator_role' => 'nullable|in:'.implode(',', DynamicGuichetService::VALIDATOR_ROLES),
            'requires_motif' => 'nullable|boolean',
            'custom_body_template' => 'nullable|string|max:4000',
        ]);

        $updated = $this->service->update((int) $request->user()->institution_id, $id, $validated);

        activity()
            ->causedBy($request->user())
            ->withProperties(['document_type_id' => $id])
            ->log('guichet_service_updated');

        return response()->json([
            'success' => true,
            'message' => 'Service mis à jour.',
            'data' => $updated,
        ]);
    }

    public function toggle(Request $request, int $id): JsonResponse
    {
        $this->assertAdmin($request);
        $updated = $this->service->toggle((int) $request->user()->institution_id, $id);

        return response()->json([
            'success' => true,
            'message' => $updated['is_active'] ? 'Service activé.' : 'Service désactivé.',
            'data' => $updated,
        ]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $this->assertAdmin($request);
        $this->service->delete((int) $request->user()->institution_id, $id);

        activity()
            ->causedBy($request->user())
            ->withProperties(['document_type_id' => $id])
            ->log('guichet_service_deleted');

        return response()->json([
            'success' => true,
            'message' => 'Service supprimé.',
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
