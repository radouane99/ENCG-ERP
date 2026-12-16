<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Api\Auth\SessionController;
use App\Http\Controllers\Controller;
use App\Http\Middleware\EnforceAccessControl;
use App\Models\BlockedIp;
use App\Models\FailedLoginAttempt;
use App\Models\SiteVisitSession;
use App\Models\User;
use App\Services\Security\GeoIpResolver;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Symfony\Component\HttpFoundation\BinaryFileResponse;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminGlobalControlController extends Controller
{
    /**
     * Lightweight real-time telemetry heartbeat (called by both public visitors & authenticated users/APK).
     */
    public function heartbeat(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'session_key' => 'required|string|min:8|max:64',
            'path' => 'required|string|max:255',
            'title' => 'nullable|string|max:255',
            'is_pageview' => 'sometimes|boolean',
            'device_type' => 'nullable|string|in:desktop,mobile,tablet,apk',
        ]);

        // Resolve authenticated user via Sanctum guard even on public endpoint
        $user = Auth::guard('sanctum')->user() ?? $request->user();
        $ip = (string) ($request->ip() ?? '127.0.0.1');
        $ua = Str::limit((string) ($request->userAgent() ?? ''), 500, '');
        $browserOs = SessionController::parseBrowserAndOs($ua);

        $deviceType = $validated['device_type'] ?? null;
        if (! $deviceType) {
            $lowerUa = strtolower($ua);
            if (strtolower((string) $request->header('X-Client')) === 'mobile') {
                $deviceType = 'apk';
            } elseif (str_contains($lowerUa, 'ipad') || str_contains($lowerUa, 'tablet')) {
                $deviceType = 'tablet';
            } elseif (str_contains($lowerUa, 'mobile') || str_contains($lowerUa, 'android') || str_contains($lowerUa, 'iphone')) {
                $deviceType = 'mobile';
            } else {
                $deviceType = 'desktop';
            }
        }

        $now = now();
        $session = SiteVisitSession::query()->where('session_key', $validated['session_key'])->first();

        if (! $session) {
            SiteVisitSession::query()->create([
                'session_key' => $validated['session_key'],
                'user_id' => $user?->id,
                'ip_address' => $ip,
                'country_city' => GeoIpResolver::resolve($ip),
                'user_agent' => $ua,
                'browser_os' => $browserOs,
                'device_type' => $deviceType,
                'current_path' => Str::limit($validated['path'], 250, ''),
                'last_page_title' => isset($validated['title']) ? Str::limit($validated['title'], 250, '') : null,
                'page_views' => 1,
                'duration_seconds' => 0,
                'started_at' => $now,
                'last_seen_at' => $now,
            ]);
        } else {
            $elapsed = max(0, (int) $session->started_at->diffInSeconds($now));
            $isNewView = $request->boolean('is_pageview') || $session->current_path !== $validated['path'];

            $session->forceFill([
                'user_id' => $user?->id ?? $session->user_id,
                'ip_address' => $ip,
                'country_city' => $session->country_city ?: GeoIpResolver::resolve($ip),
                'user_agent' => $ua ?: $session->user_agent,
                'browser_os' => $browserOs,
                'device_type' => $deviceType,
                'current_path' => Str::limit($validated['path'], 250, ''),
                'last_page_title' => isset($validated['title']) ? Str::limit($validated['title'], 250, '') : $session->last_page_title,
                'page_views' => $isNewView ? ($session->page_views + 1) : $session->page_views,
                'duration_seconds' => min($elapsed, 86400 * 7),
                'last_seen_at' => $now,
            ])->save();
        }

        return response()->json(['success' => true]);
    }

    /**
     * Global Control Center overview (Google Analytics + Live Presence + Security Blocks).
     */
    public function overview(Request $request): JsonResponse
    {
        $now = now();
        $onlineCutoff = $now->copy()->subMinutes(3);
        $todayStart = $now->copy()->startOfDay();
        $last24h = $now->copy()->subHours(24);
        $last7d = $now->copy()->subDays(7);

        $onlineCount = SiteVisitSession::query()
            ->where('last_seen_at', '>=', $onlineCutoff)
            ->count();

        $visitsToday = SiteVisitSession::query()
            ->where('started_at', '>=', $todayStart)
            ->count();

        $uniqueIpsToday = SiteVisitSession::query()
            ->where('started_at', '>=', $todayStart)
            ->distinct('ip_address')
            ->count('ip_address');

        $pageViews24h = (int) SiteVisitSession::query()
            ->where('last_seen_at', '>=', $last24h)
            ->sum('page_views');

        $avgDurationSec = (int) round((float) SiteVisitSession::query()
            ->where('started_at', '>=', $last7d)
            ->where('duration_seconds', '>', 0)
            ->avg('duration_seconds'));

        $suspendedUsersCount = User::query()->where('is_active', false)->count();
        $blockedIpsCount = BlockedIp::query()
            ->where(function ($q) use ($now) {
                $q->whereNull('expires_at')->orWhere('expires_at', '>', $now);
            })
            ->count();

        // Hourly traffic over last 24 hours
        $recent24hSessions = SiteVisitSession::query()
            ->where('last_seen_at', '>=', $last24h)
            ->get(['started_at', 'last_seen_at', 'ip_address', 'page_views']);

        $hourlyMap = [];
        for ($h = 23; $h >= 0; $h--) {
            $slot = $now->copy()->subHours($h);
            $key = $slot->format('Y-m-d H');
            $hourlyMap[$key] = [
                'hour' => $slot->format('H').'h',
                'visits' => 0,
                'page_views' => 0,
                'ips' => [],
            ];
        }

        foreach ($recent24hSessions as $s) {
            $key = $s->last_seen_at?->format('Y-m-d H');
            if ($key && isset($hourlyMap[$key])) {
                $hourlyMap[$key]['visits']++;
                $hourlyMap[$key]['page_views'] += (int) $s->page_views;
                $hourlyMap[$key]['ips'][$s->ip_address] = true;
            }
        }

        $hourlyTraffic = array_values(array_map(fn (array $row) => [
            'hour' => $row['hour'],
            'visits' => $row['visits'],
            'page_views' => $row['page_views'],
            'unique_ips' => count($row['ips']),
        ], $hourlyMap));

        // Device breakdown (7 days)
        $deviceCounts = SiteVisitSession::query()
            ->where('started_at', '>=', $last7d)
            ->select('device_type', DB::raw('COUNT(*) as total'))
            ->groupBy('device_type')
            ->pluck('total', 'device_type')
            ->all();

        // Top visited pages (7 days)
        $topPages = SiteVisitSession::query()
            ->where('last_seen_at', '>=', $last7d)
            ->select(
                'current_path',
                DB::raw('SUM(page_views) as views'),
                DB::raw('COUNT(*) as sessions'),
                DB::raw('ROUND(AVG(duration_seconds)) as avg_duration')
            )
            ->groupBy('current_path')
            ->orderByDesc('views')
            ->limit(10)
            ->get()
            ->map(fn ($row) => [
                'path' => (string) $row->current_path,
                'views' => (int) $row->views,
                'sessions' => (int) $row->sessions,
                'avg_duration' => (int) $row->avg_duration,
            ])
            ->values()
            ->all();

        // Blocked IP lookup set
        $blockedIpRows = BlockedIp::query()
            ->with('blocker:id,name')
            ->orderByDesc('created_at')
            ->limit(100)
            ->get();

        $blockedSet = [];
        foreach ($blockedIpRows as $b) {
            if (! $b->expires_at || $b->expires_at->isFuture()) {
                $blockedSet[$b->ip_address] = true;
            }
        }

        // Live & recent sessions (last 100)
        $search = trim((string) $request->query('search', ''));
        $onlyOnline = $request->boolean('only_online', false);

        $sessionsQuery = SiteVisitSession::query()
            ->with(['user' => fn ($q) => $q->with('roles:id,name')->select('id', 'name', 'email', 'is_active', 'suspension_reason')])
            ->orderByDesc('last_seen_at');

        if ($onlyOnline) {
            $sessionsQuery->where('last_seen_at', '>=', $onlineCutoff);
        }

        if ($search !== '') {
            $sessionsQuery->where(function ($q) use ($search) {
                $q->where('ip_address', 'like', "%{$search}%")
                    ->orWhere('current_path', 'like', "%{$search}%")
                    ->orWhere('browser_os', 'like', "%{$search}%")
                    ->orWhereHas('user', function ($uq) use ($search) {
                        $uq->where('name', 'like', "%{$search}%")
                            ->orWhere('email', 'like', "%{$search}%");
                    });
            });
        }

        $sessions = $sessionsQuery->limit(100)->get()->map(function (SiteVisitSession $s) use ($onlineCutoff, $blockedSet) {
            $u = $s->user;

            return [
                'id' => $s->id,
                'session_key' => $s->session_key,
                'is_online' => $s->last_seen_at !== null && $s->last_seen_at->gte($onlineCutoff),
                'user' => $u ? [
                    'id' => $u->id,
                    'name' => $u->name,
                    'email' => $u->email,
                    'is_active' => (bool) $u->is_active,
                    'suspension_reason' => $u->suspension_reason,
                    'roles' => $u->roles->pluck('name')->values()->all(),
                ] : null,
                'ip_address' => $s->ip_address,
                'country_city' => $s->country_city ?: GeoIpResolver::resolve($s->ip_address),
                'is_ip_blocked' => isset($blockedSet[$s->ip_address]),
                'browser_os' => $s->browser_os ?: 'Navigateur',
                'device_type' => $s->device_type ?: 'desktop',
                'current_path' => $s->current_path,
                'page_views' => (int) $s->page_views,
                'duration_seconds' => (int) $s->duration_seconds,
                'started_at' => $s->started_at?->toIso8601String(),
                'last_seen_at' => $s->last_seen_at?->toIso8601String(),
            ];
        })->values()->all();

        // Suspended users list
        $suspendedUsers = User::query()
            ->with('roles:id,name')
            ->where('is_active', false)
            ->orderByDesc('updated_at')
            ->limit(100)
            ->get(['id', 'name', 'email', 'is_active', 'suspension_reason', 'last_login_ip', 'updated_at'])
            ->map(fn (User $u) => [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'roles' => $u->roles->pluck('name')->values()->all(),
                'suspension_reason' => $u->suspension_reason ?: 'Compte suspendu par l’administration.',
                'last_login_ip' => $u->last_login_ip,
                'updated_at' => $u->updated_at?->toIso8601String(),
            ])
            ->values()
            ->all();

        $blockedIps = $blockedIpRows->map(fn (BlockedIp $b) => [
            'id' => $b->id,
            'ip_address' => $b->ip_address,
            'reason' => $b->reason,
            'blocked_by' => $b->blocker?->name ?? 'Administration',
            'expires_at' => $b->expires_at?->toIso8601String(),
            'created_at' => $b->created_at?->toIso8601String(),
        ])->values()->all();

        // Failed login attempts & brute-force alerts (5+ attempts from same IP in last 15 min)
        $failedLogins = [];
        $bruteForceAlerts = [];
        try {
            $failedRows = FailedLoginAttempt::query()
                ->orderByDesc('created_at')
                ->limit(80)
                ->get();

            $failedLogins = $failedRows->map(fn (FailedLoginAttempt $f) => [
                'id' => $f->id,
                'identifier' => $f->identifier,
                'ip_address' => $f->ip_address,
                'country_city' => $f->country_city ?: GeoIpResolver::resolve($f->ip_address),
                'is_ip_blocked' => isset($blockedSet[$f->ip_address]),
                'browser_os' => SessionController::parseBrowserAndOs((string) ($f->user_agent ?? '')),
                'created_at' => $f->created_at?->toIso8601String(),
            ])->values()->all();

            $bruteForceAlerts = FailedLoginAttempt::query()
                ->where('created_at', '>=', $now->copy()->subMinutes(15))
                ->select('ip_address', DB::raw('COUNT(*) as attempts'), DB::raw('MAX(created_at) as last_attempt'))
                ->groupBy('ip_address')
                ->havingRaw('COUNT(*) >= 5')
                ->orderByDesc('attempts')
                ->get()
                ->map(fn ($row) => [
                    'ip_address' => (string) $row->ip_address,
                    'attempts' => (int) $row->attempts,
                    'country_city' => GeoIpResolver::resolve((string) $row->ip_address),
                    'is_ip_blocked' => isset($blockedSet[(string) $row->ip_address]),
                    'last_attempt' => (string) $row->last_attempt,
                ])
                ->values()
                ->all();
        } catch (\Throwable) {
            $failedLogins = [];
            $bruteForceAlerts = [];
        }

        $maintenance = Cache::get(EnforceAccessControl::MAINTENANCE_CACHE_KEY, [
            'active' => false,
            'message' => 'Maintenance technique en cours. La plateforme ENCG Fès revient dans quelques minutes.',
            'eta' => '',
            'updated_by' => null,
            'updated_at' => null,
        ]);

        $broadcast = Cache::get(EnforceAccessControl::BROADCAST_CACHE_KEY, [
            'active' => false,
            'level' => 'info',
            'message' => '',
            'updated_by' => null,
            'updated_at' => null,
        ]);

        return response()->json([
            'success' => true,
            'data' => [
                'kpis' => [
                    'online_now' => $onlineCount,
                    'visits_today' => $visitsToday,
                    'unique_ips_today' => $uniqueIpsToday,
                    'page_views_24h' => $pageViews24h,
                    'avg_duration_seconds' => $avgDurationSec,
                    'suspended_users' => $suspendedUsersCount,
                    'blocked_ips' => $blockedIpsCount,
                    'failed_logins_24h' => count($failedLogins),
                ],
                'hourly_traffic' => $hourlyTraffic,
                'devices' => [
                    'desktop' => (int) ($deviceCounts['desktop'] ?? 0),
                    'mobile' => (int) ($deviceCounts['mobile'] ?? 0),
                    'tablet' => (int) ($deviceCounts['tablet'] ?? 0),
                    'apk' => (int) ($deviceCounts['apk'] ?? 0),
                ],
                'top_pages' => $topPages,
                'sessions' => $sessions,
                'suspended_users' => $suspendedUsers,
                'blocked_ips' => $blockedIps,
                'failed_logins' => $failedLogins,
                'brute_force_alerts' => $bruteForceAlerts,
                'maintenance' => $maintenance,
                'broadcast' => $broadcast,
                'admin_current_ip' => (string) ($request->ip() ?? ''),
            ],
        ]);
    }

    /**
     * Suspend a user immediately, revoke all Sanctum tokens (Web + APK), and set custom admin notice.
     */
    public function suspendUser(Request $request, int $userId): JsonResponse
    {
        $validated = $request->validate([
            'reason' => 'nullable|string|max:450',
        ]);

        $actor = $request->user();
        if ($actor && (int) $actor->id === $userId) {
            return response()->json(['message' => 'Vous ne pouvez pas suspendre votre propre compte administrateur.'], 422);
        }

        $target = User::with('roles')->findOrFail($userId);
        if ($target->hasRole(['super-admin', 'super_admin'])) {
            return response()->json(['message' => 'Impossible de suspendre un compte Super-Administrateur.'], 403);
        }

        $reason = trim((string) ($validated['reason'] ?? ''));
        if ($reason === '') {
            $reason = 'Votre accès a été suspendu suite à une vérification de sécurité. Veuillez contacter l’administration de l’ENCG Fès.';
        }

        $target->forceFill([
            'is_active' => false,
            'suspension_reason' => $reason,
        ])->save();

        // Instant forced logout across Web & Mobile APK
        $target->tokens()->delete();

        return response()->json([
            'success' => true,
            'message' => "Accès révoqué et compte de {$target->name} suspendu immédiatement.",
        ]);
    }

    /**
     * Reactivate a previously suspended user account.
     */
    public function reactivateUser(int $userId): JsonResponse
    {
        $target = User::findOrFail($userId);
        $target->forceFill([
            'is_active' => true,
            'suspension_reason' => null,
        ])->save();

        return response()->json([
            'success' => true,
            'message' => "Compte de {$target->name} réactivé avec succès.",
        ]);
    }

    /**
     * Force logout a user on all devices (Web + APK) without disabling their account.
     */
    public function forceLogoutUser(Request $request, int $userId): JsonResponse
    {
        $actor = $request->user();
        if ($actor && (int) $actor->id === $userId) {
            return response()->json(['message' => 'Impossible de révoquer votre propre session ici.'], 422);
        }

        $target = User::findOrFail($userId);
        $count = $target->tokens()->delete();

        return response()->json([
            'success' => true,
            'message' => "{$count} session(s) active(s) de {$target->name} déconnectée(s).",
        ]);
    }

    /**
     * Block an IP address across the platform (returning 403 "Veuillez contacter l'administration").
     */
    public function blockIp(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'ip_address' => 'required|ip',
            'reason' => 'nullable|string|max:450',
            'hours' => 'nullable|integer|min:1|max:8760',
        ]);

        $ip = trim($validated['ip_address']);
        if ($ip === (string) $request->ip()) {
            return response()->json(['message' => 'Sécurité : vous ne pouvez pas bloquer votre propre adresse IP actuelle.'], 422);
        }

        $reason = trim((string) ($validated['reason'] ?? ''));
        if ($reason === '') {
            $reason = 'Activité suspecte détectée depuis cette adresse IP.';
        }

        $expiresAt = isset($validated['hours']) ? now()->addHours((int) $validated['hours']) : null;

        BlockedIp::query()->updateOrCreate(
            ['ip_address' => $ip],
            [
                'reason' => $reason,
                'blocked_by' => $request->user()?->id,
                'expires_at' => $expiresAt,
            ]
        );

        Cache::forget(EnforceAccessControl::BLOCKED_IPS_CACHE_KEY);

        return response()->json([
            'success' => true,
            'message' => "Adresse IP {$ip} bloquée immédiatement.",
        ]);
    }

    /**
     * Unblock an IP address.
     */
    public function unblockIp(int $id): JsonResponse
    {
        $row = BlockedIp::findOrFail($id);
        $ip = $row->ip_address;
        $row->delete();
        Cache::forget(EnforceAccessControl::BLOCKED_IPS_CACHE_KEY);

        return response()->json([
            'success' => true,
            'message' => "Adresse IP {$ip} débloquée.",
        ]);
    }

    /**
     * Public system status endpoint polled by Web, Mobile APK & Campus TV for Maintenance & Live Broadcast Banner.
     */
    public function systemStatus(): JsonResponse
    {
        $maintenance = Cache::get(EnforceAccessControl::MAINTENANCE_CACHE_KEY, [
            'active' => false,
            'message' => 'Maintenance technique en cours. La plateforme ENCG Fès revient dans quelques minutes.',
            'eta' => '',
        ]);

        $broadcast = Cache::get(EnforceAccessControl::BROADCAST_CACHE_KEY, [
            'active' => false,
            'level' => 'info',
            'message' => '',
        ]);

        return response()->json([
            'success' => true,
            'data' => [
                'maintenance' => $maintenance,
                'broadcast' => $broadcast,
            ],
        ]);
    }

    /**
     * Toggle ENCG Maintenance Mode (Admins stay connected, other users see Zellige maintenance screen).
     */
    public function updateMaintenance(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'active' => 'required|boolean',
            'message' => 'nullable|string|max:400',
            'eta' => 'nullable|string|max:100',
        ]);

        $payload = [
            'active' => (bool) $validated['active'],
            'message' => trim((string) ($validated['message'] ?? '')) ?: 'Maintenance technique en cours. La plateforme ENCG Fès revient dans quelques minutes.',
            'eta' => trim((string) ($validated['eta'] ?? '')),
            'updated_by' => $request->user()?->name ?? 'Administration',
            'updated_at' => now()->toIso8601String(),
        ];

        Cache::put(EnforceAccessControl::MAINTENANCE_CACHE_KEY, $payload, now()->addDays(30));

        return response()->json([
            'success' => true,
            'message' => $payload['active']
                ? 'Mode Maintenance ENCG Fès ACTIVÉ.'
                : 'Mode Maintenance désactivé — accès rétabli pour tous.',
            'data' => $payload,
        ]);
    }

    /**
     * Publish or clear a real-time Campus Broadcast Banner across Web, Android APK & /campus-tv.
     */
    public function updateBroadcast(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'active' => 'required|boolean',
            'level' => 'nullable|string|in:info,warning,urgent',
            'message' => 'nullable|string|max:320',
        ]);

        $payload = [
            'active' => (bool) $validated['active'] && trim((string) ($validated['message'] ?? '')) !== '',
            'level' => $validated['level'] ?? 'info',
            'message' => trim((string) ($validated['message'] ?? '')),
            'updated_by' => $request->user()?->name ?? 'Administration',
            'updated_at' => now()->toIso8601String(),
        ];

        Cache::put(EnforceAccessControl::BROADCAST_CACHE_KEY, $payload, now()->addDays(14));

        return response()->json([
            'success' => true,
            'message' => $payload['active']
                ? 'Bannière d’annonce diffusée en direct sur Web, APK et Campus TV.'
                : 'Bannière d’annonce désactivée.',
            'data' => $payload,
        ]);
    }

    /**
     * Export visit sessions audit trail as UTF-8 BOM CSV (Excel-ready).
     */
    public function exportSessionsCsv(): StreamedResponse
    {
        $filename = 'ENCG_Fes_Audit_Trafic_'.now()->format('Y-m-d_His').'.csv';

        return response()->streamDownload(function () {
            $out = fopen('php://output', 'w');
            if ($out === false) {
                return;
            }
            // UTF-8 BOM for clean French/Arabic characters in Excel
            fwrite($out, "\xEF\xBB\xBF");
            fputcsv($out, [
                'ID',
                'Utilisateur',
                'Email',
                'Adresse IP',
                'Localisation (Ville/Pays)',
                'Appareil',
                'Navigateur/OS',
                'Page actuelle',
                'Pages vues',
                'Durée (sec)',
                'Entrée',
                'Dernière activité',
            ], ';');

            SiteVisitSession::query()
                ->with('user:id,name,email')
                ->orderByDesc('last_seen_at')
                ->limit(2000)
                ->chunk(200, function ($rows) use ($out) {
                    foreach ($rows as $s) {
                        fputcsv($out, [
                            $s->id,
                            $s->user?->name ?? 'Visiteur Public',
                            $s->user?->email ?? '',
                            $s->ip_address,
                            $s->country_city ?? '',
                            $s->device_type,
                            $s->browser_os ?? '',
                            $s->current_path,
                            $s->page_views,
                            $s->duration_seconds,
                            $s->started_at?->format('Y-m-d H:i:s') ?? '',
                            $s->last_seen_at?->format('Y-m-d H:i:s') ?? '',
                        ], ';');
                    }
                });

            fclose($out);
        }, $filename, [
            'Content-Type' => 'text/csv; charset=UTF-8',
        ]);
    }

    /**
     * Live Infrastructure Health, 2FA Administration Compliance & Backup Inventory.
     */
    public function systemHealth(): JsonResponse
    {
        // 1. Database ping + size
        $dbStart = microtime(true);
        $dbStatus = 'ok';
        $dbSizeMb = null;
        try {
            DB::select('SELECT 1');
            if (DB::getDriverName() === 'pgsql') {
                $row = DB::selectOne('SELECT pg_database_size(current_database()) AS size_bytes');
                if ($row && isset($row->size_bytes)) {
                    $dbSizeMb = round(((int) $row->size_bytes) / (1024 * 1024), 2);
                }
            }
        } catch (\Throwable) {
            $dbStatus = 'error';
        }
        $dbLatencyMs = round((microtime(true) - $dbStart) * 1000, 1);

        // 2. Cache / Redis ping
        $cacheStart = microtime(true);
        $cacheStatus = 'ok';
        try {
            $probeKey = 'encg_health_probe_'.Str::random(8);
            Cache::put($probeKey, 'ok', 10);
            $cacheStatus = Cache::get($probeKey) === 'ok' ? 'ok' : 'degraded';
            Cache::forget($probeKey);
        } catch (\Throwable) {
            $cacheStatus = 'error';
        }
        $cacheLatencyMs = round((microtime(true) - $cacheStart) * 1000, 1);

        // 3. Disk space
        $storagePath = storage_path();
        $diskFree = @disk_free_space($storagePath) ?: 0;
        $diskTotal = @disk_total_space($storagePath) ?: 1;
        $diskUsedPct = round((($diskTotal - $diskFree) / max(1, $diskTotal)) * 100, 1);

        // 4. Admin 2FA compliance
        $adminRoles = ['admin', 'super-admin', 'super_admin', 'institution-admin', 'institution_admin', 'director', 'scolarite'];
        $adminUsersQuery = User::query()
            ->where('is_active', true)
            ->whereHas('roles', fn ($q) => $q->whereIn('name', $adminRoles));
        $adminTotal = (clone $adminUsersQuery)->count();
        $admin2faEnabled = (clone $adminUsersQuery)->where('two_factor_enabled', true)->count();
        $admin2faRequired = (clone $adminUsersQuery)->where('two_factor_required', true)->count();

        // 5. Backups inventory
        $backups = $this->listBackups();

        return response()->json([
            'success' => true,
            'data' => [
                'database' => [
                    'status' => $dbStatus,
                    'driver' => DB::getDriverName(),
                    'latency_ms' => $dbLatencyMs,
                    'size_mb' => $dbSizeMb,
                ],
                'cache' => [
                    'status' => $cacheStatus,
                    'driver' => config('cache.default'),
                    'latency_ms' => $cacheLatencyMs,
                ],
                'disk' => [
                    'free_gb' => round($diskFree / (1024 ** 3), 2),
                    'total_gb' => round($diskTotal / (1024 ** 3), 2),
                    'used_pct' => $diskUsedPct,
                ],
                'security' => [
                    'app_debug' => (bool) config('app.debug'),
                    'app_env' => (string) config('app.env'),
                    'sanctum_expiration_minutes' => (int) config('sanctum.expiration', 480),
                    'admin_total' => $adminTotal,
                    'admin_2fa_enabled' => $admin2faEnabled,
                    'admin_2fa_required' => $admin2faRequired,
                    'all_admins_enforced' => $adminTotal > 0 && $admin2faRequired >= $adminTotal,
                ],
                'backups' => $backups,
            ],
        ]);
    }

    /**
     * Create an on-demand compressed database backup in storage/app/backups (with 14-file rotation).
     */
    public function triggerBackup(Request $request): JsonResponse
    {
        $dir = storage_path('app/backups');
        File::ensureDirectoryExists($dir);

        $timestamp = now()->format('Y-m-d_His');
        $filename = "encg_backup_{$timestamp}.json.gz";
        $fullPath = $dir.DIRECTORY_SEPARATOR.$filename;

        $criticalTables = [
            'users',
            'students',
            'professors',
            'filieres',
            'modules',
            'groups',
            'schedules',
            'grades',
            'document_requests',
            'blocked_ips',
        ];

        $snapshot = [
            'generated_at' => now()->toIso8601String(),
            'generated_by' => $request->user()?->email ?? 'system',
            'driver' => DB::getDriverName(),
            'tables' => [],
        ];

        foreach ($criticalTables as $table) {
            try {
                if (DB::getSchemaBuilder()->hasTable($table)) {
                    $snapshot['tables'][$table] = DB::table($table)->limit(10000)->get()->map(fn ($r) => (array) $r)->all();
                }
            } catch (\Throwable) {
                // Skip unavailable table
            }
        }

        $encoded = json_encode($snapshot, JSON_UNESCAPED_UNICODE);
        $compressed = gzencode($encoded !== false ? $encoded : '{}', 6);
        File::put($fullPath, $compressed !== false ? $compressed : '');

        // Retention: keep only latest 14 backups
        $allFiles = collect(File::files($dir))
            ->sortByDesc(fn ($f) => $f->getMTime())
            ->values();

        foreach ($allFiles->slice(14) as $oldFile) {
            File::delete($oldFile->getPathname());
        }

        return response()->json([
            'success' => true,
            'message' => "Sauvegarde compressée créée avec succès ({$filename}).",
            'data' => [
                'filename' => $filename,
                'size_kb' => round((@filesize($fullPath) ?: 0) / 1024, 1),
                'backups' => $this->listBackups(),
            ],
        ]);
    }

    /**
     * Download a stored backup archive safely (strict filename allowlist, zero path traversal).
     */
    public function downloadBackup(string $filename): BinaryFileResponse
    {
        abort_unless(preg_match('/^[a-zA-Z0-9._-]+\.(sql\.gz|json\.gz|zip)$/', $filename) === 1, 404);

        $fullPath = storage_path('app/backups'.DIRECTORY_SEPARATOR.$filename);
        abort_unless(File::exists($fullPath), 404);

        return response()->download($fullPath, $filename);
    }

    /**
     * Enforce or relax mandatory 2FA (TOTP) across all Administration & Scolarité accounts.
     */
    public function enforceAdmin2fa(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'required' => 'required|boolean',
        ]);

        $required = (bool) $validated['required'];
        $adminRoles = ['admin', 'super-admin', 'super_admin', 'institution-admin', 'institution_admin', 'director', 'scolarite'];

        $updated = User::query()
            ->where('is_active', true)
            ->whereHas('roles', fn ($q) => $q->whereIn('name', $adminRoles))
            ->update(['two_factor_required' => $required]);

        return response()->json([
            'success' => true,
            'message' => $required
                ? "Politique 2FA obligatoire activée pour {$updated} compte(s) d'administration."
                : "Politique 2FA obligatoire relâchée pour {$updated} compte(s).",
            'data' => [
                'required' => $required,
                'affected_users' => $updated,
            ],
        ]);
    }

    /**
     * Generate official Monthly CNDP 09-08 Security & Compliance Audit Report PDF.
     */
    public function exportCndpAuditPdf(Request $request): Response
    {
        $since = now()->subDays(30);
        $adminRoles = ['admin', 'super-admin', 'super_admin', 'institution-admin', 'institution_admin', 'director', 'scolarite'];
        $adminQuery = User::query()
            ->where('is_active', true)
            ->whereHas('roles', fn ($q) => $q->whereIn('name', $adminRoles));

        $stats = [
            'visits_30d' => SiteVisitSession::query()->where('started_at', '>=', $since)->count(),
            'unique_ips_30d' => SiteVisitSession::query()->where('started_at', '>=', $since)->distinct('ip_address')->count('ip_address'),
            'failed_logins_30d' => FailedLoginAttempt::query()->where('created_at', '>=', $since)->count(),
            'blocked_ips' => BlockedIp::query()->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))->count(),
            'suspended_users' => User::query()->where('is_active', false)->count(),
            'admin_total' => (clone $adminQuery)->count(),
            'admin_2fa_enabled' => (clone $adminQuery)->where('two_factor_enabled', true)->count(),
            'admin_2fa_required' => (clone $adminQuery)->where('two_factor_required', true)->count(),
            'backups_count' => count($this->listBackups()),
        ];

        $blockedIps = BlockedIp::query()
            ->with('blocker:id,name')
            ->where(fn ($q) => $q->whereNull('expires_at')->orWhere('expires_at', '>', now()))
            ->orderByDesc('created_at')
            ->limit(15)
            ->get()
            ->map(fn ($b) => [
                'ip_address' => $b->ip_address,
                'reason' => $b->reason ?: 'Activité suspecte',
                'blocked_by' => $b->blocker?->name ?? 'Système',
                'created_at' => $b->created_at?->format('d/m/Y H:i') ?? '—',
            ])->all();

        $recentFailed = FailedLoginAttempt::query()
            ->where('created_at', '>=', $since)
            ->orderByDesc('created_at')
            ->limit(10)
            ->get()
            ->map(fn ($f) => [
                'identifier' => $f->identifier,
                'ip_address' => $f->ip_address,
                'country_city' => $f->country_city ?: 'Inconnu',
                'created_at' => $f->created_at?->format('d/m/Y H:i') ?? '—',
            ])->all();

        $generatedAt = now()->format('d/m/Y à H:i');
        $generatedBy = $request->user()?->name ?? 'Administration ENCG Fès';
        $integrityHash = hash('sha256', json_encode([$generatedAt, $generatedBy, $stats]));

        $pdf = Pdf::loadView('pdf.cndp-security-audit', [
            'generated_at' => $generatedAt,
            'generated_by' => $generatedBy,
            'stats' => $stats,
            'blocked_ips' => $blockedIps,
            'recent_failed' => $recentFailed,
            'integrity_hash' => $integrityHash,
        ])->setPaper('a4', 'portrait');

        $filename = 'ENCG_Fes_Rapport_Securite_CNDP_'.now()->format('Y-m-d').'.pdf';

        return $pdf->download($filename);
    }

    /**
     * @return list<array{filename: string, size_kb: float, created_at: string}>
     */
    private function listBackups(): array
    {
        $dir = storage_path('app/backups');
        if (! File::isDirectory($dir)) {
            return [];
        }

        return collect(File::files($dir))
            ->filter(fn ($f) => preg_match('/\.(sql\.gz|json\.gz|zip)$/', $f->getFilename()) === 1)
            ->sortByDesc(fn ($f) => $f->getMTime())
            ->take(14)
            ->values()
            ->map(fn ($f) => [
                'filename' => $f->getFilename(),
                'size_kb' => round($f->getSize() / 1024, 1),
                'created_at' => date('d/m/Y H:i', $f->getMTime()),
            ])
            ->all();
    }
}
