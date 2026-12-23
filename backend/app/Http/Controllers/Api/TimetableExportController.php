<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\SaveTimetableDatesRequest;
use App\Models\Filiere;
use App\Models\Professor;
use App\Models\RoomBooking;
use App\Models\Schedule;
use App\Models\Student;
use App\Services\Academic\OfficialTimetableMatrixService;
use App\Services\Academic\TimetableDatesService;
use App\Services\Documents\OfficialPdfFactory;
use App\Services\Documents\PdfDiskCacheService;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use SimpleSoftwareIO\QrCode\Facades\QrCode;

class TimetableExportController extends Controller
{
    public function __construct(private OfficialTimetableMatrixService $officialMatrix) {}

    /**
     * Export pour FullCalendar.
     */
    public function exportForFullCalendar(Request $request, string $type, string|int $id): JsonResponse
    {
        $schedules = $this->fetchSchedules($type, $id);
        $startDate = now()->startOfWeek();

        $events = $schedules->map(function ($session) use ($startDate) {
            $dayOffset = $session->day_of_week - 1;

            return [
                'id' => $session->id,
                'title' => $session->module->name ?? 'N/A',
                'start' => $startDate->copy()->addDays($dayOffset)->setTimeFromTimeString($session->start_time)->toIso8601String(),
                'end' => $startDate->copy()->addDays($dayOffset)->setTimeFromTimeString($session->end_time)->toIso8601String(),
                'extendedProps' => [
                    'professor' => $session->professor->user->first_name.' '.$session->professor->user->last_name,
                    'professor_id' => $session->professor_id,
                    'room' => $session->room->name ?? 'N/A',
                    'room_id' => $session->room_id,
                    'type' => $session->session_type,
                    'group' => $session->group->name ?? 'N/A',
                    'group_id' => $session->group_id,
                    'status' => $session->is_active ? 'published' : 'draft',
                    'module_code' => $session->module->code ?? 'N/A',
                    'module_id' => $session->module_id,
                ],
                'backgroundColor' => '#3b82f6',
                'borderColor' => '#2563eb',
            ];
        });

        return response()->json([
            'success' => true,
            'data' => $events,
        ]);
    }

    /**
     * Export PDF.
     */
    public function exportPdf(Request $request, string $type, string|int $id)
    {
        $schedules = $this->fetchSchedules($type, $id, $request);
        $pdfCache = app(PdfDiskCacheService::class);
        $forceRefresh = $request->boolean('refresh');
        $scheduleFingerprint = $schedules->count().'|'.((string) $schedules->max('updated_at')).'|'.json_encode($request->except('refresh'));

        if ($type === 'professor') {
            $professor = Professor::with(['user', 'department'])->find($id);
            if (! $professor) {
                $professor = Professor::where('user_id', $id)->with(['user', 'department'])->first();
            }
            if (! $professor && $request->user()) {
                $professor = Professor::where('user_id', $request->user()->id)->with(['user', 'department'])->first();
            }

            abort_unless($professor?->user, 422, 'Profil enseignant incomplet.');
            $profName = trim(($professor->user->first_name ?? '').' '.($professor->user->last_name ?? ''));
            if ($profName === '') {
                $profName = $professor->user->name ?? '';
            }
            $departmentName = $professor->department?->name ?? 'Non renseigné';
            $rank = (string) ($professor->grade ?? $professor->rank ?? 'Non renseigné');
            $profId = $professor?->id ?? $id;

            // Logo Base64
            $logoBase64 = null;
            $logoPath = public_path('logo-encg.png');
            if (file_exists($logoPath)) {
                $logoBase64 = 'data:image/png;base64,'.base64_encode(file_get_contents($logoPath));
            }

            // QR Code Base64 & Verification URL
            $verifyToken = hash('sha256', "EDT-PROF-{$profId}-".now()->toDateString());
            $verifyUrl = url("/verify/document/edt/prof/{$profId}?token={$verifyToken}");
            $qrBase64 = null;
            if (class_exists(QrCode::class)) {
                try {
                    $qrSvg = QrCode::format('svg')->size(100)->margin(0)->generate($verifyUrl);
                    $qrBase64 = 'data:image/svg+xml;base64,'.base64_encode($qrSvg);
                } catch (\Throwable $e) {
                    \Log::warning('QR generation error for EDT Prof: '.$e->getMessage());
                }
            }

            $filename = 'Emploi_du_temps_Prof_'.str_replace(' ', '_', $profName).'.pdf';
            $cacheSeed = "prof|{$profId}|{$scheduleFingerprint}|".now()->toDateString();

            $cached = $pdfCache->remember('edt', $cacheSeed, function () use (
                $schedules,
                $profName,
                $profId,
                $departmentName,
                $rank,
                $logoBase64,
                $qrBase64,
                $verifyUrl,
                $verifyToken
            ): string {
                return app(OfficialPdfFactory::class)
                    ->make('pdf.emploi_du_temps_professeur', [
                        'schedules' => $schedules,
                        'profName' => $profName,
                        'profId' => $profId,
                        'departmentName' => $departmentName,
                        'rank' => $rank,
                        'academicYear' => '2026/2027',
                        'logoBase64' => $logoBase64,
                        'qrBase64' => $qrBase64,
                        'verifyUrl' => $verifyUrl,
                        'verifyToken' => $verifyToken,
                    ])
                    ->setPaper('a4', 'landscape')
                    ->output();
            }, $forceRefresh);

            return $pdfCache->respond($cached['path'], $filename, false, $cached['hit']);
        }

        if ($type === 'student') {
            $student = is_numeric($id)
                ? Student::with(['user', 'registrations.group.filiere', 'registrations.filiere'])->find($id)
                : Student::where('uuid', $id)->with(['user', 'registrations.group.filiere', 'registrations.filiere'])->first();

            if (! $student && is_numeric($id)) {
                $student = Student::where('user_id', $id)->with(['user', 'registrations.group.filiere', 'registrations.filiere'])->first();
            }
            if (! $student && $request->user()) {
                $student = Student::where('user_id', $request->user()->id)->with(['user', 'registrations.group.filiere', 'registrations.filiere'])->first();
            }

            $studentName = $student?->user ? trim(($student->user->first_name ?? '').' '.($student->user->last_name ?? '')) : ($request->user()?->name ?? 'Étudiant');
            if ($studentName === '') {
                $studentName = $student?->user?->name ?? 'Étudiant ENCG';
            }
            abort_unless($student && $student->cne, 422, 'Profil étudiant incomplet.');
            $cne = $student->cne;
            $cin = $student->cin ?? 'Non renseigné';

            $reg = $student?->registrations()->latest()->first();
            abort_unless($reg?->group && $reg?->filiere, 422, 'Affectation académique non renseignée.');
            $filiereName = $reg->filiere->name;
            $groupName = $reg->group->name;
            $subGroup = $reg->sub_group ?? 'Non renseigné';
            $semesterNumber = $reg->semester_number;
            $section = 'Non renseignée';
            if (preg_match('/G(\d+)/i', $groupName, $m)) {
                $section = "Section {$m[1]}";
            }

            $cachedConfig = app(TimetableDatesService::class)->get(request()->user());
            $coursStart = $cachedConfig['cours_start'] ?? '';
            $tdTpStart = $cachedConfig['td_tp_start'] ?? '';

            $logoBase64 = null;
            $logoPath = public_path('logo-encg.png');
            if (file_exists($logoPath)) {
                $logoBase64 = 'data:image/png;base64,'.base64_encode(file_get_contents($logoPath));
            }

            $tokenCode = "EDT-STU-{$cne}";
            $verifyToken = hash('sha256', "EDT-STUDENT-{$cne}-".now()->toDateString());
            $verifyUrl = url("/verify/document/{$tokenCode}");
            $qrBase64 = null;
            if (class_exists(QrCode::class)) {
                try {
                    $qrSvg = QrCode::format('svg')->size(160)->margin(0)->generate($verifyUrl);
                    $qrBase64 = 'data:image/svg+xml;base64,'.base64_encode($qrSvg);
                } catch (\Throwable $e) {
                    \Log::warning('QR generation error for EDT Student: '.$e->getMessage());
                }
            }

            $filename = 'Emploi_du_Temps_Etudiant_'.str_replace(' ', '_', $studentName).'_'.$groupName.'.pdf';
            $cacheSeed = "student|{$student->id}|{$groupName}|{$subGroup}|{$coursStart}|{$tdTpStart}|{$scheduleFingerprint}|".now()->toDateString();

            $cached = $pdfCache->remember('edt', $cacheSeed, function () use (
                $schedules,
                $student,
                $studentName,
                $cne,
                $cin,
                $filiereName,
                $groupName,
                $subGroup,
                $section,
                $semesterNumber,
                $coursStart,
                $tdTpStart,
                $logoBase64,
                $qrBase64,
                $verifyUrl,
                $verifyToken
            ): string {
                return app(OfficialPdfFactory::class)
                    ->make('pdf.emploi_du_temps_etudiant', [
                        'schedules' => $schedules,
                        'student' => $student,
                        'studentName' => $studentName,
                        'cne' => $cne,
                        'cin' => $cin,
                        'filiereName' => $filiereName,
                        'groupName' => $groupName,
                        'subGroup' => $subGroup,
                        'section' => $section,
                        'semesterNumber' => $semesterNumber,
                        'academicYear' => '2026/2027',
                        'coursStart' => $coursStart,
                        'tdTpStart' => $tdTpStart,
                        'logoBase64' => $logoBase64,
                        'qrBase64' => $qrBase64,
                        'verifyUrl' => $verifyUrl,
                        'verifyToken' => $verifyToken,
                    ])
                    ->setPaper('a4', 'landscape')
                    ->output();
            }, $forceRefresh);

            return $pdfCache->respond($cached['path'], $filename, false, $cached['hit']);
        }

        $catalog = $this->officialMatrix->catalog($schedules, $this->matrixMeta($type, $id, $schedules, $request));
        $stamp = $catalog['sections'][0]['semester_label'] ?? 'EDT';
        $scope = $type === 'all' ? 'TOUTES_FILIERES' : ($catalog['sections'][0]['filiere_code'] ?? $type);
        $filename = 'EDT_'.$scope.'_'.$stamp.'.pdf';
        $datesConfig = app(TimetableDatesService::class)->get($request->user());
        $cacheSeed = "matrix|{$type}|{$id}|{$scope}|{$stamp}|".json_encode($datesConfig)."|{$scheduleFingerprint}|".now()->toDateString();

        $cached = $pdfCache->remember('edt', $cacheSeed, function () use ($catalog, $scope, $stamp): string {
            return app(OfficialPdfFactory::class)
                ->make('pdf.emploi_du_temps_officiel', [
                    'catalog' => $catalog,
                    'verifyUrl' => url('/verify/document/edt/'.$scope.'/'.$stamp),
                    'signatoryTitle' => 'LE DIRECTEUR',
                    'date' => now()->format('d/m/Y'),
                ])
                ->setPaper('a4', 'landscape')
                ->output();
        }, $forceRefresh);

        return $pdfCache->respond($cached['path'], $filename, false, $cached['hit']);
    }

    public function officialMatrix(Request $request, string $type, string|int $id): JsonResponse
    {
        $schedules = $this->fetchSchedules($type, $id, $request);

        return response()->json([
            'success' => true,
            'data' => $this->officialMatrix->catalog($schedules, $this->matrixMeta($type, $id, $schedules, $request)),
        ]);
    }

    /**
     * Export ICS (calendrier).
     */
    public function exportIcs(Request $request, string $type, string|int $id)
    {
        $schedules = $this->fetchSchedules($type, $id);
        $startDate = now()->startOfWeek();

        $ics = "BEGIN:VCALENDAR\nVERSION:2.0\nPRODID:-//ENCG ERP//Timetable//FR\nCALSCALE:GREGORIAN\n";

        foreach ($schedules as $session) {
            $dayOffset = $session->day_of_week - 1;
            $dtStart = $startDate->copy()->addDays($dayOffset)->setTimeFromTimeString($session->start_time)->format('Ymd\THis\Z');
            $dtEnd = $startDate->copy()->addDays($dayOffset)->setTimeFromTimeString($session->end_time)->format('Ymd\THis\Z');

            $moduleName = $session->module->name ?? 'N/A';
            $roomName = $session->room->name ?? 'N/A';
            $profName = $session->professor->user->first_name.' '.$session->professor->user->last_name;

            $ics .= "BEGIN:VEVENT\n";
            $ics .= "UID:session-{$session->id}@encg-erp.com\n";
            $ics .= 'DTSTAMP:'.now()->format('Ymd\THis\Z')."\n";
            $ics .= "DTSTART:{$dtStart}\n";
            $ics .= "DTEND:{$dtEnd}\n";
            $ics .= "SUMMARY:{$moduleName}\n";
            $ics .= "LOCATION:{$roomName}\n";
            $ics .= "DESCRIPTION:Prof: {$profName}\n";
            $ics .= "END:VEVENT\n";
        }

        // Include approved room bookings / rattrapages
        $bookingsQuery = RoomBooking::with('booker')
            ->where('status', 'approved')
            ->where('start_time', '>=', $startDate->copy()->startOfDay());

        if ($type === 'room') {
            $bookingsQuery->where('room_id', $id);
        } elseif ($type === 'professor') {
            $profUserId = Professor::find($id)?->user_id;
            if ($profUserId) {
                $bookingsQuery->where('booked_by', $profUserId);
            }
        }

        foreach ($bookingsQuery->get() as $booking) {
            $bStart = Carbon::parse($booking->start_time)->format('Ymd\THis\Z');
            $bEnd = Carbon::parse($booking->end_time)->format('Ymd\THis\Z');
            $purpose = $booking->purpose ?? 'Séance Extra / Rattrapage';
            $rName = $booking->room_name ?? 'Salle';
            $bName = $booking->booker ? "{$booking->booker->first_name} {$booking->booker->last_name}" : 'Admin';

            $ics .= "BEGIN:VEVENT\n";
            $ics .= "UID:booking-{$booking->id}@encg-erp.com\n";
            $ics .= 'DTSTAMP:'.now()->format('Ymd\THis\Z')."\n";
            $ics .= "DTSTART:{$bStart}\n";
            $ics .= "DTEND:{$bEnd}\n";
            $ics .= "SUMMARY:[Rattrapage/Extra] {$purpose}\n";
            $ics .= "LOCATION:{$rName}\n";
            $ics .= "DESCRIPTION:Organisateur: {$bName}\n";
            $ics .= "END:VEVENT\n";
        }

        $ics .= 'END:VCALENDAR';

        return response($ics, 200, [
            'Content-Type' => 'text/calendar; charset=utf-8',
            'Content-Disposition' => "attachment; filename=\"emploi_du_temps_{$type}_{$id}.ics\"",
        ]);
    }

    /**
     * Récupère les schedules selon le type et l'ID.
     */
    private function fetchSchedules(string $type, string|int $id, ?Request $request = null)
    {
        $query = Schedule::with(['module', 'professor.user', 'room', 'group.filiere', 'semester']);
        $versionId = $request?->integer('version_id') ?: null;
        $semesterNumber = $request?->integer('semester_number') ?: null;

        if ($versionId) {
            $query->where('schedule_version_id', $versionId);
        }

        match ($type) {
            'group' => $query->where('group_id', $id),
            'student' => $query->where(function ($q) use ($id, $request) {
                $student = (is_numeric($id) ? Student::find($id) : Student::where('uuid', $id)->first())
                    ?: (is_numeric($id) ? Student::where('user_id', $id)->first() : null)
                    ?: ($request?->user()?->student);
                $groupId = $student?->registrations()->latest()->value('group_id')
                    ?: \DB::table('student_pathways')->where('student_id', $student?->id)->where('is_current', true)->value('group_id')
                    ?: 1;
                $q->where('group_id', $groupId);
            }),
            'filiere' => $query->whereHas('group', fn ($q) => $q->where('filiere_id', $id)),
            'professor' => $query->where(function ($q) use ($id) {
                $q->where('professor_id', $id)
                    ->orWhereHas('professor', fn ($p) => $p->where('user_id', $id)->orWhere('id', $id));
            }),
            'room' => $query->where('room_id', $id),
            'all' => null,
            default => null,
        };

        if ($semesterNumber >= 1 && $semesterNumber <= 10) {
            $query->where(function ($sq) use ($semesterNumber) {
                $sq->whereHas('group', fn ($q) => $q->where('semester_number', $semesterNumber))
                    ->orWhereHas('module', fn ($q) => $q->where('semester_number', $semesterNumber))
                    ->orWhereHas('semester', fn ($q) => $q->where('number', ($semesterNumber % 2 === 1) ? 1 : 2));
            });
        }

        return $query->orderBy('day_of_week')->orderBy('start_time')->get();
    }

    private function matrixMeta(string $type, string|int $id, $schedules, ?Request $request = null): array
    {
        $filiere = $type === 'filiere'
            ? Filiere::query()->find($id)
            : $schedules->first()?->group?->filiere;

        $meta = ['filiere' => $filiere];

        // 1. Récupération des dates depuis le cache système (persistance globale)
        $cachedConfig = app(TimetableDatesService::class)->get(request()->user());

        $meta['cours_start'] = $cachedConfig['cours_start'] ?? '';
        $meta['td_tp_start'] = $cachedConfig['td_tp_start'] ?? '';

        return $meta;
    }

    /**
     * Enregistrer la configuration globale des dates officielles de démarrage.
     */
    public function saveDatesConfig(SaveTimetableDatesRequest $request): JsonResponse
    {
        $config = app(TimetableDatesService::class)->save($request->user(), $request->validated());

        return response()->json([
            'success' => true,
            'message' => 'Dates officielles de démarrage enregistrées avec succès.',
            'data' => $config,
        ]);
    }

    /**
     * Obtenir la configuration des dates officielles actuelles.
     */
    public function getDatesConfig(): JsonResponse
    {
        $config = app(TimetableDatesService::class)->get(request()->user());

        return response()->json([
            'success' => true,
            'data' => $config,
        ]);
    }
}
