<?php

namespace Tests\Feature;

use App\Models\Institution;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\Str;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

/**
 * Attacker-perspective pre-launch security verification suite.
 */
class PreLaunchSecurityAttackerTest extends TestCase
{
    use RefreshDatabase;

    private Institution $institution;

    protected function setUp(): void
    {
        parent::setUp();
        $this->institution = Institution::firstOrCreate(
            ['id' => 1],
            ['name' => 'ENCG Fès', 'code' => 'ENCGFES', 'slug' => 'encg-fes-sec-audit']
        );
        $this->ensureAcademicYear(['institution_id' => $this->institution->id]);
    }

    public function test_account_locks_out_for_15_minutes_after_5_failed_login_attempts_across_ips(): void
    {
        $email = 'victim.lockout@encg-fes.ac.ma';
        User::factory()->create([
            'email' => $email,
            'password' => Hash::make('CorrectPass!2026'),
            'institution_id' => $this->institution->id,
            'is_active' => true,
        ]);

        RateLimiter::clear('auth:lockout:'.hash('sha256', $email));

        // Attacker rotates IP on each attempt to bypass IP-only throttle
        for ($i = 1; $i <= 5; $i++) {
            $this->withServerVariables(['REMOTE_ADDR' => "10.0.0.{$i}"])
                ->postJson('/api/v1/auth/login', [
                    'email' => $email,
                    'password' => 'WrongPassword123!',
                ])
                ->assertStatus(422);
        }

        // 6th attempt from a brand new IP — even with the RIGHT password — must be locked out (429)
        $locked = $this->withServerVariables(['REMOTE_ADDR' => '10.0.0.99'])
            ->postJson('/api/v1/auth/login', [
                'email' => $email,
                'password' => 'CorrectPass!2026',
            ]);

        $locked->assertStatus(429)
            ->assertJsonPath('locked', true);
        $this->assertNotNull($locked->headers->get('Retry-After'));
    }

    public function test_password_reset_token_expires_after_15_minutes_and_is_single_use(): void
    {
        $user = User::factory()->create([
            'email' => 'reset.audit@encg-fes.ac.ma',
            'password' => Hash::make('OldSecret!2026'),
            'institution_id' => $this->institution->id,
            'is_active' => true,
        ]);

        // 1. Expired token (16 minutes old) must fail
        $expiredToken = Str::random(60);
        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => $user->email],
            ['token' => Hash::make($expiredToken), 'created_at' => now()->subMinutes(16)]
        );

        $this->postJson('/api/v1/auth/reset-password', [
            'email' => $user->email,
            'token' => $expiredToken,
            'password' => 'NewStrongPass!2026',
            'password_confirmation' => 'NewStrongPass!2026',
        ])->assertStatus(400);

        // 2. Fresh token works once and cannot be replayed
        $freshToken = Str::random(60);
        DB::table('password_reset_tokens')->updateOrInsert(
            ['email' => $user->email],
            ['token' => Hash::make($freshToken), 'created_at' => now()->subMinutes(5)]
        );

        $this->postJson('/api/v1/auth/reset-password', [
            'email' => $user->email,
            'token' => $freshToken,
            'password' => 'NewStrongPass!2026',
            'password_confirmation' => 'NewStrongPass!2026',
        ])->assertOk();

        // Replay must fail (single-use)
        $this->postJson('/api/v1/auth/reset-password', [
            'email' => $user->email,
            'token' => $freshToken,
            'password' => 'AnotherPass!2026',
            'password_confirmation' => 'AnotherPass!2026',
        ])->assertStatus(400);
    }

    public function test_admin_routes_reject_unauthenticated_and_student_callers(): void
    {
        $this->getJson('/api/admin/document-requests')->assertUnauthorized();
        $this->getJson('/api/admin/predictive-analytics')->assertUnauthorized();

        $studentRole = Role::firstOrCreate(['name' => 'student', 'guard_name' => 'sanctum']);
        $student = User::factory()->create(['institution_id' => $this->institution->id]);
        $student->assignRole($studentRole);

        Sanctum::actingAs($student);
        $this->getJson('/api/admin/document-requests')->assertForbidden();
        $this->getJson('/api/admin/predictive-analytics')->assertForbidden();
        $this->postJson('/api/admin/document-requests/bulk-approve', ['student_ids' => [1]])->assertForbidden();
    }

    public function test_evil_origin_csrf_request_is_blocked_and_security_headers_are_set(): void
    {
        $blocked = $this->withHeaders(['Origin' => 'https://evil-attacker.example.com'])
            ->postJson('/api/v1/auth/login', ['email' => 'a@b.com', 'password' => 'x']);
        $blocked->assertForbidden();

        $status = $this->getJson('/api/v1/public/system-status');
        $status->assertOk();
        $this->assertSame('nosniff', $status->headers->get('X-Content-Type-Options'));
        $this->assertSame('DENY', $status->headers->get('X-Frame-Options'));
        $this->assertNotNull($status->headers->get('Referrer-Policy'));
        $this->assertNotNull($status->headers->get('Content-Security-Policy'));
    }

    public function test_controllers_do_not_leak_raw_exception_messages_in_500_responses(): void
    {
        $controllerFiles = new \RecursiveIteratorIterator(
            new \RecursiveDirectoryIterator(app_path('Http/Controllers'))
        );

        $leaks = [];
        foreach ($controllerFiles as $file) {
            if (! $file->isFile() || $file->getExtension() !== 'php') {
                continue;
            }
            $content = file_get_contents($file->getPathname()) ?: '';
            // Match response()->json([ ... $e->getMessage() ... ], 500) without config('app.debug') guard
            if (preg_match_all('/response\(\)->json\s*\(\s*\[(?![^\]]*app\.debug)[^\]]*->getMessage\(\)[^\]]*\]\s*,\s*500\s*\)/s', $content, $matches)) {
                $leaks[] = $file->getFilename().' ('.count($matches[0]).')';
            }
        }

        $this->assertSame([], $leaks, 'Raw exception messages leaked in HTTP 500 responses: '.implode(', ', $leaks));
    }
}
