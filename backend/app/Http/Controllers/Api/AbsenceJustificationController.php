<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\AbsenceJustification;
use App\Models\AcademicYear;
use App\Models\Attendance;
use App\Models\ResitEligibility;
use App\Notifications\SystemNotification;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;

class AbsenceJustificationController extends Controller
{
    /**
     * Liste des justificatifs d'absence.
     */
    public function index(Request $request): JsonResponse
    {
        $this->authorize('viewAny', AbsenceJustification::class);

        $query = AbsenceJustification::with([
            'student.user',
            'student.registrations.filiere',
            'attendance.attendanceSession.module',
            'attendance.attendanceSession.group',
            'reviewer',
        ]);
        $query->whereHas('student', fn ($q) => $q->where('institution_id', $request->user()->institution_id));
        if ($request->user()->hasRole('student')) {
            $query->where('student_id', $request->user()->student?->id ?? -1);
        }
        $scoped = clone $query;

        if ($request->filled('status')) {
            $query->where('status', $request->status);
        }

        if ($request->filled('search')) {
            $search = $request->search;
            $query->where(function ($mainQ) use ($search) {
                $mainQ->where('reason', 'like', "%{$search}%")
                    ->orWhere('description', 'like', "%{$search}%")
                    ->orWhereHas('student', function ($q) use ($search) {
                        $q->where('first_name', 'like', "%{$search}%")
                            ->orWhere('last_name', 'like', "%{$search}%")
                            ->orWhere('cne', 'like', "%{$search}%")
                            ->orWhere('student_number', 'like', "%{$search}%")
                            ->orWhereHas('user', fn ($uq) => $uq->where('name', 'like', "%{$search}%")
                                ->orWhere('cin', 'like', "%{$search}%"));
                    });
            });
        }

        $perPage = min((int) $request->input('per_page', 15), 100);
        $paginated = $query->latest()->paginate($perPage);

        $items = $paginated->getCollection()->map(function ($j) {
            $std = $j->student;
            $user = $std?->user;
            $stdName = $user?->name ?? (trim(($std?->first_name ?? '').' '.($std?->last_name ?? '')) ?: null);

            $att = $j->attendance;
            $session = $att?->attendanceSession;
            $mod = $session?->module;
            $grp = $session?->group;

            $modName = $mod?->name ?? $att?->module_name;
            $modCode = $mod?->code;
            $grpName = $grp?->name ?? $att?->group_name;
            $sessType = $session?->session_type ?? $att?->session_type;

            $docUrl = $j->document_path
                ? (str_starts_with($j->document_path, 'http') ? $j->document_path : Storage::disk('public')->url($j->document_path))
                : null;

            $absenceDate = $session?->date ?? $j->created_at?->format('Y-m-d') ?? now()->format('Y-m-d');
            $submissionDate = $j->created_at?->format('Y-m-d') ?? now()->format('Y-m-d');
            $certDate = $j->certificate_date ?? $submissionDate;

            // Calculate delay in hours between absence date and submission/certificate date
            $absCarbon = Carbon::parse($absenceDate);
            $subCarbon = Carbon::parse($submissionDate);
            $delayHours = max(0, $absCarbon->diffInHours($subCarbon));
            $isWithin48h = $delayHours <= 48;

            return [
                'id' => $j->id,
                'reason' => $j->reason,
                'description' => $j->description,
                'doctor_clinic' => $j->doctor_clinic,
                'certificate_date' => $certDate ? Carbon::parse($certDate)->format('d/m/Y') : null,
                'absence_date' => $absenceDate ? Carbon::parse($absenceDate)->format('d/m/Y') : null,
                'delay_hours' => $delayHours,
                'is_within_48h' => $isWithin48h,
                'document_path' => $j->document_path,
                'document_url' => $docUrl,
                'status' => $j->status ?? 'pending',
                'rejection_reason' => $j->rejection_reason,
                'reviewed_at' => $j->reviewed_at?->format('d/m/Y H:i'),
                'created_at' => $j->created_at?->format('d/m/Y'),
                'student' => [
                    'id' => $std?->id,
                    'name' => $stdName,
                    'first_name' => $std?->first_name,
                    'last_name' => $std?->last_name,
                    'name_ar' => $user?->name_ar ?? $std?->name_ar ?? null,
                    'student_number' => $std?->student_number,
                    'cne' => $std?->cne,
                    'cin' => $user?->cin ?? $std?->cin,
                    'filiere' => $std?->registrations?->first()?->filiere?->name,
                ],
                'attendance' => [
                    'id' => $att?->id,
                    'module_code' => $modCode,
                    'module_name' => $modName,
                    'group_name' => $grpName,
                    'session_type' => $sessType,
                    'date' => $absenceDate ? Carbon::parse($absenceDate)->format('d/m/Y') : null,
                ],
                'reviewer' => $j->reviewer?->name,
            ];
        });

        return response()->json([
            'success' => true,
            'data' => $items,
            'meta' => [
                'total' => $paginated->total(),
                'per_page' => $paginated->perPage(),
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
            ],
            'stats' => [
                'total' => (clone $scoped)->count(),
                'pending' => (clone $scoped)->where('status', 'pending')->count(),
                'approved' => (clone $scoped)->where('status', 'approved')->count(),
                'rejected' => (clone $scoped)->where('status', 'rejected')->count(),
            ],
        ]);
    }

    /**
     * Approuver ou rejeter un justificatif.
     */
    public function updateStatus(Request $request, AbsenceJustification $absenceJustification): JsonResponse
    {
        $this->authorize('update', $absenceJustification);

        $validated = $request->validate([
            'status' => 'required|in:approved,rejected',
            'rejection_reason' => 'required_if:status,rejected|nullable|string|min:3|max:500',
            'authorize_resit' => 'sometimes|boolean',
        ]);

        $resitAuthorized = false;

        DB::transaction(function () use ($absenceJustification, $validated, $request, &$resitAuthorized) {
            $absenceJustification = AbsenceJustification::whereKey($absenceJustification->id)->lockForUpdate()->firstOrFail();
            $attendance = Attendance::whereKey($absenceJustification->attendance_id)->where('student_id', $absenceJustification->student_id)->lockForUpdate()->firstOrFail();
            $session = $attendance->attendanceSession;
            abort_if(AcademicYear::whereKey($session?->academic_year_id)->value('is_locked'), 409, 'Année académique verrouillée.');
            $absenceJustification->update([
                'status' => $validated['status'],
                'rejection_reason' => $validated['rejection_reason'] ?? null,
                'reviewed_by' => $request->user()->id,
                'reviewed_at' => now(),
            ]);

            // Marquer la présence comme justifiée si approuvé
            $attendance->update(['is_justified' => $validated['status'] === 'approved']);

            // Raccourci Scolarité : autoriser officiellement le Rattrapage (ABJ -> R) sur le module concerné
            if ($validated['status'] === 'approved' && ! empty($validated['authorize_resit']) && $session?->module_id) {
                $yearId = $session->academic_year_id ?: AcademicYear::where('is_current', true)->value('id');
                ResitEligibility::updateOrCreate(
                    [
                        'student_id' => $absenceJustification->student_id,
                        'module_id' => $session->module_id,
                        'academic_year_id' => $yearId,
                    ],
                    [
                        'is_eligible' => true,
                        'status' => 'Accordé',
                        'reason' => 'Absence examen justifiée (Certificat médical validé #'.$absenceJustification->id.')',
                        'decided_by' => $request->user()->id,
                        'decided_at' => now(),
                    ]
                );
                $resitAuthorized = true;
            }

            activity()->causedBy($request->user())->performedOn($absenceJustification)->withProperties([
                'status' => $validated['status'],
                'attendance_id' => $attendance->id,
                'authorize_resit' => $resitAuthorized,
            ])->log('absence_justification_reviewed');
        });

        // Notifier l'étudiant
        $studentUser = $absenceJustification->student?->user;
        if ($studentUser) {
            $statusText = $validated['status'] === 'approved' ? 'approuvé' : 'rejeté';
            $message = "Votre justificatif d'absence a été {$statusText}.";
            if ($resitAuthorized) {
                $message .= ' Votre autorisation de passage en session de rattrapage (ABJ) a été accordée.';
            }
            if ($validated['status'] === 'rejected' && ! empty($validated['rejection_reason'])) {
                $message .= " Motif : {$validated['rejection_reason']}";
            }
            $studentUser->notify(new SystemNotification(
                "Justificatif {$statusText}",
                $message,
                'academic',
                '/student/absences'
            ));
        }

        return response()->json([
            'success' => true,
            'message' => $validated['status'] === 'approved'
                ? ($resitAuthorized
                    ? 'Justificatif approuvé et autorisation de Rattrapage (ABJ → R) enregistrée.'
                    : 'Justificatif approuvé avec succès.')
                : 'Justificatif rejeté.',
            'resit_authorized' => $resitAuthorized,
            'data' => $absenceJustification->fresh(),
        ]);
    }

    /**
     * Supprimer un justificatif.
     */
    public function destroy(AbsenceJustification $absenceJustification): JsonResponse
    {
        $this->authorize('delete', $absenceJustification);

        $absenceJustification->delete();

        return response()->json([
            'success' => true,
            'message' => 'Justificatif supprimé.',
        ]);
    }
}
