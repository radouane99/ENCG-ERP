<?php

namespace App\Services\Admissions;

use App\Domain\Admission\AdmissionEntryRules;
use App\Models\Institution;

final class PublicPortalContent
{
    public function visible(array $item): bool
    {
        $today = now(config('admissions.timezone'))->toDateString();

        return ($item['status'] ?? 'draft') === 'published' && ! empty($item['starts_on']) && ! empty($item['ends_on']) && $today >= $item['starts_on'] && $today <= $item['ends_on'];
    }

    public function read(Institution $institution, bool $admin = false): array
    {
        $config = $institution->settings['public_portal'] ?? [];
        $announcements = collect($config['announcements'] ?? []);
        if (! $admin) {
            $announcements = $announcements->filter(fn ($item) => $this->visible($item));
        }

        return ['revision' => (int) ($config['revision'] ?? 0), 'timezone' => config('admissions.timezone'),
            'admissions_public_visible' => (bool) ($config['admissions_public_visible'] ?? false),
            'contact' => ['name' => $institution->name, 'address' => $institution->address, 'email' => $institution->email, 'phone' => $institution->phone, 'hours' => $config['hours'] ?? ''],
            'guides' => collect(['tafem', 'cnaem'])->mapWithKeys(function ($route) use ($config) {
                $checklist = array_values(AdmissionEntryRules::physicalChecklist($route));

                return [$route => [
                    'instructions' => $config['guides'][$route]['instructions'] ?? '',
                    'instructions_ar' => $config['guides'][$route]['instructions_ar'] ?? '',
                    'documents' => AdmissionEntryRules::documents($route),
                    'physical_checklist' => $checklist,
                    'physical_checklist_ar' => array_map(fn ($label) => __($label, [], 'ar'), $checklist),
                ]];
            })->all(),
            'announcements' => $announcements->values()->map(fn ($item) => array_merge(collect($item)->only(['id', 'title', 'body', 'title_ar', 'body_ar', 'status', 'starts_on', 'ends_on', 'attachment_id'])->all(), ['starts_on' => $item['starts_on'] ?? '', 'ends_on' => $item['ends_on'] ?? '']))->all(),
        ] + ($admin ? ['attachments' => collect($config['attachments'] ?? [])->map(fn ($file, $id) => ['id' => $id, 'name' => $file['name']])->values()->all()] : []);
    }
}
