<?php

use App\Http\Middleware\AuditTrailMiddleware;
use App\Http\Middleware\CheckBrowserOrigin;
use App\Http\Middleware\EnforceAccessControl;
use App\Http\Middleware\EnsureInstitutionContext;
use App\Http\Middleware\EnsurePasswordChanged;
use App\Http\Middleware\QueryTokenAuth;
use App\Http\Middleware\RecordHttpMetrics;
use App\Http\Middleware\RequireAdmin2FA;
use App\Http\Middleware\RequireStepUpAuth;
use App\Http\Middleware\RoleMiddleware;
use App\Http\Middleware\SecurityHeadersMiddleware;
use App\Http\Middleware\SetLocale;
use App\Http\Middleware\XssSanitizer;
use App\Support\AuthCookie;
use App\Support\SentryReporter;
use Illuminate\Auth\Access\AuthorizationException;
use Illuminate\Auth\AuthenticationException;
use Illuminate\Database\Eloquent\ModelNotFoundException;
use Illuminate\Database\QueryException;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Exceptions\PostTooLargeException;
use Illuminate\Http\Exceptions\ThrottleRequestsException;
use Illuminate\Http\Request;
use Illuminate\Session\TokenMismatchException;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        commands: __DIR__.'/../routes/console.php',
        channels: __DIR__.'/../routes/channels.php',
        health: '/up',
        then: function () {
            // Modularized API Routes — [AUDIT PERF-04] throttle:api applied globally
            Route::middleware(['api', 'throttle:api'])
                ->prefix('api')
                ->group(function () {
                    require base_path('routes/api/auth.php');
                    require base_path('routes/api/student.php');
                    require base_path('routes/api/professor.php');
                    require base_path('routes/api/shared.php');
                    require base_path('routes/api/admin.php');
                    // Load testing-only routes only in the testing environment
                    if (app()->environment('testing')) {
                        require base_path('routes/testing.php');
                    }
                });
        }
    )
    ->withMiddleware(function (Middleware $middleware): void {
        $middleware->append(RecordHttpMetrics::class);
        $middleware->append(SecurityHeadersMiddleware::class);
        $trustedProxies = array_filter(array_map('trim', explode(',', (string) env('TRUSTED_PROXIES', '*'))));
        $middleware->trustProxies(at: $trustedProxies ?: '*');
        $middleware->alias([
            'role' => RoleMiddleware::class,
            'require-admin-2fa' => RequireAdmin2FA::class,
            'sudo.confirm' => RequireStepUpAuth::class,
            'password.changed' => EnsurePasswordChanged::class,
            'institution.context' => EnsureInstitutionContext::class,
        ]);

        $middleware->encryptCookies(except: [
            AuthCookie::name(),
        ]);

        $middleware->api(prepend: [
            CheckBrowserOrigin::class,
            QueryTokenAuth::class,
            EnforceAccessControl::class,
            SetLocale::class,
        ]);

        $middleware->api(append: [
            XssSanitizer::class,
            AuditTrailMiddleware::class,
            EnsurePasswordChanged::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            fn (Request $request) => $request->is('api/*'),
        );

        $exceptions->reportable(function (Throwable $e) {
            app(SentryReporter::class)->capture($e);
        });

        $exceptions->render(function (Throwable $e, Request $request) {
            if (! $request->is('api/*')) {
                return null;
            }

            if ($e instanceof ValidationException) {
                $firstError = collect($e->errors())->flatten()->first();

                return response()->json([
                    'success' => false,
                    'message' => is_string($firstError) && $firstError !== '' ? $firstError : 'Certains champs du formulaire sont invalides.',
                    'errors' => $e->errors(),
                ], 422);
            }

            if ($e instanceof AuthenticationException) {
                return response()->json([
                    'success' => false,
                    'message' => 'Votre session a expiré. Veuillez vous reconnecter.',
                ], 401);
            }

            if ($e instanceof AuthorizationException) {
                return response()->json([
                    'success' => false,
                    'message' => $e->getMessage() ?: 'Accès refusé : vous ne disposez pas des droits nécessaires pour cette action.',
                ], 403);
            }

            if ($e instanceof ModelNotFoundException) {
                return response()->json([
                    'success' => false,
                    'message' => 'L’élément demandé est introuvable ou a été supprimé.',
                ], 404);
            }

            if ($e instanceof ThrottleRequestsException) {
                return response()->json([
                    'success' => false,
                    'message' => 'Trop de requêtes effectuées. Veuillez patienter quelques secondes avant de réessayer.',
                ], 429);
            }

            if ($e instanceof DomainException || $e instanceof InvalidArgumentException) {
                return response()->json([
                    'success' => false,
                    'message' => $e->getMessage() ?: 'Opération non autorisée par les règles métier.',
                ], 422);
            }

            if ($e instanceof QueryException) {
                $sqlState = (string) ($e->errorInfo[0] ?? $e->getCode());
                if ($sqlState === '23505' || $sqlState === '23000') {
                    return response()->json([
                        'success' => false,
                        'message' => 'Doublon détecté : cet enregistrement existe déjà.',
                    ], 409);
                }
                if ($sqlState === '23503') {
                    return response()->json([
                        'success' => false,
                        'message' => 'Opération impossible : cet élément est encore lié à d’autres données.',
                    ], 409);
                }
            }

            if ($e instanceof PostTooLargeException) {
                return response()->json([
                    'success' => false,
                    'message' => 'Le fichier envoyé est trop volumineux. Veuillez réduire sa taille avant de réessayer.',
                ], 413);
            }

            if ($e instanceof TokenMismatchException) {
                return response()->json([
                    'success' => false,
                    'message' => 'Votre session de sécurité a expiré. Veuillez actualiser la page et réessayer.',
                ], 419);
            }

            if ($e instanceof HttpExceptionInterface) {
                $status = $e->getStatusCode();
                $defaultMsg = match ($status) {
                    403 => 'Accès refusé : vous n’avez pas l’autorisation requise.',
                    404 => 'Ressource ou page introuvable.',
                    405 => 'Méthode HTTP non autorisée sur cette ressource.',
                    409 => 'Conflit détecté lors de la mise à jour.',
                    413 => 'Le fichier envoyé est trop volumineux.',
                    419 => 'Votre session de sécurité a expiré. Veuillez actualiser la page.',
                    429 => 'Trop de requêtes. Veuillez réessayer dans quelques instants.',
                    default => 'Impossible de traiter votre demande.',
                };

                return response()->json([
                    'success' => false,
                    'message' => $e->getMessage() ?: $defaultMsg,
                ], $status);
            }

            $errorId = 'ERR-'.strtoupper(Str::random(8));
            Log::error("Unhandled API exception [{$errorId}]", [
                'error_id' => $errorId,
                'path' => $request->path(),
                'method' => $request->method(),
                'user_id' => $request->user()?->id,
                'exception' => $e::class,
                'message' => $e->getMessage(),
            ]);

            $payload = [
                'success' => false,
                'error_id' => $errorId,
                'message' => "Une erreur technique inattendue est survenue (Réf. {$errorId}). Veuillez réessayer ou contacter le support.",
            ];

            if (config('app.debug')) {
                $payload['debug_exception'] = $e::class.': '.$e->getMessage();
            }

            return response()->json($payload, 500);
        });
    })->create();
