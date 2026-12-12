<?php

namespace Tests\Feature;

use App\Models\Filiere;
use App\Models\Professor;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class SecurityPerformanceHardeningTest extends TestCase
{
    use RefreshDatabase;

    public function test_api_responses_include_hardened_security_headers_and_no_store_when_authenticated(): void
    {
        $user = User::factory()->create(['institution_id' => 1, 'is_active' => true]);
        $user->assignRole(Role::findOrCreate('student', 'sanctum'));
        Sanctum::actingAs($user);

        $response = $this->getJson('/api/server-time');

        $response->assertOk()
            ->assertHeader('X-Content-Type-Options', 'nosniff')
            ->assertHeader('X-Frame-Options', 'DENY')
            ->assertHeader('Cross-Origin-Opener-Policy', 'same-origin')
            ->assertHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");

        $cacheControl = strtolower((string) $response->headers->get('Cache-Control'));
        $this->assertStringContainsString('no-store', $cacheControl);
        $this->assertStringContainsString('private', $cacheControl);
    }

    public function test_public_verification_endpoints_enforce_strict_rate_limit(): void
    {
        $response = $this->getJson('/api/documents/universal-verify?code=UNKNOWN-CODE-123');

        $this->assertContains($response->status(), [200, 404, 422]);
        $this->assertSame('30', (string) $response->headers->get('X-RateLimit-Limit'));
    }

    public function test_students_are_blocked_from_pilotage_and_professor_dashboard_endpoints(): void
    {
        $studentUser = User::factory()->create(['institution_id' => 1, 'is_active' => true]);
        $studentUser->assignRole(Role::findOrCreate('student', 'sanctum'));
        Sanctum::actingAs($studentUser);

        $this->getJson('/api/dashboard/pilotage/metrics')->assertStatus(403);
        $this->getJson('/api/dashboard/professor/stats')->assertStatus(403);
    }

    public function test_admin_dashboard_stats_accepts_filiere_code_and_refresh_flag(): void
    {
        $admin = User::factory()->create(['institution_id' => 1, 'is_active' => true]);
        $admin->assignRole(Role::findOrCreate('admin', 'sanctum'));
        Sanctum::actingAs($admin);

        Filiere::firstOrCreate(
            ['code' => 'TC'],
            [
                'institution_id' => 1,
                'name' => 'Tronc Commun',
                'type' => 'grande_ecole',
                'duration_years' => 5,
                'is_active' => true,
            ]
        );

        $response = $this->getJson('/api/dashboard/stats?filiere=TC&semester=all&refresh=1');

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonStructure([
                'success',
                'data' => [
                    'studentsCount',
                    'professorsCount',
                    'attendanceRate',
                    'filiereDistribution',
                ],
            ]);
    }

    public function test_professor_stats_recognizes_vacataire_and_never_leaks_debug_errors(): void
    {
        $vacUser = User::factory()->create(['institution_id' => 1, 'is_active' => true]);
        $vacUser->assignRole(Role::findOrCreate('vacataire', 'sanctum'));

        Professor::create([
            'institution_id' => 1,
            'user_id' => $vacUser->id,
            'contract_type' => 'vacataire',
            'is_active' => true,
        ]);

        Sanctum::actingAs($vacUser);

        $response = $this->getJson('/api/dashboard/professor/stats?refresh=1');

        $response->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('data.is_vacataire', true)
            ->assertJsonPath('data.has_contract', true)
            ->assertJsonMissingPath('error_debug');
    }

    public function test_sanctum_tokens_have_finite_expiration_window(): void
    {
        $expiration = config('sanctum.expiration');

        $this->assertIsInt($expiration);
        $this->assertGreaterThan(0, $expiration);
        $this->assertLessThanOrEqual(1440, $expiration);
    }
}
