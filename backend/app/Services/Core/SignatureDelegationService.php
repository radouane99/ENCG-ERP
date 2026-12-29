<?php

namespace App\Services\Core;

use App\Models\Institution;
use App\Models\User;
use Carbon\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Str;

/**
 * Manages temporary delegation & interim signature authority (leave / mission).
 * Stored inside `institutions.settings['signature_delegations']` (zero migration).
 */
class SignatureDelegationService
{
    public const VALID_SCOPES = [
        'all',
        'pv_deliberation',
        'documents_guichet',
        'internships',
        'exams',
    ];

    /**
     * @return list<array<string, mixed>>
     */
    public function list(int $institutionId): array
    {
        $institution = Institution::findOrFail($institutionId);
        $raw = $institution->settings['signature_delegations'] ?? [];
        if (! is_array($raw)) {
            return [];
        }

        $today = Carbon::today('Africa/Casablanca')->toDateString();

        return collect($raw)
            ->filter(fn ($row) => is_array($row) && ! empty($row['id']))
            ->map(function (array $row) use ($today): array {
                $status = (string) ($row['status'] ?? 'active');
                $starts = (string) ($row['starts_at'] ?? '');
                $ends = (string) ($row['ends_at'] ?? '');

                $effective = match (true) {
                    $status === 'revoked' => 'revoked',
                    $starts !== '' && $today < $starts => 'scheduled',
                    $ends !== '' && $today > $ends => 'expired',
                    default => 'active',
                };

                return array_merge($row, ['effective_status' => $effective]);
            })
            ->sortByDesc(fn (array $row) => $row['created_at'] ?? '')
            ->values()
            ->all();
    }

    /**
     * @return Collection<int, array{id: int, name: string, email: string, roles: list<string>}>
     */
    public function eligibleStaff(int $institutionId): Collection
    {
        return User::query()
            ->where('institution_id', $institutionId)
            ->whereHas('roles', fn ($q) => $q->whereIn('name', [
                'admin',
                'super-admin',
                'super_admin',
                'institution-admin',
                'institution_admin',
                'director',
                'department-head',
                'filiere-head',
                'professor',
            ]))
            ->with('roles')
            ->orderBy('name')
            ->get()
            ->map(fn (User $u) => [
                'id' => (int) $u->id,
                'name' => (string) $u->name,
                'email' => (string) $u->email,
                'roles' => $u->getRoleNames()->values()->all(),
            ]);
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public function create(int $institutionId, array $data, User $actor): array
    {
        $institution = Institution::findOrFail($institutionId);
        $delegate = User::where('institution_id', $institutionId)->findOrFail((int) $data['delegate_user_id']);
        abort_if(
            $delegate->hasRole('student') && ! $delegate->hasAnyRole(['admin', 'super-admin', 'institution-admin', 'director', 'professor', 'department-head', 'filiere-head']),
            422,
            'Un compte étudiant ne peut pas recevoir une délégation de signature officielle.'
        );

        $delegatorName = trim((string) ($data['delegator_name'] ?? ($institution->director_name ?: $actor->name)));
        $delegatorTitle = trim((string) ($data['delegator_title'] ?? 'Le Directeur'));
        $delegateTitle = trim((string) ($data['delegate_title'] ?? 'Le Directeur Adjoint'));
        $scope = in_array($data['scope'] ?? 'all', self::VALID_SCOPES, true) ? (string) $data['scope'] : 'all';

        $record = [
            'id' => (string) Str::uuid(),
            'delegator_user_id' => (int) $actor->id,
            'delegator_name' => $delegatorName !== '' ? $delegatorName : (string) $actor->name,
            'delegator_title' => $delegatorTitle !== '' ? $delegatorTitle : 'Le Directeur',
            'delegate_user_id' => (int) $delegate->id,
            'delegate_name' => (string) $delegate->name,
            'delegate_title' => $delegateTitle !== '' ? $delegateTitle : 'Intérimaire habilité',
            'scope' => $scope,
            'starts_at' => (string) $data['starts_at'],
            'ends_at' => (string) $data['ends_at'],
            'reason' => trim((string) ($data['reason'] ?? '')),
            'status' => 'active',
            'created_by' => (int) $actor->id,
            'created_at' => now()->toIso8601String(),
            'revoked_at' => null,
        ];

        $settings = is_array($institution->settings) ? $institution->settings : [];
        $list = is_array($settings['signature_delegations'] ?? null) ? $settings['signature_delegations'] : [];
        array_unshift($list, $record);
        $settings['signature_delegations'] = $list;
        $institution->settings = $settings;
        $institution->save();

        activity()
            ->causedBy($actor)
            ->performedOn($institution)
            ->withProperties(['delegation' => $record])
            ->log('signature_delegation_created');

        return $this->list($institutionId)[0] ?? $record;
    }

    /**
     * @return array<string, mixed>
     */
    public function revoke(int $institutionId, string $delegationId, User $actor): array
    {
        $institution = Institution::findOrFail($institutionId);
        $settings = is_array($institution->settings) ? $institution->settings : [];
        $list = is_array($settings['signature_delegations'] ?? null) ? $settings['signature_delegations'] : [];
        $found = false;

        foreach ($list as &$row) {
            if (($row['id'] ?? null) === $delegationId) {
                $row['status'] = 'revoked';
                $row['revoked_at'] = now()->toIso8601String();
                $row['revoked_by'] = (int) $actor->id;
                $found = true;
                break;
            }
        }
        unset($row);

        abort_unless($found, 404, 'Délégation introuvable.');

        $settings['signature_delegations'] = $list;
        $institution->settings = $settings;
        $institution->save();

        activity()
            ->causedBy($actor)
            ->performedOn($institution)
            ->withProperties(['delegation_id' => $delegationId])
            ->log('signature_delegation_revoked');

        return collect($this->list($institutionId))->firstWhere('id', $delegationId) ?? [];
    }

    /**
     * Resolves the currently active signatory for PDFs and validations.
     *
     * @return array{is_delegated: bool, signatory_title: string, signatory_name: string, delegation_note: ?string, delegation_id: ?string}
     */
    public function resolveActiveSignatory(?int $institutionId = null, string $scope = 'all'): array
    {
        $institution = $institutionId ? Institution::find($institutionId) : Institution::first();
        $defaultTitle = (string) (app(WorkflowPolicyService::class)
            ->getSection('guichet_documents', $institution?->id)['default_signer_title'] ?? "Le Directeur de l'ENCG Fès");
        $defaultName = (string) ($institution?->settings['director_stamp']['director_name']
            ?? $institution?->director_name
            ?? '');

        if (! $institution) {
            return [
                'is_delegated' => false,
                'signatory_title' => $defaultTitle,
                'signatory_name' => $defaultName,
                'delegation_note' => null,
                'delegation_id' => null,
            ];
        }

        $delegations = $this->list((int) $institution->id);
        $active = collect($delegations)->first(function (array $d) use ($scope): bool {
            if (($d['effective_status'] ?? '') !== 'active') {
                return false;
            }
            $dScope = (string) ($d['scope'] ?? 'all');

            return $dScope === 'all' || $dScope === $scope;
        });

        if (! $active) {
            return [
                'is_delegated' => false,
                'signatory_title' => $defaultTitle,
                'signatory_name' => $defaultName,
                'delegation_note' => null,
                'delegation_id' => null,
            ];
        }

        $delegatorTitle = (string) ($active['delegator_title'] ?? 'Le Directeur');
        $delegateTitle = (string) ($active['delegate_title'] ?? 'Intérimaire');
        $starts = Carbon::parse($active['starts_at'])->format('d/m/Y');
        $ends = Carbon::parse($active['ends_at'])->format('d/m/Y');

        return [
            'is_delegated' => true,
            'signatory_title' => "P/{$delegatorTitle} et par délégation — {$delegateTitle}",
            'signatory_name' => (string) ($active['delegate_name'] ?? ''),
            'delegation_note' => "Par délégation temporaire du {$starts} au {$ends}",
            'delegation_id' => (string) ($active['id'] ?? ''),
        ];
    }
}
