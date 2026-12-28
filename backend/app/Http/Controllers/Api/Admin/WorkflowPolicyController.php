<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Services\Core\WorkflowPolicyService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WorkflowPolicyController extends Controller
{
    private const ADMIN_ROLES = [
        'admin',
        'super-admin',
        'super_admin',
        'institution-admin',
        'institution_admin',
        'director',
    ];

    public function __construct(
        private WorkflowPolicyService $policyService
    ) {}

    public function index(Request $request): JsonResponse
    {
        $this->assertAdmin($request);
        $institutionId = (int) $request->user()->institution_id;

        return response()->json([
            'success' => true,
            'data' => $this->policyService->getAll($institutionId),
            'defaults' => WorkflowPolicyService::defaults(),
            'meta' => [
                'cgi_igr_rate_locked' => WorkflowPolicyService::CGI_IGR_RATE_LOCKED,
                'cgi_reference' => 'Article 73-II-F du CGI marocain',
            ],
        ]);
    }

    public function updateSection(Request $request, string $section): JsonResponse
    {
        $this->assertAdmin($request);
        if (! in_array($section, WorkflowPolicyService::validSections(), true)) {
            return response()->json([
                'success' => false,
                'message' => "Section de gouvernance inconnue : {$section}.",
            ], 404);
        }

        $validated = $request->validate($this->rulesForSection($section));
        $institutionId = (int) $request->user()->institution_id;

        // Defense in depth: never allow mutation of Moroccan CGI IGR withholding rate.
        unset($validated['cgi_igr_rate_locked'], $validated['igr_rate']);

        $updatedSection = $this->policyService->updateSection($institutionId, $section, $validated);

        activity()
            ->causedBy($request->user())
            ->withProperties([
                'section' => $section,
                'values' => $updatedSection,
            ])
            ->log('workflow_policy_updated');

        return response()->json([
            'success' => true,
            'message' => "Règles de la section « {$section} » enregistrées avec succès.",
            'section' => $section,
            'section_data' => $updatedSection,
            'data' => $this->policyService->getAll($institutionId),
            'meta' => [
                'cgi_igr_rate_locked' => WorkflowPolicyService::CGI_IGR_RATE_LOCKED,
                'cgi_reference' => 'Article 73-II-F du CGI marocain',
            ],
        ]);
    }

    public function updateAll(Request $request): JsonResponse
    {
        $this->assertAdmin($request);
        $institutionId = (int) $request->user()->institution_id;

        $payload = [];
        $updatedSections = [];
        foreach (WorkflowPolicyService::validSections() as $section) {
            if ($request->has($section) && is_array($request->input($section))) {
                $validator = validator($request->input($section), $this->rulesForSection($section));
                $validated = $validator->validate();
                unset($validated['cgi_igr_rate_locked'], $validated['igr_rate']);
                $payload[$section] = $validated;
                $updatedSections[] = $section;
            }
        }

        $data = $this->policyService->updateAll($institutionId, $payload);

        activity()
            ->causedBy($request->user())
            ->withProperties([
                'sections' => $updatedSections,
            ])
            ->log('workflow_policy_updated');

        return response()->json([
            'success' => true,
            'message' => 'Politiques de gouvernance des workflows enregistrées.',
            'data' => $data,
            'meta' => [
                'cgi_igr_rate_locked' => WorkflowPolicyService::CGI_IGR_RATE_LOCKED,
                'cgi_reference' => 'Article 73-II-F du CGI marocain',
            ],
        ]);
    }

    public function reset(Request $request): JsonResponse
    {
        $this->assertAdmin($request);
        $validated = $request->validate([
            'section' => 'nullable|string|in:'.implode(',', WorkflowPolicyService::validSections()),
        ]);

        $section = $validated['section'] ?? null;
        $institutionId = (int) $request->user()->institution_id;
        $data = $this->policyService->reset($institutionId, $section);

        activity()
            ->causedBy($request->user())
            ->withProperties([
                'section' => $section ?? 'all',
            ])
            ->log('workflow_policy_reset');

        return response()->json([
            'success' => true,
            'message' => $section
                ? "Section « {$section} » réinitialisée aux valeurs officielles ENCG."
                : 'Toutes les politiques de workflows ont été réinitialisées aux valeurs officielles ENCG.',
            'data' => $data,
            'meta' => [
                'cgi_igr_rate_locked' => WorkflowPolicyService::CGI_IGR_RATE_LOCKED,
                'cgi_reference' => 'Article 73-II-F du CGI marocain',
            ],
        ]);
    }

    private function assertAdmin(Request $request): void
    {
        abort_unless(
            $request->user()?->hasAnyRole(self::ADMIN_ROLES),
            403,
            'Accès strictement réservé à la direction et aux administrateurs.'
        );
    }

    /**
     * @return array<string, mixed>
     */
    private function rulesForSection(string $section): array
    {
        return match ($section) {
            'exams' => [
                'slots' => 'sometimes|array|min:1|max:8',
                'slots.*.start' => 'required_with:slots|date_format:H:i',
                'slots.*.end' => 'required_with:slots|date_format:H:i',
                'slots.*.label' => 'nullable|string|max:40',
                'break_minutes' => 'sometimes|integer|min:0|max:60',
                'room_capacity_ratio' => 'sometimes|integer|min:20|max:100',
                'seating_order_mode' => 'sometimes|in:alphabetical,cne,anti_cheat_mixed',
                'auto_split_strategy' => 'sometimes|in:balanced,fill_first',
                'proctors_per_room' => 'sometimes|integer|min:1|max:6',
                'max_proctor_duties_per_day' => 'sometimes|integer|min:1|max:5',
                'max_proctor_hours_per_day' => 'sometimes|integer|min:2|max:12',
                'equity_overload_delta_hours' => 'sometimes|numeric|min:0.5|max:6',
                'max_exams_per_day' => 'sometimes|integer|min:1|max:4',
                'min_gap_minutes' => 'sometimes|integer|min:0|max:180',
                'absence_justification_hours' => 'sometimes|integer|min:12|max:168',
                'reminder_students_days_before' => 'sometimes|integer|min:0|max:7',
                'reminder_proctors_days_before' => 'sometimes|integer|min:0|max:7',
                'require_copies_discrepancy_reason' => 'sometimes|boolean',
            ],
            'deliberation_grades' => [
                'validation_threshold' => 'sometimes|numeric|min:5|max:15',
                'eliminatory_threshold' => 'sometimes|numeric|min:0|max:9.5',
                'rachat_min_average' => 'sometimes|numeric|min:7|max:9.99',
                'rattrapage_cap' => 'sometimes|numeric|min:10|max:20',
                'default_appeal_window_hours' => 'sometimes|integer|min:1|max:168',
            ],
            'absences_risk' => [
                'max_unjustified_warning' => 'sometimes|integer|min:1|max:15',
                'max_unjustified_elimination' => 'sometimes|integer|min:2|max:30',
                'course_justification_deadline_hours' => 'sometimes|integer|min:12|max:336',
                'enforce_course_justification_deadline' => 'sometimes|boolean',
                'ai_risk_moderate_threshold' => 'sometimes|integer|min:10|max:80',
                'ai_risk_high_threshold' => 'sometimes|integer|min:30|max:95',
            ],
            'guichet_documents' => [
                'sla_warning_hours' => 'sometimes|integer|min:4|max:336',
                'max_pending_requests_per_student' => 'sometimes|integer|min:1|max:20',
                'followup_reminder_interval_hours' => 'sometimes|integer|min:6|max:168',
                'default_signer_title' => 'sometimes|string|min:2|max:160',
                'auto_notify_admins_on_request' => 'sometimes|boolean',
            ],
            'library' => [
                'max_active_loans_per_student' => 'sometimes|integer|min:1|max:15',
                'default_loan_days' => 'sometimes|integer|min:1|max:90',
                'overdue_grace_days' => 'sometimes|integer|min:0|max:14',
                'allow_self_renewal' => 'sometimes|boolean',
            ],
            'internships_pfe' => [
                'min_duration_weeks' => 'sometimes|integer|min:1|max:24',
                'max_duration_weeks' => 'sometimes|integer|min:4|max:52',
                'require_insurance_before_validation' => 'sometimes|boolean',
                'require_school_signature_before_validation' => 'sometimes|boolean',
                'max_students_per_supervisor' => 'sometimes|integer|min:1|max:30',
            ],
            'hr_vacataires_clubs' => [
                'default_vacataire_hourly_rate' => 'sometimes|integer|min:100|max:2000',
                'max_annual_vacation_hours' => 'sometimes|integer|min:10|max:300',
                'club_event_min_notice_days' => 'sometimes|integer|min:1|max:60',
                'club_reminder_days_before' => 'sometimes|integer|min:1|max:14',
                'club_bilan_followup_days' => 'sometimes|integer|min:1|max:30',
            ],
            default => [],
        };
    }
}
