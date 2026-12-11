<?php

namespace App\Actions\Admission;

use App\Models\AuditLog;
use App\Models\Institution;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

final class SavePublicPortalAction
{
    public function execute(User $actor, array $data): Institution
    {
        return DB::transaction(function () use ($actor, $data) {
            $institution = Institution::whereKey($actor->institution_id)->lockForUpdate()->firstOrFail();
            $settings = $institution->settings ?? [];
            $previous = $settings['public_portal'] ?? [];
            abort_unless((int) ($previous['revision'] ?? 0) === $data['revision'], 409, __('La page a été modifiée. Rechargez avant de réessayer.'));
            foreach ($data['guides'] as $route => &$guide) {
                $guide += ['instructions_ar' => $previous['guides'][$route]['instructions_ar'] ?? null];
            }
            unset($guide);

            $previousAnnouncements = collect($previous['announcements'] ?? [])->keyBy('id');
            foreach ($data['announcements'] as &$item) {
                $item['id'] ??= (string) Str::uuid();
                $previousItem = $previousAnnouncements->get($item['id'], []);
                if (! array_key_exists('title_ar', $item) && ! array_key_exists('body_ar', $item)) {
                    $item += array_intersect_key($previousItem, array_flip(['title_ar', 'body_ar']));
                }
                abort_if(! empty($item['attachment_id']) && ! isset($previous['attachments'][$item['attachment_id']]), 422, __('PDF inconnu pour cet établissement.'));
            }
            unset($item);
            $settings['public_portal'] = array_merge(
                $previous,
                $data,
                [
                    'admissions_public_visible' => array_key_exists('admissions_public_visible', $data)
                        ? (bool) $data['admissions_public_visible']
                        : (bool) ($previous['admissions_public_visible'] ?? false),
                    'revision' => $data['revision'] + 1,
                ]
            );
            $institution->settings = $settings;
            $institution->save();
            activity()->causedBy($actor)->performedOn($institution)->withProperties([
                'announcements' => count($data['announcements']),
                'admissions_public_visible' => $settings['public_portal']['admissions_public_visible'],
                'revision' => $data['revision'] + 1,
            ])->log('public_portal_updated');

            return $institution;
        });
    }

    public function setAdmissionsVisibility(User $actor, bool $visible): Institution
    {
        return DB::transaction(function () use ($actor, $visible) {
            $institution = Institution::whereKey($actor->institution_id)->lockForUpdate()->firstOrFail();
            $settings = $institution->settings ?? [];
            $previous = $settings['public_portal'] ?? [];
            $previousVisible = (bool) ($previous['admissions_public_visible'] ?? false);
            $nextRevision = (int) ($previous['revision'] ?? 0) + 1;

            $settings['public_portal'] = array_merge($previous, [
                'admissions_public_visible' => $visible,
                'revision' => $nextRevision,
            ]);
            $institution->settings = $settings;
            $institution->save();

            activity()->causedBy($actor)->performedOn($institution)->withProperties([
                'admissions_public_visible' => $visible,
                'revision' => $nextRevision,
            ])->log('public_portal_admissions_visibility_updated');

            AuditLog::record([
                'user_id' => $actor->id,
                'institution_id' => $institution->id,
                'user_name' => $actor->name,
                'user_email' => $actor->email,
                'user_role' => $actor->getRoleNames()->first() ?? 'admin',
                'auditable_type' => Institution::class,
                'auditable_id' => $institution->id,
                'action' => $visible
                    ? 'Activation de la visibilité des inscriptions publiques'
                    : 'Masquage des inscriptions sur le portail public',
                'action_type' => 'PUBLIC_PORTAL',
                'event' => 'public_portal_admissions_visibility_updated',
                'description' => $visible
                    ? 'Affichage du calendrier, du guide TAFEM/CNAEM et de l’admissibilité sur la page d’accueil.'
                    : 'Clôture et masquage des sections d’inscription sur la page d’accueil publique.',
                'method' => request()->method(),
                'url' => request()->path(),
                'ip_address' => request()->ip() ?? '127.0.0.1',
                'user_agent' => request()->userAgent(),
                'old_values' => ['admissions_public_visible' => $previousVisible],
                'new_values' => ['admissions_public_visible' => $visible],
                'severity' => 'warning',
            ]);

            return $institution;
        });
    }
}
