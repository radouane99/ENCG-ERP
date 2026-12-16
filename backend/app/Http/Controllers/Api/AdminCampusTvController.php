<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Institution;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class AdminCampusTvController extends Controller
{
    public static function defaultConfig(): array
    {
        return [
            'tv_title' => 'Portail d’Affichage Officiel — Hall & Amphithéâtres ENCG Fès',
            'rotation_seconds' => 15,
            'show_club_events' => true,
            'show_admin_notices' => true,
            'show_mobile_app_slide' => true,
            'show_top_clubs_sidebar' => true,
            'show_app_qr_sidebar' => true,
            'show_ticker' => true,
            'pinned_slide_key' => null,
            'custom_slides' => [],
            'custom_ticker_messages' => [],
        ];
    }

    public static function loadConfig(?Institution $institution): array
    {
        $defaults = self::defaultConfig();
        if (! $institution) {
            return $defaults;
        }

        $settings = is_array($institution->settings) ? $institution->settings : [];
        $saved = is_array($settings['campus_tv'] ?? null) ? $settings['campus_tv'] : [];

        $merged = array_merge($defaults, $saved);
        $merged['rotation_seconds'] = max(5, min(60, (int) ($merged['rotation_seconds'] ?? 15)));
        $merged['custom_slides'] = is_array($merged['custom_slides'] ?? null) ? array_values($merged['custom_slides']) : [];
        $merged['custom_ticker_messages'] = is_array($merged['custom_ticker_messages'] ?? null) ? array_values($merged['custom_ticker_messages']) : [];

        return $merged;
    }

    private function saveConfig(Institution $institution, array $config): array
    {
        $settings = is_array($institution->settings) ? $institution->settings : [];
        $settings['campus_tv'] = $config;
        $institution->settings = $settings;
        $institution->save();

        return $config;
    }

    private function resolveInstitution(Request $request): Institution
    {
        return Institution::find($request->user()?->institution_id ?? 1) ?? Institution::firstOrFail();
    }

    public function getConfig(Request $request): JsonResponse
    {
        $institution = $this->resolveInstitution($request);

        return response()->json([
            'success' => true,
            'data' => self::loadConfig($institution),
        ]);
    }

    public function updateConfig(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'tv_title' => 'sometimes|string|max:160',
            'rotation_seconds' => 'sometimes|integer|min:5|max:60',
            'show_club_events' => 'sometimes|boolean',
            'show_admin_notices' => 'sometimes|boolean',
            'show_mobile_app_slide' => 'sometimes|boolean',
            'show_top_clubs_sidebar' => 'sometimes|boolean',
            'show_app_qr_sidebar' => 'sometimes|boolean',
            'show_ticker' => 'sometimes|boolean',
            'pinned_slide_key' => 'nullable|string|max:120',
            'custom_ticker_messages' => 'sometimes|array|max:30',
            'custom_ticker_messages.*.id' => 'required_with:custom_ticker_messages|string|max:64',
            'custom_ticker_messages.*.text' => 'required_with:custom_ticker_messages|string|max:240',
            'custom_ticker_messages.*.is_active' => 'required_with:custom_ticker_messages|boolean',
        ]);

        $institution = $this->resolveInstitution($request);
        $config = self::loadConfig($institution);

        foreach ($validated as $k => $v) {
            $config[$k] = $v;
        }

        $saved = $this->saveConfig($institution, $config);

        return response()->json([
            'success' => true,
            'message' => 'Configuration Campus TV enregistrée et appliquée en direct.',
            'data' => $saved,
        ]);
    }

    public function storeSlide(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'title' => 'required|string|max:140',
            'badge' => 'nullable|string|max:60',
            'subtitle' => 'nullable|string|max:200',
            'body' => 'nullable|string|max:600',
            'theme' => 'nullable|string|in:navy,gold,emerald,crimson',
            'qr_url' => 'nullable|string|max:300',
            'qr_label' => 'nullable|string|max:100',
            'image' => 'nullable|file|mimes:jpg,jpeg,png,webp|max:6144',
        ]);

        $institution = $this->resolveInstitution($request);
        $config = self::loadConfig($institution);

        $imageUrl = null;
        if ($request->hasFile('image')) {
            $path = $request->file('image')->store('campus-tv', 'public');
            $imageUrl = '/storage/'.$path;
        }

        $slide = [
            'id' => 'tv_'.Str::lower(Str::random(10)),
            'title' => trim($validated['title']),
            'badge' => trim((string) ($validated['badge'] ?? '')) ?: 'ANNONCE ENCG FÈS',
            'subtitle' => trim((string) ($validated['subtitle'] ?? '')),
            'body' => trim((string) ($validated['body'] ?? '')),
            'theme' => $validated['theme'] ?? 'navy',
            'qr_url' => trim((string) ($validated['qr_url'] ?? '')),
            'qr_label' => trim((string) ($validated['qr_label'] ?? '')) ?: 'Scannez pour en savoir plus',
            'image_url' => $imageUrl,
            'is_active' => true,
            'created_at' => now()->toIso8601String(),
        ];

        $config['custom_slides'][] = $slide;
        $saved = $this->saveConfig($institution, $config);

        return response()->json([
            'success' => true,
            'message' => 'Diapositive ajoutée à l’écran Campus TV.',
            'data' => $saved,
        ], 201);
    }

    public function updateSlide(Request $request, string $slideId): JsonResponse
    {
        $validated = $request->validate([
            'title' => 'sometimes|string|max:140',
            'badge' => 'sometimes|nullable|string|max:60',
            'subtitle' => 'sometimes|nullable|string|max:200',
            'body' => 'sometimes|nullable|string|max:600',
            'theme' => 'sometimes|string|in:navy,gold,emerald,crimson',
            'qr_url' => 'sometimes|nullable|string|max:300',
            'qr_label' => 'sometimes|nullable|string|max:100',
            'is_active' => 'sometimes|boolean',
        ]);

        $institution = $this->resolveInstitution($request);
        $config = self::loadConfig($institution);
        $found = false;

        foreach ($config['custom_slides'] as &$slide) {
            if (($slide['id'] ?? '') === $slideId) {
                foreach ($validated as $k => $v) {
                    $slide[$k] = $v;
                }
                $found = true;
                break;
            }
        }
        unset($slide);

        abort_unless($found, 404, 'Diapositive introuvable.');

        $saved = $this->saveConfig($institution, $config);

        return response()->json([
            'success' => true,
            'message' => 'Diapositive mise à jour.',
            'data' => $saved,
        ]);
    }

    public function reorderSlides(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'ordered_ids' => 'required|array',
            'ordered_ids.*' => 'string|max:64',
        ]);

        $institution = $this->resolveInstitution($request);
        $config = self::loadConfig($institution);

        $byId = [];
        foreach ($config['custom_slides'] as $slide) {
            $byId[$slide['id']] = $slide;
        }

        $reordered = [];
        foreach ($validated['ordered_ids'] as $id) {
            if (isset($byId[$id])) {
                $reordered[] = $byId[$id];
                unset($byId[$id]);
            }
        }
        foreach ($byId as $remaining) {
            $reordered[] = $remaining;
        }

        $config['custom_slides'] = $reordered;
        $saved = $this->saveConfig($institution, $config);

        return response()->json([
            'success' => true,
            'message' => 'Ordre des diapositives mis à jour.',
            'data' => $saved,
        ]);
    }

    public function deleteSlide(Request $request, string $slideId): JsonResponse
    {
        $institution = $this->resolveInstitution($request);
        $config = self::loadConfig($institution);

        $remaining = [];
        foreach ($config['custom_slides'] as $slide) {
            if (($slide['id'] ?? '') === $slideId) {
                $img = (string) ($slide['image_url'] ?? '');
                if (str_starts_with($img, '/storage/campus-tv/')) {
                    Storage::disk('public')->delete(substr($img, strlen('/storage/')));
                }

                continue;
            }
            $remaining[] = $slide;
        }

        $config['custom_slides'] = $remaining;
        if (($config['pinned_slide_key'] ?? null) === "custom-{$slideId}") {
            $config['pinned_slide_key'] = null;
        }

        $saved = $this->saveConfig($institution, $config);

        return response()->json([
            'success' => true,
            'message' => 'Diapositive supprimée.',
            'data' => $saved,
        ]);
    }
}
