<?php

declare(strict_types=1);

namespace App\Domain\Auth\Services;

use App\Domain\Auth\Dto\OidcIdentity;
use App\Domain\Auth\Exceptions\SsoAuthenticationException;
use App\Models\User;
use App\Services\LoginChallengeService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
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

    public function callback(string $provider, Request $request): RedirectResponse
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

            $targetBase = $isMobile ? 'encgfes://auth/callback' : $frontend.'/auth/callback';

            return redirect()->away($targetBase.'?code='.$exchange.($remember ? '&remember=1' : ''));
        } catch (SsoAuthenticationException $e) {
            if ($isMobile) {
                return redirect()->away('encgfes://auth/callback?error='.urlencode($e->errorCode));
            }

            return redirect()->to($frontend.'/login?error='.urlencode($e->errorCode));
        } catch (\Throwable) {
            if ($isMobile) {
                return redirect()->away('encgfes://auth/callback?error=sso');
            }

            return redirect()->to($frontend.'/login?error=sso');
        }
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
