<?php

namespace App\Services\Security;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

class GeoIpResolver
{
    /**
     * Resolve an IP address to a concise "City, Country" label with 24h cache.
     * Local / LAN / Docker private IPs return immediately without any network call.
     */
    public static function resolve(?string $ip): string
    {
        $ip = trim((string) $ip);
        if ($ip === '' || $ip === '127.0.0.1' || $ip === '::1') {
            return 'Local / Campus';
        }

        if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) === false) {
            return 'Réseau Interne ENCG';
        }

        return Cache::remember("geoip_v1:{$ip}", now()->addHours(24), function () use ($ip) {
            try {
                $res = Http::timeout(1.5)->get("http://ip-api.com/json/{$ip}", [
                    'fields' => 'status,country,city',
                    'lang' => 'fr',
                ]);
                if ($res->successful() && ($res->json('status') === 'success')) {
                    $city = trim((string) $res->json('city', ''));
                    $country = trim((string) $res->json('country', ''));
                    if ($city !== '' && $country !== '') {
                        return "{$city}, {$country}";
                    }
                    if ($country !== '') {
                        return $country;
                    }
                }
            } catch (\Throwable) {
                // Non-blocking if offline or external geo API times out
            }

            return 'Externe';
        });
    }
}
