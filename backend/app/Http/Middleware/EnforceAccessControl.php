<?php

namespace App\Http\Middleware;

use App\Models\BlockedIp;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;
use Symfony\Component\HttpFoundation\Response;

class EnforceAccessControl
{
    public const BLOCKED_IPS_CACHE_KEY = 'encg_security_blocked_ips_map_v1';

    public const MAINTENANCE_CACHE_KEY = 'encg_system_maintenance_v1';

    public const BROADCAST_CACHE_KEY = 'encg_system_broadcast_v1';

    public function handle(Request $request, Closure $next): Response
    {
        // Never block health checks or system-status endpoint
        if ($request->is('up', 'api/health/*', 'api/internal/*', 'api/v1/public/system-status')) {
            return $next($request);
        }

        $ip = (string) ($request->ip() ?? '');

        // 1. Check IP blocklist (cached 30s for near-zero overhead)
        if ($ip !== '') {
            $blockedMap = $this->getBlockedIpsMap();
            if (isset($blockedMap[$ip])) {
                $entry = $blockedMap[$ip];
                $expiresAt = $entry['expires_at'] ?? null;
                if (! $expiresAt || now()->lt($expiresAt)) {
                    $reason = $entry['reason'] ?: 'Accès restreint par l’administration.';

                    return response()->json([
                        'success' => false,
                        'blocked' => true,
                        'message' => "{$reason} Veuillez contacter l’administration de l’ENCG Fès.",
                    ], 403);
                }
            }
        }

        // 2. Check if authenticated user has been suspended
        $user = $request->user();
        if ($user && ! $user->is_active) {
            try {
                $user->tokens()->delete();
            } catch (\Throwable) {
                // ignore token revocation failure
            }

            $reason = trim((string) ($user->suspension_reason ?? ''));
            $message = $reason !== ''
                ? "{$reason} Veuillez contacter l’administration de l’ENCG Fès."
                : 'Votre accès a été suspendu par l’administration. Veuillez contacter l’administration de l’ENCG Fès.';

            return response()->json([
                'success' => false,
                'suspended' => true,
                'message' => $message,
            ], 403);
        }

        return $next($request);
    }

    /**
     * @return array<string, array{reason: string, expires_at: string|null}>
     */
    private function getBlockedIpsMap(): array
    {
        try {
            return Cache::remember(self::BLOCKED_IPS_CACHE_KEY, 30, function () {
                if (! Schema::hasTable('blocked_ips')) {
                    return [];
                }

                return BlockedIp::query()
                    ->where(function ($q) {
                        $q->whereNull('expires_at')->orWhere('expires_at', '>', now());
                    })
                    ->get(['ip_address', 'reason', 'expires_at'])
                    ->keyBy('ip_address')
                    ->map(fn (BlockedIp $row) => [
                        'reason' => (string) $row->reason,
                        'expires_at' => $row->expires_at?->toIso8601String(),
                    ])
                    ->all();
            });
        } catch (\Throwable) {
            return [];
        }
    }
}
