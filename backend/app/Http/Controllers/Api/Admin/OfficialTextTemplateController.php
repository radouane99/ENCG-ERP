<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Services\Core\OfficialTextTemplateService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OfficialTextTemplateController extends Controller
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
        private OfficialTextTemplateService $service
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->assertAdmin($request);

        return response()->json([
            'success' => true,
            'data' => $this->service->list((int) $request->user()->institution_id),
        ]);
    }

    public function update(Request $request, string $key): JsonResponse
    {
        $this->assertAdmin($request);
        $validated = $request->validate([
            'subject' => 'nullable|string|max:240',
            'body' => 'required|string|min:5|max:4000',
        ]);

        $institutionId = (int) $request->user()->institution_id;
        $updated = $this->service->update($institutionId, $key, $validated);

        activity()
            ->causedBy($request->user())
            ->withProperties(['template_key' => $key])
            ->log('official_template_updated');

        return response()->json([
            'success' => true,
            'message' => 'Modèle officiel enregistré.',
            'template' => $updated,
            'data' => $this->service->list($institutionId),
        ]);
    }

    public function preview(Request $request, string $key): JsonResponse
    {
        $this->assertAdmin($request);
        $validated = $request->validate([
            'subject' => 'nullable|string|max:240',
            'body' => 'nullable|string|max:4000',
        ]);

        $rendered = $this->service->preview(
            $key,
            $validated['subject'] ?? null,
            $validated['body'] ?? null,
            (int) $request->user()->institution_id
        );

        return response()->json([
            'success' => true,
            'data' => $rendered,
        ]);
    }

    public function reset(Request $request): JsonResponse
    {
        $this->assertAdmin($request);
        $validated = $request->validate([
            'key' => 'nullable|string|max:80',
        ]);

        $institutionId = (int) $request->user()->institution_id;
        $key = $validated['key'] ?? null;
        $data = $this->service->reset($institutionId, $key);

        activity()
            ->causedBy($request->user())
            ->withProperties(['template_key' => $key ?? 'all'])
            ->log('official_template_reset');

        return response()->json([
            'success' => true,
            'message' => $key ? 'Modèle réinitialisé par défaut.' : 'Tous les modèles officiels ont été réinitialisés.',
            'data' => $data,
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
