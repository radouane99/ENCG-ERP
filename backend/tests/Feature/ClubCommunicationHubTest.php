<?php

namespace Tests\Feature;

use App\Models\Club;
use App\Models\Institution;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Spatie\Permission\Models\Role;
use Tests\TestCase;

class ClubCommunicationHubTest extends TestCase
{
    use RefreshDatabase;

    private Institution $institution;

    private User $agentUser;

    private User $studentUser;

    private Club $club;

    protected function setUp(): void
    {
        parent::setUp();

        $this->institution = Institution::firstOrCreate(
            ['slug' => 'encg-fes'],
            ['name' => 'ENCG Fès', 'code' => 'ENCG-FES', 'settings' => []]
        );
        $this->institution->settings = [];
        $this->institution->save();

        $agentRole = Role::firstOrCreate(['name' => 'communication-clubs', 'guard_name' => 'sanctum']);
        $studentRole = Role::firstOrCreate(['name' => 'student', 'guard_name' => 'sanctum']);

        $this->agentUser = User::factory()->create([
            'institution_id' => $this->institution->id,
            'email' => 'comm.test@encg-fes.ac.ma',
        ]);
        $this->agentUser->syncRoles([$agentRole]);

        $this->studentUser = User::factory()->create([
            'institution_id' => $this->institution->id,
            'email' => 'student.test@encg-fes.ac.ma',
        ]);
        $this->studentUser->syncRoles([$studentRole]);

        $this->club = Club::create([
            'institution_id' => $this->institution->id,
            'name' => 'Club Finance ENCG Fès',
            'category' => 'finance',
            'description' => 'Club test intégration',
        ]);
    }

    public function test_role_isolation_blocks_student_and_allows_communication_agent(): void
    {
        $this->actingAs($this->studentUser, 'sanctum')
            ->getJson('/api/clubs/communication/overview')
            ->assertStatus(403);

        $this->actingAs($this->agentUser, 'sanctum')
            ->getJson('/api/clubs/communication/overview')
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonStructure([
                'data' => ['kpis', 'clubs', 'activities', 'conflicts', 'applications', 'sponsors', 'threads', 'equipment'],
            ]);
    }

    public function test_full_event_lifecycle_conflicts_expenses_qr_checkin_and_feedback(): void
    {
        // Create 2 activities on the same date & room to verify conflict detection
        $res1 = $this->actingAs($this->agentUser, 'sanctum')
            ->postJson('/api/clubs/communication/activities', [
                'club_id' => $this->club->id,
                'title' => 'Forum Entreprises Test',
                'type' => 'Conférence',
                'event_date' => '2026-08-20',
                'location' => 'Amphithéâtre A',
                'expected_participants' => 120,
                'estimated_budget_dh' => 5000,
                'logistics' => ['sono' => true, 'micros_count' => 3, 'projector' => true],
                'external_guests' => [['full_name' => 'M. Karim Tazi', 'cin' => 'CD112233', 'vehicle_plate' => '12345-A-15']],
            ])
            ->assertStatus(201);

        $actId = $res1->json('data.id');
        $token = $res1->json('data.checkin_token');

        $this->actingAs($this->agentUser, 'sanctum')
            ->postJson('/api/clubs/communication/activities', [
                'club_id' => $this->club->id,
                'title' => 'Atelier Conflit Test',
                'type' => 'Atelier',
                'event_date' => '2026-08-20',
                'location' => 'Amphithéâtre A',
            ])
            ->assertStatus(201);

        // Add expense
        $this->actingAs($this->agentUser, 'sanctum')
            ->postJson("/api/clubs/communication/activities/{$actId}/expenses", [
                'category' => 'Logistique',
                'label' => 'Pause Café',
                'amount_dh' => 1500,
                'receipt_ref' => 'FAC-001',
            ])
            ->assertStatus(201);

        // Public QR check-in (first succeeds, duplicate returns already_checked_in)
        $chk1 = $this->postJson("/api/public/club-events/{$token}/checkin", [
            'full_name' => 'Youssef Alami',
            'cne_or_cin' => 'N134567890',
            'filiere_or_org' => 'S6 GFC',
            'attendee_type' => 'student',
        ])->assertStatus(201);
        $this->assertFalse($chk1->json('already_checked_in'));

        $chk2 = $this->postJson("/api/public/club-events/{$token}/checkin", [
            'full_name' => 'Youssef Alami',
            'cne_or_cin' => 'N134567890',
            'attendee_type' => 'student',
        ])->assertOk();
        $this->assertTrue($chk2->json('already_checked_in'));

        // Post-event 5-star feedback
        $this->postJson("/api/public/club-events/{$token}/feedback", [
            'rating' => 5,
            'comment' => 'Top organisation',
        ])->assertStatus(201);

        // Verify overview reflects conflicts, expenses, participants & 5★ rating
        $overview = $this->actingAs($this->agentUser, 'sanctum')
            ->getJson('/api/clubs/communication/overview')
            ->assertOk()
            ->json('data');

        $this->assertGreaterThanOrEqual(1, count($overview['conflicts']));
        $this->assertEquals(1500, $overview['kpis']['total_spent_dh']);
        $this->assertEquals(5.0, $overview['clubs'][0]['avg_rating']);
    }

    public function test_recruitment_awards_voting_messaging_equipment_and_exports(): void
    {
        // Public recruitment + duplicate CNE guard
        $app = $this->postJson("/api/public/clubs/{$this->club->id}/apply", [
            'full_name' => 'Salma El Fassi',
            'cne' => 'N140001111',
            'email' => 'salma@usmba.ac.ma',
            'phone' => '0611223344',
            'filiere' => 'S4 TC',
            'pole' => 'Sponsoring',
        ])->assertStatus(201);

        $this->postJson("/api/public/clubs/{$this->club->id}/apply", [
            'full_name' => 'Salma El Fassi',
            'cne' => 'N140001111',
            'email' => 'salma@usmba.ac.ma',
            'phone' => '0611223344',
            'filiere' => 'S4 TC',
            'pole' => 'Sponsoring',
        ])->assertStatus(422);

        $this->actingAs($this->agentUser, 'sanctum')
            ->patchJson('/api/clubs/communication/applications/'.$app->json('data.id'), ['status' => 'accepted'])
            ->assertOk();

        // Awards vote (1 vote per CNE)
        $this->postJson('/api/public/clubs/awards/vote', [
            'club_id' => $this->club->id,
            'voter_cne' => 'N150002222',
        ])->assertStatus(201);

        $this->postJson('/api/public/clubs/awards/vote', [
            'club_id' => $this->club->id,
            'voter_cne' => 'N150002222',
        ])->assertStatus(422);

        // Messaging + Custom Form + Club Public Reply
        $thr = $this->actingAs($this->agentUser, 'sanctum')
            ->postJson('/api/clubs/communication/messages', [
                'target_club_id' => $this->club->id,
                'subject' => 'Formulaire Stands',
                'body' => 'Remplissez vos besoins.',
                'kind' => 'form',
                'priority' => 'urgent',
                'form_fields' => ['Nombre de tables'],
            ])->assertStatus(201);

        $this->postJson('/api/public/club-messages/'.$thr->json('data.reply_token').'/reply', [
            'sender_name' => 'Président Club',
            'body' => 'Voici notre réponse.',
            'form_answers' => json_encode(['Nombre de tables' => '4']),
        ])->assertStatus(201);

        // Equipment Stock + Loan + Discharge PDF + Return
        $eq = $this->actingAs($this->agentUser, 'sanctum')
            ->postJson('/api/clubs/communication/equipment', [
                'name' => 'Micro HF #1',
                'category' => 'Sonorisation',
                'quantity' => 2,
            ])->assertStatus(201);
        $eqId = $eq->json('data.id');

        $this->actingAs($this->agentUser, 'sanctum')
            ->postJson("/api/clubs/communication/equipment/{$eqId}/loan", [
                'club_id' => $this->club->id,
                'borrower_name' => 'Omar Tazi',
                'due_date' => '2026-09-01',
            ])->assertOk();

        $dischargePdf = $this->actingAs($this->agentUser, 'sanctum')
            ->get("/api/clubs/communication/equipment/{$eqId}/discharge-pdf")
            ->assertOk();
        $this->assertStringStartsWith('%PDF-', $dischargePdf->getContent());

        // Budgets Excel .xlsx export
        $xlsx = $this->actingAs($this->agentUser, 'sanctum')
            ->get('/api/clubs/communication/budgets-excel')
            ->assertOk();
        $this->assertStringStartsWith('PK', $xlsx->getContent());

        // Campus TV Kiosk public API
        $this->getJson('/api/public/campus-tv')
            ->assertOk()
            ->assertJsonPath('success', true);
    }

    public function test_club_creation_governance_president_nomination_and_vp_fallback(): void
    {
        $vpRole = Role::firstOrCreate(['name' => 'student', 'guard_name' => 'sanctum']);
        $vpUser = User::factory()->create([
            'institution_id' => $this->institution->id,
            'email' => 'vp.club@encg-fes.ac.ma',
            'name' => 'Kenza Vice-Présidente',
        ]);
        $vpUser->syncRoles([$vpRole]);

        // 1. Student proposes creating a new club
        $req = $this->actingAs($this->studentUser, 'sanctum')
            ->postJson('/api/student/clubs/creation-requests', [
                'name' => 'Club IA & Data ENCG Fès',
                'genre' => 'Tech, Data & Innovation',
                'slogan' => 'Data pour Décider',
                'description' => 'Club dédié à la Data Science et IA.',
            ])
            ->assertStatus(201);

        // 2. Agent Communication approves and appoints the President
        $this->actingAs($this->agentUser, 'sanctum')
            ->postJson('/api/clubs/communication/creation-requests/'.$req->json('data.id').'/review', [
                'decision' => 'approved',
                'president_email' => $this->studentUser->email,
                'president_name' => $this->studentUser->name,
                'allocated_budget_dh' => 12000,
            ])
            ->assertOk();

        // 3. Appointed President nominates Vice-President & Community Manager
        $this->actingAs($this->studentUser, 'sanctum')
            ->putJson('/api/student/clubs/my-club/bureau', [
                'bureau' => [
                    ['role_key' => 'vice_president', 'role_label' => 'Vice-Président(e)', 'name' => 'Kenza VP', 'email' => $vpUser->email],
                    ['role_key' => 'community_manager', 'role_label' => 'Community Manager', 'name' => 'Mehdi CM', 'email' => 'cm@encg-fes.ac.ma'],
                ],
            ])
            ->assertOk();

        // 4. Verify VP has fallback access to /api/student/clubs/my-club
        $myClubVp = $this->actingAs($vpUser, 'sanctum')
            ->getJson('/api/student/clubs/my-club')
            ->assertOk()
            ->json('data');
        $this->assertTrue($myClubVp['is_vice_president']);
        $newClubId = $myClubVp['club']['id'];

        // 5. Agent sends a message -> both President & VP get notified, and VP replies as fallback!
        $thr = $this->actingAs($this->agentUser, 'sanctum')
            ->postJson('/api/clubs/communication/messages', [
                'target_club_id' => $newClubId,
                'subject' => 'Confirmation Stand',
                'body' => 'Confirmez votre stand svp.',
                'kind' => 'info_request',
                'priority' => 'normal',
            ])
            ->assertStatus(201);

        $this->assertGreaterThan(0, $vpUser->fresh()->notifications()->count());

        $this->actingAs($vpUser, 'sanctum')
            ->postJson('/api/student/clubs/my-club/messages/'.$thr->json('data.id').'/reply', [
                'body' => 'Confirmé par le Vice-Président (suppléant) !',
            ])
            ->assertStatus(201);

        // Verify Agent Communication received in-app notifications (club creation, bureau update, VP reply)
        $this->assertGreaterThanOrEqual(3, $this->agentUser->fresh()->notifications()->count());
    }
}
