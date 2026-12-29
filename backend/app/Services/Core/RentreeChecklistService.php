<?php

namespace App\Services\Core;

use App\Models\AcademicYear;
use App\Models\Group;
use App\Models\Module;
use App\Models\ModuleProfessor;
use App\Models\RenewalCampaign;
use App\Models\Room;
use App\Models\Schedule;
use App\Models\StudentRegistration;
use App\Models\User;
use App\Services\Academic\RenewalCampaignService;
use App\Services\Academic\StudentSubGroupDispatcherService;
use App\Services\Academic\TimetableDatesService;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Guided September Academic Launch Checklist ("Assistant de Rentrée 1-Clic").
 * Reads live state from canonical ENCG tables and delegates actions to existing services.
 */
class RentreeChecklistService
{
    public function __construct(
        private StudentSubGroupDispatcherService $dispatcher,
        private TimetableDatesService $datesService,
        private RenewalCampaignService $campaignService
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function status(User $user): array
    {
        $institutionId = (int) $user->institution_id;
        $year = AcademicYear::where('institution_id', $institutionId)
            ->where('is_current', true)
            ->first();

        $modulesCount = Schema::hasTable('modules')
            ? Module::where('institution_id', $institutionId)->where('is_active', true)->count()
            : 0;
        $assignmentsCount = ($year && Schema::hasTable('module_professor'))
            ? ModuleProfessor::where('academic_year_id', $year->id)->count()
            : 0;

        $campaignState = $year ? $this->campaignService->forYear($year) : [
            'is_open' => false,
            'state' => 'unconfigured',
            'opens_on' => null,
            'closes_on' => null,
        ];
        $registrationsCount = ($year && Schema::hasTable('student_registrations'))
            ? StudentRegistration::where('academic_year_id', $year->id)->count()
            : 0;

        $groupsCount = ($year && Schema::hasTable('groups'))
            ? Group::where('academic_year_id', $year->id)->count()
            : 0;
        $dispatchedStudents = 0;
        if ($year && Schema::hasTable('student_pathways') && Schema::hasColumn('student_pathways', 'sub_group')) {
            $dispatchedStudents = DB::table('student_pathways')
                ->where('academic_year_id', $year->id)
                ->where('is_current', true)
                ->whereNotNull('sub_group')
                ->where('sub_group', '!=', '')
                ->count();
        }

        $dates = $this->datesService->get($user);
        $hasDates = ! empty($dates['cours_start']) && ! empty($dates['td_tp_start']);

        $roomsCount = Schema::hasTable('rooms')
            ? Room::where('institution_id', $institutionId)->count()
            : 0;
        $schedulesCount = ($year && Schema::hasTable('schedules'))
            ? Schedule::where('academic_year_id', $year->id)->count()
            : 0;

        $steps = [
            [
                'key' => 'academic_year',
                'order' => 1,
                'title' => 'Nouvelle année académique active',
                'description' => 'Vérifier qu’une année universitaire courante existe et est déverrouillée.',
                'done' => $year !== null && ! $year->is_locked,
                'metric' => $year ? ($year->label.($year->is_locked ? ' (Verrouillée)' : ' (Active)')) : 'Aucune année active',
                'action_link' => '/admin/academic-calendar',
                'action_label' => 'Gérer les années',
            ],
            [
                'key' => 'modules_assignments',
                'order' => 2,
                'title' => 'Modules & affectations professeurs',
                'description' => 'Reconduire les maquettes pédagogiques et les affectations enseignants.',
                'done' => $modulesCount > 0 && $assignmentsCount > 0,
                'metric' => "{$modulesCount} module(s) • {$assignmentsCount} affectation(s)",
                'action_link' => '/academic/modules',
                'action_label' => 'Ouvrir les modules',
            ],
            [
                'key' => 'reinscriptions',
                'order' => 3,
                'title' => 'Campagne de réinscriptions (2A–5A)',
                'description' => 'Ouvrir la période officielle de réinscription annuelle pour les anciens étudiants.',
                'done' => (bool) ($campaignState['is_open'] ?? false) || $registrationsCount > 0,
                'metric' => (($campaignState['is_open'] ?? false) ? 'Ouverte' : 'Fermée')." • {$registrationsCount} inscription(s)",
                'action_link' => '/admin/reinscriptions',
                'action_label' => 'Cockpit réinscriptions',
                'is_open' => (bool) ($campaignState['is_open'] ?? false),
                'opens_on' => $campaignState['opens_on'] ?? null,
                'closes_on' => $campaignState['closes_on'] ?? null,
            ],
            [
                'key' => 'td_subgroups',
                'order' => 4,
                'title' => 'Dispatch sous-groupes TD (G1.1 / G1.2)',
                'description' => 'Scinder alphabétiquement chaque section en deux sous-groupes TD/TP équilibrés.',
                'done' => $groupsCount > 0 && $dispatchedStudents > 0,
                'metric' => "{$groupsCount} section(s) • {$dispatchedStudents} étudiant(s) affecté(s)",
                'action_link' => '/admin/students',
                'action_label' => 'Voir les groupes',
            ],
            [
                'key' => 'official_dates',
                'order' => 5,
                'title' => 'Dates officielles démarrage Cours & TD/TP',
                'description' => 'Configurer les dates affichées sur tous les PDF d’emplois du temps officiels.',
                'done' => $hasDates,
                'metric' => $hasDates
                    ? "Cours : {$dates['cours_start']} • TD/TP : {$dates['td_tp_start']}"
                    : 'Non configurées',
                'cours_start' => (string) ($dates['cours_start'] ?? ''),
                'td_tp_start' => (string) ($dates['td_tp_start'] ?? ''),
            ],
            [
                'key' => 'rooms_schedules',
                'order' => 6,
                'title' => 'Contrôle salles & emplois du temps',
                'description' => 'Vérifier la disponibilité des salles/amphis et publier les emplois du temps.',
                'done' => $roomsCount > 0 && $schedulesCount > 0,
                'metric' => "{$roomsCount} salle(s) • {$schedulesCount} séance(s) planifiée(s)",
                'action_link' => '/admin/timetable/ai-scheduler',
                'action_label' => 'Générateur IA EDT',
            ],
        ];

        $doneCount = collect($steps)->where('done', true)->count();
        $totalCount = count($steps);

        return [
            'academic_year' => $year ? [
                'id' => (int) $year->id,
                'label' => (string) $year->label,
                'is_locked' => (bool) $year->is_locked,
            ] : null,
            'done_count' => $doneCount,
            'total_count' => $totalCount,
            'readiness_percent' => $totalCount > 0 ? (int) round(($doneCount / $totalCount) * 100) : 0,
            'steps' => $steps,
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function dispatchSubgroups(User $user): array
    {
        $year = AcademicYear::where('institution_id', (int) $user->institution_id)
            ->where('is_current', true)
            ->first();
        abort_unless($year, 422, 'Aucune année académique active trouvée.');

        $groups = Group::where('academic_year_id', $year->id)->get();
        $results = [];
        $totalStudents = 0;

        foreach ($groups as $group) {
            $res = $this->dispatcher->dispatchGroup($group);
            $results[] = $res;
            $totalStudents += (int) ($res['total'] ?? 0);
        }

        activity()
            ->causedBy($user)
            ->withProperties(['groups_count' => count($results), 'total_students' => $totalStudents])
            ->log('rentree_subgroups_dispatched');

        return [
            'groups_processed' => count($results),
            'students_dispatched' => $totalStudents,
            'details' => $results,
            'checklist' => $this->status($user),
        ];
    }

    /**
     * @param  array{cours_start: string, td_tp_start: string}  $dates
     * @return array<string, mixed>
     */
    public function saveOfficialDates(User $user, array $dates): array
    {
        $saved = $this->datesService->save($user, [
            'cours_start' => trim($dates['cours_start']),
            'td_tp_start' => trim($dates['td_tp_start']),
        ]);

        activity()
            ->causedBy($user)
            ->withProperties(['timetable_dates' => $saved])
            ->log('rentree_official_dates_saved');

        return [
            'dates' => $saved,
            'checklist' => $this->status($user),
        ];
    }

    /**
     * @return array<string, mixed>
     */
    public function toggleReinscriptions(User $user, bool $open, ?string $opensOn = null, ?string $closesOn = null): array
    {
        $institutionId = (int) $user->institution_id;
        $year = AcademicYear::where('institution_id', $institutionId)
            ->where('is_current', true)
            ->first();
        abort_unless($year, 422, 'Aucune année académique active trouvée.');
        abort_if($year->is_locked, 422, 'L’année académique est verrouillée.');

        $today = now('Africa/Casablanca')->toDateString();
        $campaign = RenewalCampaign::firstOrNew([
            'institution_id' => $institutionId,
            'academic_year_id' => $year->id,
        ]);

        $campaign->status = $open ? 'open' : 'closed';
        $campaign->opens_on = $opensOn ?: ($campaign->opens_on?->toDateString() ?? $today);
        $campaign->closes_on = $closesOn ?: ($campaign->closes_on?->toDateString() ?? now('Africa/Casablanca')->addDays(30)->toDateString());
        $campaign->version = (int) ($campaign->version ?? 0) + 1;
        $campaign->save();

        activity()
            ->causedBy($user)
            ->withProperties(['status' => $campaign->status, 'academic_year_id' => $year->id])
            ->log('rentree_reinscriptions_toggled');

        return [
            'campaign' => $this->campaignService->forYear($year),
            'checklist' => $this->status($user),
        ];
    }
}
