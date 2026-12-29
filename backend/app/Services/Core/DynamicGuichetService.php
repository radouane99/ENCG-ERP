<?php

namespace App\Services\Core;

use App\Models\DocumentRequest;
use App\Models\DocumentType;
use App\Models\Institution;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

/**
 * Zero-code builder for dynamic Guichet Unique document services.
 * Uses canonical `document_types` Eloquent records paired with metadata stored
 * in `institutions.settings['guichet_service_configs']` (zero migration).
 */
class DynamicGuichetService
{
    public const VALIDATOR_ROLES = [
        'scolarite',
        'director',
        'department-head',
        'finance-officer',
    ];

    /**
     * @return list<array<string, mixed>>
     */
    public function list(?int $institutionId = null): array
    {
        $configs = $this->loadConfigs($institutionId);

        return DocumentType::query()
            ->orderBy('id')
            ->get()
            ->map(fn (DocumentType $type) => $this->format($type, $configs[(string) $type->id] ?? []))
            ->all();
    }

    /**
     * @return array<string, mixed>
     */
    public function getMeta(int $documentTypeId, ?int $institutionId = null): array
    {
        $configs = $this->loadConfigs($institutionId);

        return $configs[(string) $documentTypeId] ?? [];
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public function create(int $institutionId, array $data): array
    {
        $rawCode = strtoupper(trim((string) ($data['code'] ?? '')));
        if ($rawCode === '') {
            $rawCode = 'SRV_'.Str::upper(Str::slug((string) $data['name'], '_'));
        }
        $code = Str::limit(preg_replace('/[^A-Z0-9_]/', '_', $rawCode) ?: 'SRV_CUSTOM', 40, '');
        if (DocumentType::where('code', $code)->exists()) {
            $code = Str::limit($code.'_'.Str::upper(Str::random(4)), 45, '');
        }

        $viewName = trim((string) ($data['view_name'] ?? 'pdf.custom_guichet_document'));
        if ($viewName === '') {
            $viewName = 'pdf.custom_guichet_document';
        }

        $type = DocumentType::create([
            'name' => trim((string) $data['name']),
            'code' => $code,
            'view_name' => $viewName,
            'fee_amount' => max(0, (float) ($data['fee_amount'] ?? 0)),
            'is_active' => (bool) ($data['is_active'] ?? true),
        ]);

        $meta = $this->saveMeta($institutionId, (int) $type->id, $data);

        return $this->format($type, $meta);
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    public function update(int $institutionId, int $id, array $data): array
    {
        $type = DocumentType::findOrFail($id);

        $updates = [];
        if (array_key_exists('name', $data)) {
            $updates['name'] = trim((string) $data['name']);
        }
        if (array_key_exists('fee_amount', $data)) {
            $updates['fee_amount'] = max(0, (float) $data['fee_amount']);
        }
        if (array_key_exists('is_active', $data)) {
            $updates['is_active'] = (bool) $data['is_active'];
        }
        if (array_key_exists('view_name', $data) && trim((string) $data['view_name']) !== '') {
            $updates['view_name'] = trim((string) $data['view_name']);
        }

        if (! empty($updates)) {
            $type->update($updates);
        }

        $meta = $this->saveMeta($institutionId, (int) $type->id, $data);

        return $this->format($type->fresh(), $meta);
    }

    /**
     * @return array<string, mixed>
     */
    public function toggle(int $institutionId, int $id): array
    {
        $type = DocumentType::findOrFail($id);
        $type->update(['is_active' => ! $type->is_active]);

        return $this->format($type->fresh(), $this->getMeta((int) $type->id, $institutionId));
    }

    public function delete(int $institutionId, int $id): void
    {
        $type = DocumentType::findOrFail($id);
        $hasRequests = Schema::hasTable('document_requests')
            && DocumentRequest::where('document_type_id', $type->id)->exists();

        abort_if(
            $hasRequests,
            409,
            'Ce service possède déjà des demandes historiques. Désactivez-le plutôt que de le supprimer.'
        );

        $type->delete();

        $institution = Institution::find($institutionId);
        if ($institution) {
            $settings = is_array($institution->settings) ? $institution->settings : [];
            $configs = is_array($settings['guichet_service_configs'] ?? null)
                ? $settings['guichet_service_configs']
                : [];
            unset($configs[(string) $id]);
            $settings['guichet_service_configs'] = $configs;
            $institution->settings = $settings;
            $institution->save();
        }
    }

    /**
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function saveMeta(int $institutionId, int $typeId, array $data): array
    {
        $institution = Institution::findOrFail($institutionId);
        $settings = is_array($institution->settings) ? $institution->settings : [];
        $configs = is_array($settings['guichet_service_configs'] ?? null)
            ? $settings['guichet_service_configs']
            : [];

        $existing = is_array($configs[(string) $typeId] ?? null) ? $configs[(string) $typeId] : [];
        $attachments = array_key_exists('required_attachments', $data) && is_array($data['required_attachments'])
            ? array_values(array_filter(array_map(fn ($v) => trim((string) $v), $data['required_attachments'])))
            : ($existing['required_attachments'] ?? []);

        $validatorRole = (string) ($data['validator_role'] ?? $existing['validator_role'] ?? 'scolarite');
        if (! in_array($validatorRole, self::VALIDATOR_ROLES, true)) {
            $validatorRole = 'scolarite';
        }

        $meta = [
            'description' => trim((string) ($data['description'] ?? $existing['description'] ?? '')),
            'required_attachments' => $attachments,
            'sla_hours' => max(4, min(336, (int) ($data['sla_hours'] ?? $existing['sla_hours'] ?? 48))),
            'validator_role' => $validatorRole,
            'requires_motif' => (bool) ($data['requires_motif'] ?? $existing['requires_motif'] ?? false),
            'custom_body_template' => trim((string) ($data['custom_body_template'] ?? $existing['custom_body_template'] ?? "Il est attesté que l'étudiant(e) {{etudiant}} (CNE : {{cne}}), inscrit(e) en {{filiere}} au titre de l'année universitaire {{annee}}, bénéficie du présent document administratif.\n\nMotif / Observation : {{motif}}")),
            'updated_at' => now()->toIso8601String(),
        ];

        $configs[(string) $typeId] = $meta;
        $settings['guichet_service_configs'] = $configs;
        $institution->settings = $settings;
        $institution->save();

        return $meta;
    }

    /**
     * @param  array<string, mixed>  $meta
     * @return array<string, mixed>
     */
    private function format(DocumentType $type, array $meta): array
    {
        return [
            'id' => (int) $type->id,
            'name' => (string) $type->name,
            'code' => (string) $type->code,
            'view_name' => (string) $type->view_name,
            'fee_amount' => (float) $type->fee_amount,
            'is_active' => (bool) $type->is_active,
            'is_custom' => $type->view_name === 'pdf.custom_guichet_document',
            'description' => (string) ($meta['description'] ?? ''),
            'required_attachments' => array_values($meta['required_attachments'] ?? []),
            'sla_hours' => (int) ($meta['sla_hours'] ?? 48),
            'validator_role' => (string) ($meta['validator_role'] ?? 'scolarite'),
            'requires_motif' => (bool) ($meta['requires_motif'] ?? false),
            'custom_body_template' => (string) ($meta['custom_body_template'] ?? ''),
            'requests_count' => Schema::hasTable('document_requests')
                ? DocumentRequest::where('document_type_id', $type->id)->count()
                : 0,
        ];
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    private function loadConfigs(?int $institutionId): array
    {
        if (! Schema::hasTable('institutions')) {
            return [];
        }

        $institution = $institutionId ? Institution::find($institutionId) : Institution::first();
        $raw = $institution?->settings['guichet_service_configs'] ?? null;

        return is_array($raw) ? $raw : [];
    }
}
