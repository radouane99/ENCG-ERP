<?php

namespace App\Services\Core;

use App\Models\Institution;
use App\Services\Academic\ExamPolicyService;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Schema;

/**
 * Centralized, strictly Admin-Only Zero-Code Workflow Governance Engine.
 * Stored inside `institutions.settings['workflow_policies']` (zero migration required).
 * The `exams` section delegates directly to ExamPolicyService so both hubs stay in sync.
 */
class WorkflowPolicyService
{
    public const CGI_IGR_RATE_LOCKED = 17;

    /** @var array<string, array<string, array<string, mixed>>> */
    private static array $requestCache = [];

    /**
     * @return list<string>
     */
    public static function validSections(): array
    {
        return [
            'exams',
            'deliberation_grades',
            'absences_risk',
            'guichet_documents',
            'library',
            'internships_pfe',
            'hr_vacataires_clubs',
        ];
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    public static function defaults(): array
    {
        return [
            'exams' => ExamPolicyService::defaults(),
            'deliberation_grades' => [
                'validation_threshold' => 10.0,
                'eliminatory_threshold' => 6.0,
                'rachat_min_average' => 9.5,
                'rattrapage_cap' => 12.0,
                'default_appeal_window_hours' => 48,
            ],
            'absences_risk' => [
                'max_unjustified_warning' => 3,
                'max_unjustified_elimination' => 5,
                'course_justification_deadline_hours' => 72,
                'enforce_course_justification_deadline' => false,
                'ai_risk_moderate_threshold' => 30,
                'ai_risk_high_threshold' => 60,
            ],
            'guichet_documents' => [
                'sla_warning_hours' => 48,
                'max_pending_requests_per_student' => 5,
                'followup_reminder_interval_hours' => 24,
                'default_signer_title' => "Le Directeur de l'ENCG Fès",
                'auto_notify_admins_on_request' => true,
            ],
            'library' => [
                'max_active_loans_per_student' => 3,
                'default_loan_days' => 14,
                'overdue_grace_days' => 2,
                'allow_self_renewal' => true,
            ],
            'internships_pfe' => [
                'min_duration_weeks' => 4,
                'max_duration_weeks' => 24,
                'require_insurance_before_validation' => true,
                'require_school_signature_before_validation' => true,
                'max_students_per_supervisor' => 8,
            ],
            'hr_vacataires_clubs' => [
                'default_vacataire_hourly_rate' => 300,
                'max_annual_vacation_hours' => 96,
                'club_event_min_notice_days' => 7,
                'club_reminder_days_before' => 2,
                'club_bilan_followup_days' => 3,
                'cgi_igr_rate_locked' => self::CGI_IGR_RATE_LOCKED,
            ],
        ];
    }

    public static function clearCache(): void
    {
        self::$requestCache = [];
        ExamPolicyService::clearCache();
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    public function getAll(?int $institutionId = null): array
    {
        $cacheKey = (string) ($institutionId ?? 'default');
        if (isset(self::$requestCache[$cacheKey])) {
            return self::$requestCache[$cacheKey];
        }

        $defaults = self::defaults();
        $examPolicy = app(ExamPolicyService::class)->get($institutionId);
        $resolved = $defaults;
        $resolved['exams'] = $examPolicy;

        if (! Schema::hasTable('institutions')) {
            return self::$requestCache[$cacheKey] = $resolved;
        }

        $institution = $institutionId
            ? Institution::find($institutionId)
            : Institution::first();

        $rawAll = $institution?->settings['workflow_policies'] ?? null;
        if (is_array($rawAll)) {
            foreach (self::validSections() as $section) {
                if ($section === 'exams') {
                    continue;
                }
                $rawSection = $rawAll[$section] ?? null;
                if (is_array($rawSection)) {
                    $merged = array_merge($defaults[$section], array_intersect_key($rawSection, $defaults[$section]));
                    $resolved[$section] = $this->normalizeSection($section, $merged);
                }
            }
        }

        // Enforce immutable Moroccan CGI Art. 73-II-F IGR withholding rate.
        $resolved['hr_vacataires_clubs']['cgi_igr_rate_locked'] = self::CGI_IGR_RATE_LOCKED;

        return self::$requestCache[$cacheKey] = $resolved;
    }

    /**
     * @return array<string, mixed>
     */
    public function getSection(string $section, ?int $institutionId = null): array
    {
        if (! in_array($section, self::validSections(), true)) {
            throw new \InvalidArgumentException("Section de politique inconnue : {$section}");
        }

        if ($section === 'exams') {
            return app(ExamPolicyService::class)->get($institutionId);
        }

        return $this->getAll($institutionId)[$section];
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    public function updateSection(int $institutionId, string $section, array $input): array
    {
        if (! in_array($section, self::validSections(), true)) {
            throw new \InvalidArgumentException("Section de politique inconnue : {$section}");
        }

        if ($section === 'exams') {
            $updated = app(ExamPolicyService::class)->update($institutionId, $input);
            self::clearCache();

            return $updated;
        }

        // Strip any attempt to mutate immutable legal fields.
        unset($input['cgi_igr_rate_locked'], $input['igr_rate']);

        $institution = Institution::findOrFail($institutionId);
        $currentAll = $this->getAll($institutionId);
        $defaults = self::defaults()[$section];
        $merged = array_merge($currentAll[$section], array_intersect_key($input, $defaults));
        $normalized = $this->normalizeSection($section, $merged);

        $settings = is_array($institution->settings) ? $institution->settings : [];
        $stored = is_array($settings['workflow_policies'] ?? null) ? $settings['workflow_policies'] : [];
        $stored[$section] = $normalized;
        $settings['workflow_policies'] = $stored;

        $institution->settings = $settings;
        $institution->save();

        self::clearCache();

        if (in_array($section, ['absences_risk', 'deliberation_grades'], true)) {
            Cache::forget('admin_predictive_analytics');
        }

        return $normalized;
    }

    /**
     * @param  array<string, mixed>  $payload
     * @return array<string, array<string, mixed>>
     */
    public function updateAll(int $institutionId, array $payload): array
    {
        foreach (self::validSections() as $section) {
            if (isset($payload[$section]) && is_array($payload[$section])) {
                $this->updateSection($institutionId, $section, $payload[$section]);
            }
        }

        return $this->getAll($institutionId);
    }

    /**
     * @return array<string, array<string, mixed>>
     */
    public function reset(int $institutionId, ?string $section = null): array
    {
        if ($section !== null) {
            if (! in_array($section, self::validSections(), true)) {
                throw new \InvalidArgumentException("Section de politique inconnue : {$section}");
            }

            if ($section === 'exams') {
                app(ExamPolicyService::class)->reset($institutionId);
                self::clearCache();

                return $this->getAll($institutionId);
            }

            $institution = Institution::findOrFail($institutionId);
            $settings = is_array($institution->settings) ? $institution->settings : [];
            $stored = is_array($settings['workflow_policies'] ?? null) ? $settings['workflow_policies'] : [];
            unset($stored[$section]);
            $settings['workflow_policies'] = $stored;
            $institution->settings = $settings;
            $institution->save();

            self::clearCache();
            if (in_array($section, ['absences_risk', 'deliberation_grades'], true)) {
                Cache::forget('admin_predictive_analytics');
            }

            return $this->getAll($institutionId);
        }

        // Full reset including exam policy.
        app(ExamPolicyService::class)->reset($institutionId);

        $institution = Institution::findOrFail($institutionId);
        $settings = is_array($institution->settings) ? $institution->settings : [];
        unset($settings['workflow_policies']);
        $institution->settings = $settings;
        $institution->save();

        self::clearCache();
        Cache::forget('admin_predictive_analytics');

        return $this->getAll($institutionId);
    }

    /**
     * @param  array<string, mixed>  $values
     * @return array<string, mixed>
     */
    private function normalizeSection(string $section, array $values): array
    {
        return match ($section) {
            'deliberation_grades' => $this->normalizeDeliberationGrades($values),
            'absences_risk' => $this->normalizeAbsencesRisk($values),
            'guichet_documents' => $this->normalizeGuichetDocuments($values),
            'library' => $this->normalizeLibrary($values),
            'internships_pfe' => $this->normalizeInternshipsPfe($values),
            'hr_vacataires_clubs' => $this->normalizeHrVacatairesClubs($values),
            default => $values,
        };
    }

    /**
     * @param  array<string, mixed>  $v
     * @return array<string, mixed>
     */
    private function normalizeDeliberationGrades(array $v): array
    {
        $validation = round(max(5.0, min(15.0, (float) $v['validation_threshold'])), 2);
        $eliminatory = round(max(0.0, min(min(9.5, $validation - 0.5), (float) $v['eliminatory_threshold'])), 2);
        $rachatMax = min(9.99, $validation - 0.01);
        $rachat = round(max(min(7.0, $rachatMax), min($rachatMax, (float) $v['rachat_min_average'])), 2);
        $rattrapageCap = round(max(10.0, min(20.0, (float) $v['rattrapage_cap'])), 2);

        return [
            'validation_threshold' => $validation,
            'eliminatory_threshold' => $eliminatory,
            'rachat_min_average' => $rachat,
            'rattrapage_cap' => $rattrapageCap,
            'default_appeal_window_hours' => max(1, min(168, (int) $v['default_appeal_window_hours'])),
        ];
    }

    /**
     * @param  array<string, mixed>  $v
     * @return array<string, mixed>
     */
    private function normalizeAbsencesRisk(array $v): array
    {
        $warning = max(1, min(15, (int) $v['max_unjustified_warning']));
        $elimination = max($warning, min(30, (int) $v['max_unjustified_elimination']));
        $moderate = max(10, min(80, (int) $v['ai_risk_moderate_threshold']));
        $high = max(min(95, max(30, $moderate + 1)), min(95, (int) $v['ai_risk_high_threshold']));

        return [
            'max_unjustified_warning' => $warning,
            'max_unjustified_elimination' => $elimination,
            'course_justification_deadline_hours' => max(12, min(336, (int) $v['course_justification_deadline_hours'])),
            'enforce_course_justification_deadline' => (bool) $v['enforce_course_justification_deadline'],
            'ai_risk_moderate_threshold' => $moderate,
            'ai_risk_high_threshold' => $high,
        ];
    }

    /**
     * @param  array<string, mixed>  $v
     * @return array<string, mixed>
     */
    private function normalizeGuichetDocuments(array $v): array
    {
        $signer = trim((string) ($v['default_signer_title'] ?? "Le Directeur de l'ENCG Fès"));
        if ($signer === '') {
            $signer = "Le Directeur de l'ENCG Fès";
        }

        return [
            'sla_warning_hours' => max(4, min(336, (int) $v['sla_warning_hours'])),
            'max_pending_requests_per_student' => max(1, min(20, (int) $v['max_pending_requests_per_student'])),
            'followup_reminder_interval_hours' => max(6, min(168, (int) $v['followup_reminder_interval_hours'])),
            'default_signer_title' => mb_substr($signer, 0, 160),
            'auto_notify_admins_on_request' => (bool) $v['auto_notify_admins_on_request'],
        ];
    }

    /**
     * @param  array<string, mixed>  $v
     * @return array<string, mixed>
     */
    private function normalizeLibrary(array $v): array
    {
        return [
            'max_active_loans_per_student' => max(1, min(15, (int) $v['max_active_loans_per_student'])),
            'default_loan_days' => max(1, min(90, (int) $v['default_loan_days'])),
            'overdue_grace_days' => max(0, min(14, (int) $v['overdue_grace_days'])),
            'allow_self_renewal' => (bool) $v['allow_self_renewal'],
        ];
    }

    /**
     * @param  array<string, mixed>  $v
     * @return array<string, mixed>
     */
    private function normalizeInternshipsPfe(array $v): array
    {
        $minWeeks = max(1, min(24, (int) $v['min_duration_weeks']));
        $maxWeeks = max(max(4, $minWeeks), min(52, (int) $v['max_duration_weeks']));

        return [
            'min_duration_weeks' => $minWeeks,
            'max_duration_weeks' => $maxWeeks,
            'require_insurance_before_validation' => (bool) $v['require_insurance_before_validation'],
            'require_school_signature_before_validation' => (bool) $v['require_school_signature_before_validation'],
            'max_students_per_supervisor' => max(1, min(30, (int) $v['max_students_per_supervisor'])),
        ];
    }

    /**
     * @param  array<string, mixed>  $v
     * @return array<string, mixed>
     */
    private function normalizeHrVacatairesClubs(array $v): array
    {
        return [
            'default_vacataire_hourly_rate' => max(100, min(2000, (int) $v['default_vacataire_hourly_rate'])),
            'max_annual_vacation_hours' => max(10, min(300, (int) $v['max_annual_vacation_hours'])),
            'club_event_min_notice_days' => max(1, min(60, (int) $v['club_event_min_notice_days'])),
            'club_reminder_days_before' => max(1, min(14, (int) $v['club_reminder_days_before'])),
            'club_bilan_followup_days' => max(1, min(30, (int) $v['club_bilan_followup_days'])),
            'cgi_igr_rate_locked' => self::CGI_IGR_RATE_LOCKED,
        ];
    }
}
