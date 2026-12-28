<?php

namespace App\Services;

use App\Mail\ProfessorAvailabilitySurveyMail;
use App\Models\Exam;
use App\Models\ExamSession;
use App\Models\ExamSurveillance;
use App\Models\Professor;
use App\Models\Room;
use App\Models\User;
use App\Notifications\SystemNotification;
use App\Services\Academic\ExamPolicyService;
use App\Services\Academic\ExamWorkflowGuard;
use App\Services\Academic\ProfessorAvailabilityService;
use Carbon\Carbon;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Str;

class ProctorAssignmentService
{
    /**
     * Envoyer le sondage de disponibilité aux professeurs.
     */
    public function sendAvailabilitySurvey(int $examSessionId): array
    {
        $session = ExamSession::find($examSessionId);
        $sessionName = $session?->name ?? 'Session d\'Examens 2026';
        $sessionType = strtoupper($session?->type ?? 'ORDINAIRE');

        $professors = Professor::with('user')->where('is_active', true)->get();
        $sentCount = 0;

        foreach ($professors as $prof) {
            $email = $prof->user?->email ?? $prof->email;
            if (! $email) {
                continue;
            }

            try {
                Mail::to($email)->send(new ProfessorAvailabilitySurveyMail([
                    'professorName' => ($prof->user?->first_name ?? $prof->first_name).' '.($prof->user?->last_name ?? $prof->last_name),
                    'sessionName' => $sessionName,
                    'sessionType' => $sessionType,
                    'surveyUrl' => url('/professor/proctoring?session_id='.$examSessionId),
                    'deadline' => now()->addDays(3)->format('d/m/Y à 18:00'),
                ]));
                $sentCount++;
            } catch (\Exception $e) {
                Log::error("Échec envoi sondage à {$email}: ".$e->getMessage());
            }
        }

        return [
            'success' => true,
            'message' => "Sondage envoyé à {$sentCount} enseignants.",
            'data' => compact('sentCount', 'sessionName', 'sessionType'),
        ];
    }

    /**
     * Assignation automatique des surveillants par IA.
     */
    public function autoAssignProctors(int $examSessionId): array
    {
        $session = ExamSession::with(['exams.room', 'exams.module.filiere.department'])->find($examSessionId);

        if (! $session) {
            return ['success' => false, 'message' => 'Session introuvable.'];
        }

        return DB::transaction(function () use ($session) {
            $guard = app(ExamWorkflowGuard::class);
            $guard->manage();
            $locked = ExamSession::whereKey($session->id)->lockForUpdate()->firstOrFail();
            $guard->mutableSession($locked);
            foreach ($session->exams as $exam) {
                $guard->mutablePlan($exam);
            }
            // Sélection exhaustive : Professeurs Permanents, Vacataires et Doctorants surveillants
            $availableProfessors = User::where('institution_id', $session->institution_id)->where(function ($query) {
                $query->whereHas('roles', fn ($q) => $q->whereIn('name', [
                    'professor',
                    'department-head',
                    'enseignant',
                    'vacataire',
                    'doctorant',
                ]))
                    ->orWhereHas('professor', fn ($q) => $q->where('is_active', true));
            })
                ->where('is_active', true)
                ->with(['roles', 'professor'])
                ->get();

            if ($availableProfessors->isEmpty()) {
                $availableProfessors = User::where('institution_id', $session->institution_id)->where('is_active', true)->whereHas('roles', fn ($q) => $q->whereIn('name', [
                    'professor',
                    'department-head',
                    'enseignant',
                    'vacataire',
                    'doctorant',
                ]))->get();
            }

            if ($availableProfessors->isEmpty()) {
                return ['success' => false, 'message' => 'Aucun surveillant actif (permanent, vacataire ou doctorant) trouvé.'];
            }

            // Remove previous session surveillances to prevent accumulation
            $sessionExamIds = $session->exams->pluck('id');
            ExamSurveillance::whereIn('exam_id', $sessionExamIds)->delete();

            $workloadMap = [];
            $dailyMap = [];
            $assignedCount = 0;
            $availability = ProfessorAvailabilityService::map($session->academic_year_id);

            foreach ($availableProfessors as $prof) {
                $workloadMap[$prof->id] = 0;
                $dailyMap[$prof->id] = [];
            }

            foreach ($session->exams as $exam) {
                if (! $exam->room_id || ! $exam->exam_date) {
                    continue;
                }

                $examDateStr = Carbon::parse($exam->exam_date)->toDateString();

                // Tri intelligent : Priorité aux enseignants déjà présents avec 1 séance aujourd'hui (bloc consécutif)
                $sortedProfs = $availableProfessors->sort(function ($a, $b) use ($dailyMap, $workloadMap, $examDateStr) {
                    $aToday = $dailyMap[$a->id][$examDateStr] ?? 0;
                    $bToday = $dailyMap[$b->id][$examDateStr] ?? 0;

                    $aConsecutive = ($aToday === 1) ? 0 : 1;
                    $bConsecutive = ($bToday === 1) ? 0 : 1;

                    if ($aConsecutive !== $bConsecutive) {
                        return $aConsecutive <=> $bConsecutive;
                    }

                    $aWork = $workloadMap[$a->id] ?? 0;
                    $bWork = $workloadMap[$b->id] ?? 0;

                    if ($aWork !== $bWork) {
                        return $aWork <=> $bWork;
                    }

                    return $a->id <=> $b->id;
                })->values();

                $policy = app(ExamPolicyService::class)->get($session->institution_id);
                $proctorsNeeded = (int) ($policy['proctors_per_room'] ?? 3);
                $maxDutiesPerDay = (int) ($policy['max_proctor_duties_per_day'] ?? 2);
                $assignedForExam = 0;

                foreach ($sortedProfs as $prof) {
                    if (! $guard->allowsProctor($prof, $exam, $availability)) {
                        continue;
                    }
                    if ($assignedForExam >= $proctorsNeeded) {
                        break;
                    }

                    // Plafond ergonomique configurable via l'interface Paramètres Examens
                    if (($dailyMap[$prof->id][$examDateStr] ?? 0) >= $maxDutiesPerDay) {
                        continue;
                    }

                    $candParts = explode(':', $exam->start_time);
                    $candStart = ((int) ($candParts[0] ?? 8) * 60) + (int) ($candParts[1] ?? 30);
                    $candEnd = $candStart + ($exam->duration_minutes ?: 120);

                    // Conflit strict d'intervalle temporel : candStart < otherEnd && otherStart < candEnd
                    $timeConflict = ExamSurveillance::where('professor_id', $prof->id)
                        ->whereHas('exam', fn ($q) => $q->where('exam_date', $exam->exam_date))
                        ->with('exam')
                        ->get()
                        ->contains(function ($s) use ($candStart, $candEnd) {
                            $ex = $s->exam;
                            if (! $ex || ! $ex->start_time) {
                                return false;
                            }
                            $p = explode(':', $ex->start_time);
                            $exStart = ((int) ($p[0] ?? 0) * 60) + (int) ($p[1] ?? 0);
                            $exEnd = $exStart + ($ex->duration_minutes ?: 120);

                            return $candStart < $exEnd && $exStart < $candEnd;
                        });

                    if (! $timeConflict) {
                        $role = match ($assignedForExam) {
                            0 => 'president_salle',
                            default => 'surveillant',
                        };

                        ExamSurveillance::create([
                            'exam_id' => $exam->id,
                            'room_id' => $exam->room_id,
                            'professor_id' => $prof->id,
                            'role' => $role,
                            'has_attended' => false,
                        ]);

                        $workloadMap[$prof->id] = ($workloadMap[$prof->id] ?? 0) + 1;
                        $dailyMap[$prof->id][$examDateStr] = ($dailyMap[$prof->id][$examDateStr] ?? 0) + 1;
                        $assignedCount++;
                        $assignedForExam++;
                    }
                }
                abort_if($assignedForExam < $proctorsNeeded, 422, 'Surveillance incomplète : aucun remplacement partiel n’a été enregistré. Vérifiez les disponibilités.');
            }

            $totalWorkloads = array_values($workloadMap);
            $totalAssigned = array_sum($totalWorkloads);
            $activeCount = count(array_filter($totalWorkloads, fn ($w) => $w > 0));
            $avgWorkload = $activeCount > 0 ? round($totalAssigned / $activeCount, 1) : 0;

            // Calcul mathématique dynamique réel de l'écart-type et du score d'équité (Zéro mock data)
            $variance = 0.0;
            if ($activeCount > 0) {
                foreach ($totalWorkloads as $w) {
                    if ($w > 0) {
                        $variance += pow($w - $avgWorkload, 2);
                    }
                }
                $variance /= $activeCount;
            }
            $stdDev = sqrt($variance);
            $equitability = ($avgWorkload > 0)
                ? max(0, min(100, round((1 - ($stdDev / $avgWorkload)) * 100, 1)))
                : 100.0;

            // Calcul dynamique réel du taux sans conflit
            $conflictCount = 0;
            $allAssignedSurvs = ExamSurveillance::whereIn('exam_id', $sessionExamIds)->with('exam')->get();
            $groupedByProfDate = $allAssignedSurvs->groupBy(fn ($s) => $s->professor_id.'_'.($s->exam?->exam_date ?? ''));
            foreach ($groupedByProfDate as $survGroup) {
                if ($survGroup->count() > 1) {
                    $intervals = [];
                    foreach ($survGroup as $s) {
                        if (! $s->exam || ! $s->exam->start_time) {
                            continue;
                        }
                        $p = explode(':', $s->exam->start_time);
                        $start = ((int) ($p[0] ?? 0) * 60) + (int) ($p[1] ?? 0);
                        $end = $start + ($s->exam->duration_minutes ?: 120);
                        foreach ($intervals as [$prevStart, $prevEnd]) {
                            if ($start < $prevEnd && $prevStart < $end) {
                                $conflictCount++;
                            }
                        }
                        $intervals[] = [$start, $end];
                    }
                }
            }
            $conflictFreeRate = $assignedCount > 0
                ? max(0, min(100, round((($assignedCount - $conflictCount) / $assignedCount) * 100, 1)))
                : 100.0;

            return [
                'success' => true,
                'message' => "{$assignedCount} affectations optimisées.",
                'ai_metrics' => [
                    'assigned_count' => $assignedCount,
                    'equitability_score' => "{$equitability}%",
                    'conflict_free_rate' => "{$conflictFreeRate}%",
                    'average_hours_per_prof' => "{$avgWorkload} H",
                ],
            ];
        });
    }

    /**
     * Récupérer les données pour l'affectation manuelle des surveillants.
     */
    public function getAssignmentData(int $sessionId): array
    {
        $session = ExamSession::with([
            'exams.room',
            'exams.module.filiere',
            'exams.group',
            'exams.surveillances.professor.user',
        ])->find($sessionId);

        if (! $session) {
            return ['success' => false, 'message' => 'Session introuvable.', 'data' => null];
        }

        // Proctors : permanents, chefs de département, vacataires, doctorants
        $proctors = User::where(function ($query) {
            $query->whereHas('roles', fn ($q) => $q->whereIn('name', [
                'professor',
                'department-head',
                'enseignant',
                'vacataire',
                'doctorant',
            ]))
                ->orWhereHas('professor', fn ($q) => $q->where('is_active', true));
        })
            ->where('is_active', true)
            ->with(['roles', 'professor.department'])
            ->get()
            ->map(function ($u) {
                $name = trim(($u->first_name ?? '').' '.($u->last_name ?? ''));
                if (empty($name)) {
                    $name = $u->name ?? 'Surveillant';
                }

                $roleNames = $u->roles->pluck('name')->toArray();
                $type = 'Permanent';
                if (in_array('doctorant', $roleNames)) {
                    $type = 'Doctorant';
                } elseif (in_array('vacataire', $roleNames)) {
                    $type = 'Vacataire';
                } elseif (in_array('department-head', $roleNames)) {
                    $type = 'Chef de Département';
                }

                return [
                    'id' => $u->id,
                    'name' => $name,
                    'email' => $u->email,
                    'cin' => $u->cin ?? ($u->professor?->cin ?? ''),
                    'type' => $type,
                    'department' => $u->professor?->department?->name ?? 'ENCG',
                ];
            })
            ->sortBy('name')
            ->values()
            ->toArray();

        $rooms = Room::select(['id', 'name', 'code', 'capacity'])->orderBy('name')->get();

        $exams = $session->exams->sortBy(['exam_date', 'start_time'])->map(function ($exam) {
            $principalSurv = $exam->surveillances->first(fn ($s) => in_array($s->role, ['president_salle', 'Surveillant Principal']));
            $secondarySurvs = $exam->surveillances->filter(fn ($s) => ! in_array($s->role, ['president_salle', 'Surveillant Principal']));

            $principalId = $principalSurv?->professor_id;
            $secondaryIds = $secondarySurvs->pluck('professor_id')->toArray();

            return [
                'id' => $exam->id,
                'exam_date' => $exam->exam_date?->format('Y-m-d'),
                'date_formatted' => $exam->exam_date?->format('d/m/Y'),
                'start_time' => $exam->start_time ? substr($exam->start_time, 0, 5) : '08:30',
                'duration_minutes' => $exam->duration_minutes ?: 120,
                'module_name' => $exam->module?->name ?? 'Module N/A',
                'module_code' => $exam->module?->code ?? '',
                'filiere_name' => $exam->module?->filiere?->name ?? ($exam->module?->filiere?->code ?? ''),
                'group_name' => $exam->group?->name ?? '',
                'room_id' => $exam->room_id,
                'room_name' => $exam->room?->name ?? 'Non assignée',
                'principal_id' => $principalId,
                'secondary_ids' => $secondaryIds,
            ];
        })->values()->toArray();

        return [
            'success' => true,
            'data' => [
                'session_id' => $sessionId,
                'session_name' => $session->name,
                'proctors' => $proctors,
                'rooms' => $rooms,
                'exams' => $exams,
            ],
        ];
    }

    /**
     * Affectation manuelle et sur-mesure des surveillants par l'administrateur.
     */
    public function saveManualAssignments(int $examSessionId, array $assignments): array
    {
        $session = ExamSession::with(['exams.room', 'exams.module'])->find($examSessionId);
        if (! $session) {
            return ['success' => false, 'message' => 'Session d\'examen introuvable.'];
        }

        return DB::transaction(function () use ($session, $assignments) {
            $guard = app(ExamWorkflowGuard::class);
            $guard->manage();
            $locked = ExamSession::whereKey($session->id)->lockForUpdate()->firstOrFail();
            $guard->mutableSession($locked);
            abort_if(empty($assignments), 422, 'Aucune affectation fournie.');
            $sessionExamIds = $session->exams->pluck('id')->toArray();
            $targetIds = collect($assignments)->pluck('exam_id')->map(fn ($id) => (int) $id)->unique();
            abort_if($targetIds->diff($sessionExamIds)->isNotEmpty(), 422, 'Épreuve hors de la session sélectionnée.');
            foreach ($session->exams->whereIn('id', $targetIds) as $exam) {
                $guard->mutablePlan($exam);
            }

            // Récupérer les confirmations existantes pour les préserver si même prof
            $existingConfirmed = ExamSurveillance::whereIn('exam_id', $sessionExamIds)
                ->whereNotNull('confirmed_at')
                ->get()
                ->keyBy(fn ($s) => "{$s->exam_id}_{$s->professor_id}");

            // Supprimer les affectations précédentes de cette session
            ExamSurveillance::whereIn('exam_id', $targetIds)->delete();

            $createdCount = 0;
            $examsMap = $session->exams->keyBy('id');
            $defaultRoomId = null;

            foreach ($assignments as $item) {
                $examId = (int) ($item['exam_id'] ?? 0);
                if (! in_array($examId, $sessionExamIds) || ! isset($examsMap[$examId])) {
                    abort(422, 'Épreuve hors de la session sélectionnée.');
                }

                $exam = $examsMap[$examId];
                $roomId = ! empty($item['room_id']) ? (int) $item['room_id'] : ($exam->room_id ?: $defaultRoomId);

                abort_unless($roomId && ($roomId === (int) $exam->room_id || $exam->seatings()->where('room_id', $roomId)->exists()), 422, 'Salle étrangère au plan de cette épreuve.');
                $candidateIds = array_values(array_unique(array_filter(array_merge([$item['principal_id'] ?? null, $item['secondary_id'] ?? null], (array) ($item['secondary_ids'] ?? [])))));
                foreach ($candidateIds as $candidateId) {
                    $candidate = User::where('institution_id', $session->institution_id)->where('is_active', true)->findOrFail($candidateId);
                    abort_unless($guard->allowsProctor($candidate, $exam), 422, 'Cet enseignant a déclaré une indisponibilité sur ce créneau.');
                    abort_unless($candidate->hasAnyRole(['professor', 'vacataire', 'department-head', 'enseignant', 'doctorant']) || $candidate->professor?->is_active, 422, 'Ce compte ne peut pas assurer de surveillance.');
                    $start = Carbon::parse($exam->exam_date->toDateString().' '.$exam->start_time);
                    $end = $start->copy()->addMinutes($exam->duration_minutes);
                    foreach (ExamSurveillance::with('exam')->where('professor_id', $candidateId)->whereHas('exam', fn ($q) => $q->whereDate('exam_date', $exam->exam_date))->get() as $other) {
                        $otherStart = Carbon::parse($other->exam->exam_date->toDateString().' '.$other->exam->start_time);
                        abort_if($start->lt($otherStart->copy()->addMinutes($other->exam->duration_minutes)) && $end->gt($otherStart), 409, 'Chevauchement de surveillance pour cet enseignant.');
                    }
                }
                // 1. Surveillant Principal (Président de salle)
                if (! empty($item['principal_id'])) {
                    $profId = (int) $item['principal_id'];
                    $confirmedAt = $existingConfirmed->get("{$examId}_{$profId}")?->confirmed_at;

                    ExamSurveillance::create([
                        'exam_id' => $examId,
                        'room_id' => $roomId,
                        'professor_id' => $profId,
                        'role' => 'Surveillant Principal',
                        'qr_token' => 'SURV-'.strtoupper(Str::random(12)),
                        'confirmed_at' => $confirmedAt,
                    ]);
                    $createdCount++;
                }

                // 2. Surveillant(s) Secondaire(s)
                $secIds = [];
                if (! empty($item['secondary_ids'])) {
                    $secIds = is_array($item['secondary_ids']) ? $item['secondary_ids'] : [$item['secondary_ids']];
                } elseif (! empty($item['secondary_id'])) {
                    $secIds = [$item['secondary_id']];
                }

                foreach ($secIds as $sId) {
                    if (! empty($sId) && (int) $sId !== (int) ($item['principal_id'] ?? 0)) {
                        $profId = (int) $sId;
                        $confirmedAt = $existingConfirmed->get("{$examId}_{$profId}")?->confirmed_at;

                        ExamSurveillance::create([
                            'exam_id' => $examId,
                            'room_id' => $roomId,
                            'professor_id' => $profId,
                            'role' => 'Surveillant Secondaire',
                            'qr_token' => 'SURV-'.strtoupper(Str::random(12)),
                            'confirmed_at' => $confirmedAt,
                        ]);
                        $createdCount++;
                    }
                }
            }

            return [
                'success' => true,
                'message' => "Affectation manuelle enregistrée avec succès ({$createdCount} créneaux pourvus).",
                'created_count' => $createdCount,
            ];
        });
    }

    /**
     * Retourne les surveillants disponibles pour un remplacement d'urgence (Jour J)
     * sur une épreuve donnée, en excluant ceux déjà assignés ou en conflit horaire.
     */
    public function getAvailableReplacements(int $examId): array
    {
        $guard = app(ExamWorkflowGuard::class);
        $guard->manage();

        $exam = Exam::with(['examSession', 'room', 'surveillances'])->findOrFail($examId);
        $session = $exam->examSession;
        abort_unless($session, 404, 'Session introuvable.');

        $examDateStr = $exam->exam_date ? Carbon::parse($exam->exam_date)->toDateString() : null;
        $examDuration = (int) ($exam->duration_minutes ?: 120);
        $startParts = explode(':', substr((string) ($exam->start_time ?: '08:30'), 0, 5));
        $examStartMin = ((int) ($startParts[0] ?? 8) * 60) + (int) ($startParts[1] ?? 30);
        $examEndMin = $examStartMin + $examDuration;

        $assignedOnExam = $exam->surveillances->pluck('professor_id')->map(fn ($id) => (int) $id)->all();

        $candidates = User::where('institution_id', $session->institution_id)
            ->where('is_active', true)
            ->where(function ($query) {
                $query->whereHas('roles', fn ($q) => $q->whereIn('name', [
                    'professor',
                    'department-head',
                    'enseignant',
                    'vacataire',
                    'doctorant',
                ]))->orWhereHas('professor', fn ($q) => $q->where('is_active', true));
            })
            ->whereNotIn('id', $assignedOnExam)
            ->with(['roles', 'professor.department'])
            ->get();

        $availability = ProfessorAvailabilityService::map($session->academic_year_id);

        $sameDaySurveillances = $examDateStr
            ? ExamSurveillance::with('exam')
                ->whereHas('exam', fn ($q) => $q->whereDate('exam_date', $examDateStr))
                ->get()
            : collect();

        $sessionCounts = ExamSurveillance::whereHas('exam', fn ($q) => $q->where('exam_session_id', $session->id))
            ->selectRaw('professor_id, COUNT(*) as total')
            ->groupBy('professor_id')
            ->pluck('total', 'professor_id');

        $results = [];

        foreach ($candidates as $prof) {
            if (! $guard->allowsProctor($prof, $exam, $availability)) {
                continue;
            }

            $profSameDay = $sameDaySurveillances->where('professor_id', $prof->id);
            $hasOverlap = false;
            $todayMinutes = 0;

            foreach ($profSameDay as $surv) {
                if (! $surv->exam || (int) $surv->exam_id === (int) $exam->id) {
                    continue;
                }
                $sParts = explode(':', substr((string) ($surv->exam->start_time ?: '08:30'), 0, 5));
                $sStart = ((int) ($sParts[0] ?? 8) * 60) + (int) ($sParts[1] ?? 30);
                $sDur = (int) ($surv->exam->duration_minutes ?: 120);
                $sEnd = $sStart + $sDur;
                $todayMinutes += $sDur;

                if ($examStartMin < $sEnd && $examEndMin > $sStart) {
                    $hasOverlap = true;
                    break;
                }
            }

            if ($hasOverlap) {
                continue;
            }

            $todayHours = round($todayMinutes / 60, 1);
            $projectedHours = round(($todayMinutes + $examDuration) / 60, 1);
            $fullName = trim(($prof->first_name ?? '').' '.($prof->last_name ?? '')) ?: ($prof->name ?? 'Enseignant');

            $results[] = [
                'id' => $prof->id,
                'name' => $fullName,
                'email' => $prof->email,
                'department' => $prof->professor?->department?->name ?? 'Non spécifié',
                'role' => $prof->roles->pluck('name')->first() ?? 'professor',
                'today_count' => $profSameDay->count(),
                'today_hours' => $todayHours,
                'projected_hours' => $projectedHours,
                'session_count' => (int) ($sessionCounts[$prof->id] ?? 0),
                'over_daily_limit' => $projectedHours > (float) (app(ExamPolicyService::class)->get($session->institution_id)['max_proctor_hours_per_day'] ?? 6),
            ];
        }

        usort($results, function ($a, $b) {
            return [$a['over_daily_limit'] ? 1 : 0, $a['today_count'], $a['session_count'], strtolower($a['name'])]
                <=> [$b['over_daily_limit'] ? 1 : 0, $b['today_count'], $b['session_count'], strtolower($b['name'])];
        });

        return [
            'success' => true,
            'data' => array_values($results),
        ];
    }

    /**
     * Remplacement d'urgence d'un surveillant en 1 clic (Jour J).
     */
    public function replaceProctorEmergency(int $examId, int $surveillanceId, int $replacementProfessorId, ?string $reason = null): array
    {
        $guard = app(ExamWorkflowGuard::class);
        $guard->manage();

        return DB::transaction(function () use ($examId, $surveillanceId, $replacementProfessorId, $reason, $guard) {
            $exam = Exam::with(['examSession', 'module', 'room'])->whereKey($examId)->lockForUpdate()->firstOrFail();
            abort_if($exam->is_locked, 409, 'PV verrouillé : remplacement impossible.');

            $surveillance = ExamSurveillance::where('exam_id', $exam->id)
                ->whereKey($surveillanceId)
                ->lockForUpdate()
                ->firstOrFail();

            $replacement = User::where('institution_id', $exam->examSession->institution_id)
                ->where('is_active', true)
                ->find($replacementProfessorId);
            abort_unless($replacement, 422, 'Remplaçant introuvable ou inactif.');

            $alreadyAssigned = ExamSurveillance::where('exam_id', $exam->id)
                ->where('id', '!=', $surveillance->id)
                ->where('professor_id', $replacement->id)
                ->exists();
            abort_if($alreadyAssigned, 422, 'Cet enseignant est déjà affecté à cette épreuve.');

            $availability = ProfessorAvailabilityService::map($exam->examSession->academic_year_id);
            abort_unless($guard->allowsProctor($replacement, $exam, $availability), 422, 'Cet enseignant est indisponible ou déjà en conflit sur ce créneau.');

            $examDateStr = $exam->exam_date ? Carbon::parse($exam->exam_date)->toDateString() : null;
            if ($examDateStr) {
                $examDuration = (int) ($exam->duration_minutes ?: 120);
                $eParts = explode(':', substr((string) ($exam->start_time ?: '08:30'), 0, 5));
                $eStart = ((int) ($eParts[0] ?? 8) * 60) + (int) ($eParts[1] ?? 30);
                $eEnd = $eStart + $examDuration;

                $conflicts = ExamSurveillance::with('exam')
                    ->where('professor_id', $replacement->id)
                    ->where('exam_id', '!=', $exam->id)
                    ->whereHas('exam', fn ($q) => $q->whereDate('exam_date', $examDateStr))
                    ->get();

                foreach ($conflicts as $c) {
                    if (! $c->exam) {
                        continue;
                    }
                    $cParts = explode(':', substr((string) ($c->exam->start_time ?: '08:30'), 0, 5));
                    $cStart = ((int) ($cParts[0] ?? 8) * 60) + (int) ($cParts[1] ?? 30);
                    $cEnd = $cStart + (int) ($c->exam->duration_minutes ?: 120);
                    abort_if($eStart < $cEnd && $eEnd > $cStart, 422, 'Conflit horaire : ce remplaçant surveille déjà une autre épreuve sur ce créneau.');
                }
            }

            $oldProfessorId = (int) $surveillance->professor_id;
            $oldProfessor = User::find($oldProfessorId);

            $surveillance->update([
                'professor_id' => $replacement->id,
                'qr_token' => 'SURV-'.strtoupper(Str::random(12)),
                'has_attended' => false,
                'confirmed_at' => null,
                'signed_at' => null,
                'signature_data' => null,
                'signature_hash' => null,
                'sent_at' => now(),
            ]);

            $moduleName = $exam->module?->name ?? 'Épreuve';
            $dateLabel = $exam->exam_date ? Carbon::parse($exam->exam_date)->format('d/m/Y') : '—';
            $timeLabel = $exam->start_time ? substr((string) $exam->start_time, 0, 5) : '—';
            $roomLabel = $exam->room?->name ?? 'Salle à préciser';
            $reasonSuffix = $reason ? " Motif : {$reason}." : '';

            $replacement->notify(new SystemNotification(
                'Remplacement d’urgence — Surveillance assignée',
                "Vous êtes affecté(e) en remplacement pour {$moduleName} le {$dateLabel} à {$timeLabel} ({$roomLabel}).{$reasonSuffix}",
                'warning',
                '/professor/proctoring'
            ));

            if ($oldProfessor && $oldProfessor->id !== $replacement->id) {
                $oldProfessor->notify(new SystemNotification(
                    'Surveillance réaffectée',
                    "Votre surveillance pour {$moduleName} le {$dateLabel} à {$timeLabel} ({$roomLabel}) a été réaffectée à un collègue.{$reasonSuffix}",
                    'info',
                    '/professor/proctoring'
                ));
            }

            activity()
                ->causedBy(auth()->user())
                ->performedOn($exam)
                ->withProperties([
                    'surveillance_id' => $surveillance->id,
                    'old_professor_id' => $oldProfessorId,
                    'new_professor_id' => $replacement->id,
                    'reason' => $reason,
                ])
                ->log('proctor_emergency_replaced');

            return [
                'success' => true,
                'message' => "Remplacement effectué : {$replacement->name} est désormais affecté(e) et notifié(e).",
                'surveillance' => $surveillance->fresh(),
            ];
        });
    }

    /**
     * Tableau d'équité & charge de surveillance par enseignant pour une session.
     */
    public function getProctorEquityReport(int $sessionId): array
    {
        $guard = app(ExamWorkflowGuard::class);
        $guard->manage();
        $session = ExamSession::findOrFail($sessionId);
        $guard->session($session);

        $surveillances = ExamSurveillance::with(['exam', 'professor.roles', 'professor.professor.department'])
            ->whereHas('exam', fn ($q) => $q->where('exam_session_id', $sessionId))
            ->get();

        if ($surveillances->isEmpty()) {
            return [
                'success' => true,
                'summary' => [
                    'total_proctors' => 0,
                    'total_hours' => 0,
                    'average_hours' => 0,
                    'overloaded_count' => 0,
                    'confirmation_rate' => 0,
                ],
                'data' => [],
            ];
        }

        $grouped = $surveillances->groupBy('professor_id');
        $rows = [];
        $totalMinutesAll = 0;
        $totalDuties = $surveillances->count();
        $totalConfirmed = $surveillances->whereNotNull('confirmed_at')->count();

        foreach ($grouped as $profId => $items) {
            $user = $items->first()?->professor;
            $minutes = $items->sum(fn ($s) => (int) ($s->exam?->duration_minutes ?: 120));
            $hours = round($minutes / 60, 1);
            $totalMinutesAll += $minutes;

            $name = trim(($user?->first_name ?? '').' '.($user?->last_name ?? '')) ?: ($user?->name ?? "Prof #{$profId}");
            $confirmedCount = $items->whereNotNull('confirmed_at')->count();
            $signedCount = $items->whereNotNull('signed_at')->count();
            $contractType = $user?->professor?->contract_type ?? ($user?->roles?->pluck('name')->first() ?? 'professor');

            $rows[] = [
                'professor_id' => (int) $profId,
                'name' => $name,
                'email' => $user?->email ?? '',
                'department' => $user?->professor?->department?->name ?? 'Non spécifié',
                'contract_type' => $contractType,
                'duties_count' => $items->count(),
                'total_hours' => $hours,
                'confirmed_count' => $confirmedCount,
                'signed_count' => $signedCount,
                'equity_status' => 'balanced',
            ];
        }

        $equityDelta = (float) (app(ExamPolicyService::class)->get($session->institution_id)['equity_overload_delta_hours'] ?? 2.0);
        $avgHours = count($rows) > 0 ? round(($totalMinutesAll / 60) / count($rows), 1) : 0;
        $overloadedCount = 0;

        foreach ($rows as &$row) {
            if ($row['total_hours'] > $avgHours + $equityDelta) {
                $row['equity_status'] = 'overloaded';
                $overloadedCount++;
            } elseif ($row['total_hours'] < max(0, $avgHours - $equityDelta)) {
                $row['equity_status'] = 'underloaded';
            }
        }
        unset($row);

        usort($rows, fn ($a, $b) => [$b['total_hours'], $b['duties_count'], strtolower($a['name'])] <=> [$a['total_hours'], $a['duties_count'], strtolower($b['name'])]);

        return [
            'success' => true,
            'summary' => [
                'total_proctors' => count($rows),
                'total_hours' => round($totalMinutesAll / 60, 1),
                'average_hours' => $avgHours,
                'overload_delta_hours' => $equityDelta,
                'overloaded_count' => $overloadedCount,
                'confirmation_rate' => $totalDuties > 0 ? round(($totalConfirmed / $totalDuties) * 100, 1) : 0,
            ],
            'data' => $rows,
        ];
    }
}
