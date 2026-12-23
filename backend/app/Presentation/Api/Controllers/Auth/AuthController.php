<?php

declare(strict_types=1);

namespace App\Presentation\Api\Controllers\Auth;

use App\Domain\Auth\Services\RegisterUserService;
use App\Http\Controllers\Api\Auth\SessionController;
use App\Http\Controllers\Controller;
use App\Http\Resources\UserResource;
use App\Mail\PasswordlessOtpMail;
use App\Models\Application;
use App\Models\FailedLoginAttempt;
use App\Models\Student;
use App\Models\User;
use App\Services\LoginChallengeService;
use App\Services\Security\GeoIpResolver;
use App\Services\TwoFactorAuthService;
use App\Support\AuthCookie;
use Illuminate\Auth\Events\Login;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Illuminate\Validation\Rules\Password;
use Illuminate\Validation\ValidationException;
use Laravel\Sanctum\PersonalAccessToken;

class AuthController extends Controller
{
    public function __construct(
        private TwoFactorAuthService $twoFactorService,
        private RegisterUserService $registerUserService
    ) {}

    /**
     * Connexion (Email institutionnel, CNE, Code Apogée ou CIN + Option Se souvenir de moi 30 jours).
     */
    public function login(Request $request): JsonResponse
    {
        $request->validate([
            'email' => 'required|string|max:255',
            'password' => 'required|string|max:4096',
            'remember' => 'sometimes|boolean',
        ]);

        $rawIdentifier = trim((string) $request->email);
        $normalizedEmail = strtolower($rawIdentifier);
        $request->merge(['email' => $normalizedEmail]);

        $lockoutKey = 'auth:lockout:'.hash('sha256', $normalizedEmail);
        if (RateLimiter::tooManyAttempts($lockoutKey, 5)) {
            $seconds = RateLimiter::availableIn($lockoutKey);
            $minutes = max(1, (int) ceil($seconds / 60));

            Log::warning('security.login_blocked_locked_account', [
                'identifier_hash' => hash('sha256', $normalizedEmail),
                'ip' => (string) ($request->ip() ?? '127.0.0.1'),
                'retry_after_seconds' => $seconds,
            ]);

            return response()->json([
                'success' => false,
                'locked' => true,
                'retry_after' => $seconds,
                'message' => "Compte temporairement verrouillé après 5 tentatives échouées. Réessayez dans {$minutes} minute(s).",
            ], 429)->header('Retry-After', (string) $seconds);
        }

        $user = $this->resolveUserByIdentifier($rawIdentifier);

        if (! $user || ! Hash::check($request->password, $user->password)) {
            $attempts = RateLimiter::hit($lockoutKey, 900); // 15-minute lockout window

            try {
                FailedLoginAttempt::query()->create([
                    'identifier' => Str::limit($rawIdentifier, 250, ''),
                    'ip_address' => (string) ($request->ip() ?? '127.0.0.1'),
                    'country_city' => GeoIpResolver::resolve($request->ip()),
                    'user_agent' => Str::limit((string) ($request->userAgent() ?? ''), 500, ''),
                    'created_at' => now(),
                ]);
            } catch (\Throwable) {
                // Never break login response if logging fails
            }

            if ($attempts >= 5) {
                Log::warning('security.account_lockout', [
                    'identifier_hash' => hash('sha256', $normalizedEmail),
                    'ip' => (string) ($request->ip() ?? '127.0.0.1'),
                    'attempts' => $attempts,
                ]);
            }

            throw ValidationException::withMessages([
                'email' => ['Ces identifiants ne correspondent à aucun compte.'],
            ]);
        }

        RateLimiter::clear($lockoutKey);

        if (! $user->is_active) {
            $reason = trim((string) ($user->suspension_reason ?? ''));
            $msg = $reason !== ''
                ? "{$reason} Veuillez contacter l’administration de l’ENCG Fès."
                : 'Votre compte a été désactivé ou suspendu. Veuillez contacter l’administration de l’ENCG Fès.';

            return response()->json(['message' => $msg, 'suspended' => true], 403);
        }

        $remember = $request->boolean('remember');

        if ($user->two_factor_enabled) {
            return response()->json(['data' => app(LoginChallengeService::class)->create($user, $remember)])->withCookie(AuthCookie::forget());
        }

        $expiresAt = $remember ? now()->addDays(AuthCookie::REMEMBER_DAYS) : now()->addHours(8);
        $token = $user->createToken($remember ? 'auth-token-remember' : 'auth-token', ['*'], $expiresAt)->plainTextToken;

        SessionController::recordLoginEvent($user, $request, 'password', $remember);
        event(new Login('sanctum', $user, $remember));

        return $this->authenticatedResponse($request, $user, $token);
    }

    /**
     * Demander un code OTP par e-mail (Connexion sans mot de passe — 6 chiffres).
     */
    public function requestEmailOtp(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => 'required|string|max:255',
        ]);

        $user = $this->resolveUserByIdentifier((string) $validated['email']);

        if ($user && $user->is_active && filter_var($user->email, FILTER_VALIDATE_EMAIL)) {
            $otpCode = str_pad((string) random_int(0, 999999), 6, '0', STR_PAD_LEFT);
            Cache::put("auth_email_otp:{$user->id}", [
                'hash' => Hash::make($otpCode),
                'attempts' => 0,
            ], now()->addMinutes(10));

            try {
                Mail::to($user->email)->send(new PasswordlessOtpMail($user, $otpCode, 10, $request->ip()));
            } catch (\Throwable) {
                // Ne pas bloquer la réponse en cas d'erreur SMTP/Resend transitoire en local
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'Si ce compte existe et est actif, un code de connexion à 6 chiffres a été envoyé à votre adresse e-mail.',
        ]);
    }

    /**
     * Vérifier le code OTP reçu par e-mail et ouvrir la session.
     */
    public function verifyEmailOtp(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => 'required|string|max:255',
            'code' => 'required|string|size:6',
            'remember' => 'sometimes|boolean',
        ]);

        $user = $this->resolveUserByIdentifier((string) $validated['email']);
        if (! $user || ! $user->is_active) {
            return response()->json(['message' => 'Code OTP invalide ou expiré.'], 422);
        }

        $cacheKey = "auth_email_otp:{$user->id}";
        $record = Cache::get($cacheKey);

        if (! is_array($record) || empty($record['hash'])) {
            return response()->json(['message' => 'Code OTP invalide ou expiré.'], 422);
        }

        $attempts = (int) ($record['attempts'] ?? 0) + 1;
        if ($attempts > 5) {
            Cache::forget($cacheKey);

            return response()->json(['message' => 'Trop de tentatives. Veuillez demander un nouveau code OTP.'], 422);
        }

        if (! Hash::check((string) $validated['code'], (string) $record['hash'])) {
            $record['attempts'] = $attempts;
            Cache::put($cacheKey, $record, now()->addMinutes(10));

            return response()->json(['message' => 'Code OTP invalide ou expiré.'], 422);
        }

        Cache::forget($cacheKey);

        $remember = $request->boolean('remember');
        if ($user->two_factor_enabled) {
            return response()->json(['data' => app(LoginChallengeService::class)->create($user, $remember)])->withCookie(AuthCookie::forget());
        }

        $expiresAt = $remember ? now()->addDays(AuthCookie::REMEMBER_DAYS) : now()->addHours(8);
        $token = $user->createToken($remember ? 'auth-token-remember' : 'auth-token', ['*'], $expiresAt)->plainTextToken;

        SessionController::recordLoginEvent($user, $request, 'email_otp', $remember);
        event(new Login('sanctum', $user, $remember));

        return $this->authenticatedResponse($request, $user, $token, 'Connexion par code OTP réussie.');
    }

    /**
     * Vérification 2FA.
     */
    public function verifyTwoFactor(Request $request): JsonResponse
    {
        $request->validate([
            'challenge_token' => 'required|string|max:128',
            'code' => 'required|string|max:32',
        ]);

        $result = app(LoginChallengeService::class)->verify($request->challenge_token, $request->code);
        if (! $result) {
            return response()->json(['message' => 'Code 2FA invalide ou expiré.'], 422);
        }
        $user = $result['user'];
        $remember = (bool) ($result['remember'] ?? false);
        $request->merge(['remember' => $remember]);

        $expiresAt = $remember ? now()->addDays(AuthCookie::REMEMBER_DAYS) : now()->addHours(8);
        $token = $user->createToken($remember ? 'auth-token-remember' : 'auth-token', ['*'], $expiresAt)->plainTextToken;
        SessionController::recordLoginEvent($user, $request, 'two_factor', $remember);
        event(new Login('sanctum', $user, $remember));

        return $this->authenticatedResponse($request, $user, $token);
    }

    /**
     * Profil connecté.
     */
    public function me(Request $request): JsonResponse
    {
        return response()->json(['data' => $this->buildUserData($request->user())]);
    }

    /**
     * Déconnexion.
     */
    public function logout(Request $request): JsonResponse
    {
        $current = $request->user()?->currentAccessToken();
        if ($current instanceof PersonalAccessToken) {
            $current->delete();
        }

        return response()->json(['message' => 'Déconnexion réussie.'])
            ->withCookie(AuthCookie::forget());
    }

    /**
     * Inscription.
     */
    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'first_name' => 'required|string|max:255',
            'last_name' => 'required|string|max:255',
            'email' => 'required|email|max:255',
            'password' => ['required', 'confirmed', Password::defaults()],
            'cne' => 'required|string|max:255',
            'cin' => 'nullable|string|max:255',
            'campaign_id' => 'nullable|integer',
        ]);

        try {
            $user = $this->registerUserService->registerUser($validated, $request->ip());
            $token = $user->createToken('auth-token', ['*'], now()->addHours(8))->plainTextToken;

            return $this->authenticatedResponse($request, $user, $token, 'Inscription réussie.');
        } catch (ValidationException $e) {
            throw $e;
        } catch (\Exception $e) {
            return response()->json(['message' => 'Erreur lors de l\'inscription.'], 500);
        }
    }

    /**
     * Configurer 2FA.
     */
    public function setup2FA(Request $request): JsonResponse
    {
        $user = $request->user();
        $request->validate(['password' => 'required|string']);
        abort_unless(Hash::check($request->password, $user->password), 422, 'Mot de passe incorrect.');
        abort_if($user->two_factor_enabled, 409, 'Désactivez la 2FA existante avant de la reconfigurer.');

        $setupData = $this->twoFactorService->generateSetupData($user);

        return response()->json([
            'qr_code_url' => $setupData['qr_code_url'],
            'secret' => $setupData['secret'],
            'recovery_codes' => $setupData['recovery_codes'],
            'message' => 'Scannez le QR code avec Google Authenticator ou Authy.',
        ]);
    }

    /**
     * Confirmer 2FA.
     */
    public function confirm2FA(Request $request): JsonResponse
    {
        $request->validate(['code' => 'required|string|size:6']);

        $confirmed = $this->twoFactorService->confirmAndEnable($request->user(), $request->code);

        if (! $confirmed) {
            return response()->json(['message' => 'Code incorrect.'], 422);
        }

        $this->revokeOtherTokens($request);

        return response()->json([
            'success' => true,
            'message' => '2FA activée avec succès.',
        ]);
    }

    /**
     * Step-up 2FA for sensitive authenticated actions.
     */
    public function stepUpTwoFactor(Request $request): JsonResponse
    {
        $request->validate(['code' => 'required|string|size:6']);

        $user = $request->user();
        if (! $user?->two_factor_enabled) {
            return response()->json([
                'message' => 'Activez la 2FA dans votre profil avant cette opération.',
                'requires_2fa_setup' => true,
            ], 403);
        }

        if (! $this->twoFactorService->verify($user, $request->code)) {
            return response()->json(['message' => 'Code 2FA invalide.'], 422);
        }

        return response()->json([
            'success' => true,
            'message' => 'Autorisation 2FA confirmée.',
        ]);
    }

    /**
     * Désactiver 2FA.
     */
    public function disable2FA(Request $request): JsonResponse
    {
        abort_if($request->user()->two_factor_required, 403, 'La 2FA est obligatoire pour ce compte. Contactez l’administration en cas de perte du téléphone.');
        $request->validate(['password' => 'required|string']);

        if (! Hash::check($request->password, $request->user()->password)) {
            return response()->json(['message' => 'Mot de passe incorrect.'], 422);
        }

        $request->validate(['code' => 'required|string|max:32']);
        abort_unless($this->twoFactorService->verify($request->user(), $request->code), 422, 'Code 2FA invalide.');
        $this->twoFactorService->disable($request->user());
        $this->revokeOtherTokens($request);

        return response()->json([
            'success' => true,
            'message' => '2FA désactivée.',
        ]);
    }

    /**
     * Changement de mot de passe obligatoire ou volontaire.
     */
    public function changePassword(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'current_password' => 'required|string',
            'password' => ['required', 'confirmed', Password::defaults()],
        ]);

        $user = $request->user();
        if (! Hash::check($validated['current_password'], $user->password)) {
            return response()->json(['message' => 'Mot de passe actuel incorrect.'], 422);
        }

        $newPassword = (string) $validated['password'];
        $lowerNew = strtolower($newPassword);
        $emailLocal = strtolower((string) strtok((string) $user->email, '@'));
        $personalTokens = array_filter([
            strlen($emailLocal) >= 4 ? $emailLocal : null,
            ! empty($user->cin) ? strtolower((string) $user->cin) : null,
            ! empty($user->student?->cne) ? strtolower((string) $user->student->cne) : null,
            ! empty($user->student?->student_number) ? strtolower((string) $user->student->student_number) : null,
            'azerty123',
            'encg1234',
            'password123',
        ]);

        foreach ($personalTokens as $forbiddenToken) {
            if ($forbiddenToken && str_contains($lowerNew, $forbiddenToken)) {
                return response()->json([
                    'code' => 'PASSWORD_CONTAINS_PERSONAL_IDENTIFIER',
                    'message' => 'Par mesure de sécurité (DGSSI), le mot de passe ne doit pas contenir votre CNE, CIN, Code Apogée, identifiant e-mail ou un motif compromis.',
                ], 422);
            }
        }

        $historyKey = "password_history:user_{$user->id}";
        $previousHashes = Cache::get($historyKey, []);
        if (! is_array($previousHashes)) {
            $previousHashes = [];
        }
        $allRecentHashes = array_slice(array_merge([$user->password], $previousHashes), 0, 5);

        foreach ($allRecentHashes as $oldHash) {
            if (is_string($oldHash) && $oldHash !== '' && Hash::check($newPassword, $oldHash)) {
                return response()->json([
                    'code' => 'PASSWORD_REUSE_FORBIDDEN',
                    'message' => 'Par mesure de sécurité (DGSSI), vous ne pouvez pas réutiliser l\'un de vos 5 derniers mots de passe.',
                ], 422);
            }
        }

        $oldPasswordHash = $user->password;

        $user->forceFill([
            'password' => $newPassword,
            'must_change_password' => false,
        ])->save();

        array_unshift($previousHashes, $oldPasswordHash);
        Cache::put($historyKey, array_slice(array_values(array_unique($previousHashes)), 0, 5), now()->addYears(2));

        $user->tokens()->delete();
        $token = $user->createToken('auth-token', ['*'], now()->addHours(8))->plainTextToken;

        return $this->authenticatedResponse($request, $user, $token, 'Mot de passe mis à jour. Les anciennes sessions ont été fermées.');
    }

    /**
     * Vérifier disponibilité CNE/CIN.
     */
    public function checkCneAvailability(Request $request): JsonResponse
    {
        $cne = strtoupper(trim((string) $request->query('cne', '')));
        $cin = strtoupper(trim((string) $request->query('cin', '')));

        $application = Application::where(function ($q) use ($cne, $cin) {
            if ($cne) {
                $q->where('cne', $cne);
            }
            if ($cin) {
                $q->orWhere('cin', $cin);
            }
        })->first();

        $cneExists = $cinExists = $isPreAdmitted = false;

        if ($application) {
            $cneExists = $cinExists = true;
            $isPreAdmitted = in_array(strtolower($application->status ?? ''), ['accepted', 'admis', 'valide', 'admis_tafem', 'liste_principale', 'submitted']);
        } else {
            if ($cne) {
                $cneExists = Student::where('cne', $cne)->exists();
            }
            if ($cin) {
                $cinExists = User::where('cin', $cin)->exists()
                    || Student::query()->whereCin($cin)->exists();
            }
        }

        return response()->json([
            'cne_available' => ! $cneExists,
            'cin_available' => ! $cinExists,
            'is_pre_admitted' => $isPreAdmitted || $cneExists || $cinExists,
            'message' => $isPreAdmitted ? 'Candidat pré-admis TAFEM identifié.' : 'CNE et CNIE valides.',
        ]);
    }

    private function resolveUserByIdentifier(string $identifier): ?User
    {
        $normalized = strtolower(trim($identifier));
        if (str_contains($normalized, '@')) {
            return User::with('roles', 'permissions')->where('email', $normalized)->first();
        }

        $upper = strtoupper(trim($identifier));
        $user = User::with('roles', 'permissions')
            ->where('email', $normalized)
            ->orWhere('cin', $upper)
            ->first();

        if ($user) {
            return $user;
        }

        $student = Student::where('cne', $upper)
            ->orWhere('student_number', $upper)
            ->first();

        return $student ? User::with('roles', 'permissions')->find($student->user_id) : null;
    }

    private function revokeOtherTokens(Request $request): void
    {
        $token = $request->user()->currentAccessToken();
        $id = $token instanceof PersonalAccessToken ? $token->id : null;
        $request->user()->tokens()->when($id, fn ($q) => $q->where('id', '!=', $id))->delete();
    }

    private function authenticatedResponse(Request $request, User $user, string $token, ?string $message = null): JsonResponse
    {
        $remember = $request->boolean('remember');
        $data = [
            'requires_two_factor' => false,
            'remember' => $remember,
            'user' => $this->buildUserData($user),
        ];

        if (strtolower((string) $request->header('X-Client')) === 'mobile') {
            $data['token'] = $token;
        }

        $payload = ['data' => $data];
        if ($message !== null) {
            $payload['message'] = $message;
        }

        return AuthCookie::attach(response()->json($payload), $token, $request->boolean('remember'));
    }

    private function buildUserData(User $user): array
    {
        return (new UserResource($user))->resolve();
    }
}
