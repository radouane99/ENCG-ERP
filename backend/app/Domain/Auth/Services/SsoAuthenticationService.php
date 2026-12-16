<?php

declare(strict_types=1);

namespace App\Domain\Auth\Services;

use App\Domain\Auth\Dto\OidcIdentity;
use App\Domain\Auth\Exceptions\SsoAuthenticationException;
use App\Models\User;
use App\Services\LoginChallengeService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class SsoAuthenticationService
{
    public function __construct(
        private OidcClient $oidcClient
    ) {}

    /**
     * @return list<array{id: string, label: string, redirect: string}>
     */
    public function enabledProviders(): array
    {
        $out = [];
        foreach (array_keys(config('sso.providers', [])) as $id) {
            if (! is_string($id) || ! $this->oidcClient->isConfigured($id)) {
                continue;
            }
            $label = (string) (config('sso.providers.'.$id.'.label') ?: $id);
            $out[] = [
                'id' => $id,
                'label' => $label,
                'redirect' => '/api/v1/auth/sso/'.$id.'/redirect',
            ];
        }

        return $out;
    }

    /**
     * @return list<array{id: string, label: string, redirect: string, configured: bool}>
     */
    public function availableProvidersCatalog(): array
    {
        $out = [];
        foreach (array_keys(config('sso.providers', [])) as $id) {
            if (! is_string($id)) {
                continue;
            }
            $label = (string) (config('sso.providers.'.$id.'.label') ?: $id);
            $out[] = [
                'id' => $id,
                'label' => $label,
                'redirect' => '/api/v1/auth/sso/'.$id.'/redirect',
                'configured' => $this->oidcClient->isConfigured($id),
            ];
        }

        return $out;
    }

    public function redirect(string $provider, bool $remember = false, bool $mobile = false): RedirectResponse
    {
        $this->assertKnownProvider($provider);
        $request = $this->oidcClient->authorizationRequest($provider);

        Cache::put('sso_oidc_'.$request['state'], [
            'provider' => $provider,
            'nonce' => $request['nonce'],
            'verifier' => $request['verifier'],
            'remember' => $remember,
            'mobile' => $mobile,
        ], now()->addMinutes(10));

        return redirect()->away($request['url'])->withCookie(cookie('encg_sso_state', $request['state'], 10, '/', null, parse_url(config('app.url'), PHP_URL_SCHEME) === 'https' || app()->environment('production'), true, false, 'lax'));
    }

    public function callback(string $provider, Request $request): RedirectResponse|Response
    {
        $frontend = $this->frontendUrl();
        $isMobile = false;

        try {
            $this->assertKnownProvider($provider);
            $state = (string) $request->query('state', '');
            $code = (string) $request->query('code', '');
            if ($state === '' || $code === '' || ! hash_equals((string) $request->cookie('encg_sso_state', ''), $state)) {
                throw new SsoAuthenticationException('sso', 'Retour IdP incomplet.');
            }

            $session = Cache::pull('sso_oidc_'.$state);
            if (! is_array($session) || ($session['provider'] ?? null) !== $provider) {
                throw new SsoAuthenticationException('sso', 'État OIDC invalide ou expiré.');
            }

            $isMobile = (bool) ($session['mobile'] ?? false);

            $identity = $this->oidcClient->redeem(
                $provider,
                $code,
                (string) $session['verifier'],
                (string) $session['nonce'],
            );

            $user = $this->resolveUser($identity);
            $this->linkIdentity($user, $identity);

            $exchange = Str::random(64);
            $remember = (bool) ($session['remember'] ?? false);
            Cache::put('oauth_exchange_'.$exchange, [
                'user_id' => $user->id,
                'stamp' => LoginChallengeService::stamp($user),
                'browser_state' => $state,
                'remember' => $remember,
                'mobile' => $isMobile,
            ], now()->addMinutes(2));

            $query = 'code='.urlencode($exchange).($remember ? '&remember=1' : '');
            if ($isMobile) {
                return $this->mobileDeepLinkResponse($query, null);
            }

            return redirect()->away($frontend.'/auth/callback?'.$query);
        } catch (SsoAuthenticationException $e) {
            if ($isMobile) {
                return $this->mobileDeepLinkResponse('error='.urlencode($e->errorCode), $e->getMessage());
            }

            return redirect()->to($frontend.'/login?error='.urlencode($e->errorCode));
        } catch (\Throwable) {
            if ($isMobile) {
                return $this->mobileDeepLinkResponse('error=sso', 'Connexion SSO interrompue.');
            }

            return redirect()->to($frontend.'/login?error=sso');
        }
    }

    private function mobileDeepLinkResponse(string $query, ?string $errorMessage): Response
    {
        $schemeUrl = 'encgfes://auth/callback?'.$query;
        $intentUrl = 'intent://auth/callback?'.$query.'#Intent;scheme=encgfes;package=ma.usmba.encgfes.erp;end';
        $safeScheme = htmlspecialchars($schemeUrl, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $safeIntent = htmlspecialchars($intentUrl, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
        $jsScheme = json_encode($schemeUrl, JSON_UNESCAPED_SLASHES);
        $jsIntent = json_encode($intentUrl, JSON_UNESCAPED_SLASHES);
        $title = $errorMessage ? 'Retour vers ENCG Fès ERP' : 'Connexion Google réussie !';
        $subtitle = $errorMessage
            ? htmlspecialchars($errorMessage, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8')
            : "Redirection automatique vers l'application mobile ENCG Fès ERP…";

        $html = <<<HTML
<!doctype html>
<html lang="fr">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1" />
  <meta http-equiv="refresh" content="0;url={$safeScheme}" />
  <title>{$title}</title>
  <style>
    body{margin:0;min-height:100vh;display:flex;align-items:center;justify-content:center;background:#0c2340;color:#fff;font-family:system-ui,-apple-system,sans-serif;padding:24px;text-align:center}
    .card{max-width:380px;width:100%;background:rgba(255,255,255,.07);border:1px solid rgba(223,166,66,.35);border-radius:20px;padding:28px 22px}
    .badge{display:inline-block;background:rgba(223,166,66,.18);color:#DFA642;font-weight:800;font-size:11px;letter-spacing:.08em;text-transform:uppercase;padding:5px 12px;border-radius:999px;margin-bottom:14px}
    h1{margin:0 0 10px;font-size:20px;font-weight:900}
    p{margin:0 0 22px;font-size:13px;color:#cbd5e1;line-height:1.5}
    .btn{display:block;width:100%;box-sizing:border-box;background:#DFA642;color:#0c2340;text-decoration:none;font-weight:900;font-size:14px;padding:14px 18px;border-radius:14px}
    .sub{display:block;margin-top:12px;color:#94a3b8;font-size:12px;text-decoration:underline}
  </style>
</head>
<body>
  <div class="card">
    <div class="badge">ENCG Fès · USMBA</div>
    <h1>{$title}</h1>
    <p>{$subtitle}</p>
    <a class="btn" href="{$safeIntent}">Ouvrir l'application ENCG Fès</a>
    <a class="sub" href="{$safeScheme}">Lien direct (encgfes://)</a>
  </div>
  <script>
    (function () {
      var intentUrl = {$jsIntent};
      var schemeUrl = {$jsScheme};
      window.location.replace(intentUrl);
      setTimeout(function () { window.location.href = schemeUrl; }, 600);
    })();
  </script>
</body>
</html>
HTML;

        return response($html, 200)
            ->header('Content-Type', 'text/html; charset=UTF-8')
            ->header('Content-Security-Policy', "default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; frame-ancestors 'none'")
            ->header('Cache-Control', 'no-store, private');
    }

    public function exchange(string $code, Request $request): User
    {
        $data = Cache::get('oauth_exchange_'.$code);
        $isMobile = is_array($data) && ! empty($data['mobile']);
        if (! is_array($data) || (! $isMobile && ! hash_equals((string) $data['browser_state'], (string) $request->cookie('encg_sso_state', '')))) {
            throw new SsoAuthenticationException('sso', 'Code d’échange invalide ou expiré.');
        }

        return Cache::lock('oauth_exchange_lock_'.hash('sha256', $code), 10)->get(function () use ($code, $request) {
            $data = Cache::pull('oauth_exchange_'.$code);
            $user = is_array($data) ? User::find($data['user_id']) : null;
            if (! $user || ! $user->is_active || ! hash_equals($data['stamp'], LoginChallengeService::stamp($user))) {
                throw new SsoAuthenticationException('sso', 'Session SSO invalide.');
            }
            if (! empty($data['remember'])) {
                $request->merge(['remember' => true]);
            }

            return $user;
        }) ?: throw new SsoAuthenticationException('sso', 'Échange déjà en cours.');
    }

    private function resolveUser(OidcIdentity $identity): User
    {
        $domain = Str::after($identity->email, '@');
        $allowed = array_map('strtolower', config('sso.allowed_domains', []));

        if ($identity->email === '' || $domain === '' || ! in_array($domain, $allowed, true)) {
            throw new SsoAuthenticationException('domain', 'Domaine email non autorisé.');
        }

        $user = null;
        if (Schema::hasColumn('users', 'sso_provider') && Schema::hasColumn('users', 'sso_subject')) {
            $user = User::query()
                ->where('sso_provider', $identity->provider)
                ->where('sso_subject', $identity->subject)
                ->first();
        }

        $user ??= User::query()->where('email', $identity->email)->first();

        if (! $user || ! $user->is_active) {
            throw new SsoAuthenticationException('unknown_account', 'Aucun compte ERP pour cette identité.');
        }

        if ($user->sso_provider && ($user->sso_provider !== $identity->provider || $user->sso_subject !== $identity->subject)) {
            throw new SsoAuthenticationException('unknown_account', 'Cette identité ne correspond pas au lien SSO enregistré.');
        }

        return $user;
    }

    private function linkIdentity(User $user, OidcIdentity $identity): void
    {
        if (! Schema::hasColumn('users', 'sso_provider') || ! Schema::hasColumn('users', 'sso_subject')) {
            return;
        }

        $user->forceFill([
            'sso_provider' => $identity->provider,
            'sso_subject' => $identity->subject,
            'sso_linked_at' => now(),
        ])->save();
    }

    private function assertKnownProvider(string $provider): void
    {
        if (! $this->oidcClient->isConfigured($provider)) {
            throw new SsoAuthenticationException('sso', 'Fournisseur SSO indisponible.');
        }
    }

    private function frontendUrl(): string
    {
        return rtrim((string) config('app.frontend_url', config('app.url', 'http://localhost:5173')), '/');
    }
}
