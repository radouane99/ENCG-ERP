<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\Filiere;
use App\Models\Group;
use App\Services\Core\TargetedAnnouncementService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Spatie\Permission\Models\Role;
use Symfony\Component\HttpFoundation\StreamedResponse;

class TargetedAnnouncementController extends Controller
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
        private TargetedAnnouncementService $service
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->assertAdmin($request);
        $institutionId = (int) $request->user()->institution_id;

        return response()->json([
            'success' => true,
            'data' => $this->service->listForAdmin($institutionId),
            'options' => [
                'filieres' => Filiere::where('institution_id', $institutionId)
                    ->orderBy('code')
                    ->get(['id', 'code', 'name']),
                'groups' => Group::orderBy('name')->get(['id', 'name', 'filiere_id']),
                'roles' => Role::orderBy('name')->pluck('name')->values()->all(),
            ],
        ]);
    }

    public function store(Request $request): JsonResponse
    {
        $this->assertAdmin($request);
        $validated = $request->validate([
            'title' => 'required|string|min:3|max:180',
            'body' => 'required|string|min:5|max:4000',
            'priority' => 'nullable|in:info,warning,urgent',
            'audience_type' => 'required|in:'.implode(',', TargetedAnnouncementService::AUDIENCE_TYPES),
            'filiere_id' => 'nullable|integer|exists:filieres,id',
            'group_id' => 'nullable|integer|exists:groups,id',
            'semester_number' => 'nullable|integer|min:1|max:10',
            'role_name' => 'nullable|string|max:80',
            'require_acknowledgment' => 'nullable|boolean',
            'expires_at' => 'nullable|date',
        ]);

        $created = $this->service->create((int) $request->user()->institution_id, $validated, $request->user());

        return response()->json([
            'success' => true,
            'message' => 'Annonce officielle publiée.',
            'data' => $created,
        ], 201);
    }

    public function destroy(Request $request, string $id): JsonResponse
    {
        $this->assertAdmin($request);
        $this->service->delete((int) $request->user()->institution_id, $id, $request->user());

        return response()->json([
            'success' => true,
            'message' => 'Annonce supprimée.',
        ]);
    }

    public function tracking(Request $request, string $id): JsonResponse
    {
        $this->assertAdmin($request);

        return response()->json([
            'success' => true,
            'data' => $this->service->tracking((int) $request->user()->institution_id, $id),
        ]);
    }

    public function exportUnreadCsv(Request $request, string $id): StreamedResponse
    {
        $this->assertAdmin($request);
        $tracking = $this->service->tracking((int) $request->user()->institution_id, $id);
        $filename = 'non-lus-annonce-'.substr($id, 0, 8).'.csv';

        return response()->streamDownload(function () use ($tracking): void {
            $out = fopen('php://output', 'w');
            // UTF-8 BOM for Microsoft Excel
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, ['Nom Complet', 'Email', 'CNE', 'Rôles', 'Statut'], ';');
            foreach ($tracking['unread_users'] as $u) {
                fputcsv($out, [
                    $u['name'],
                    $u['email'],
                    $u['cne'],
                    implode(', ', $u['roles']),
                    'Non lu',
                ], ';');
            }
            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * Authenticated portal endpoint (accessible to all roles).
     */
    public function pending(Request $request): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => $this->service->pendingForUser($request->user()),
        ]);
    }

    /**
     * Authenticated portal endpoint (accessible to all roles).
     */
    public function acknowledge(Request $request, string $id): JsonResponse
    {
        $res = $this->service->acknowledge($request->user(), $id);

        return response()->json([
            'success' => true,
            'message' => 'Accusé de lecture enregistré.',
            'data' => $res,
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
