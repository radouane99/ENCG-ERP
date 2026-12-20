<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Mail\ClubActivityDecisionMail;
use App\Mail\ClubCertificateMail;
use App\Mail\ClubCommunicationMail;
use App\Mail\ClubEventSurveyMail;
use App\Mail\ClubEventTicketMail;
use App\Mail\ClubReminderMail;
use App\Models\Announcement;
use App\Models\Club;
use App\Models\Institution;
use App\Models\Room;
use App\Models\RoomBooking;
use App\Models\User;
use App\Notifications\ClubCommunicationAgentNotification;
use App\Notifications\ClubStudentNotification;
use App\Notifications\NewClubActivityAdminNotification;
use App\Services\Documents\OfficialPdfFactory;
use Barryvdh\DomPDF\Facade\Pdf;
use Carbon\Carbon;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;
use SimpleSoftwareIO\QrCode\Facades\QrCode;

class ClubCommunicationController extends Controller
{
    private const SETTINGS_KEY = 'clubs_communication_hub_v1';

    private function getStore(Institution $institution): array
    {
        $settings = is_array($institution->settings) ? $institution->settings : [];
        $store = is_array($settings[self::SETTINGS_KEY] ?? null) ? $settings[self::SETTINGS_KEY] : [];

        return [
            'budgets' => is_array($store['budgets'] ?? null) ? $store['budgets'] : [],
            'profiles' => is_array($store['profiles'] ?? null) ? $store['profiles'] : [],
            'activities' => is_array($store['activities'] ?? null) ? $store['activities'] : [],
            'applications' => is_array($store['applications'] ?? null) ? $store['applications'] : [],
            'sponsors' => is_array($store['sponsors'] ?? null) ? $store['sponsors'] : [],
            'threads' => is_array($store['threads'] ?? null) ? $store['threads'] : [],
            'equipment' => is_array($store['equipment'] ?? null) ? $store['equipment'] : [],
            'award_votes' => is_array($store['award_votes'] ?? null) ? $store['award_votes'] : [],
            'creation_requests' => is_array($store['creation_requests'] ?? null) ? $store['creation_requests'] : [],
            'passation_requests' => is_array($store['passation_requests'] ?? null) ? $store['passation_requests'] : [],
            'annual_programs' => is_array($store['annual_programs'] ?? null) ? $store['annual_programs'] : [],
        ];
    }

    private function saveStore(Institution $institution, array $store): void
    {
        $settings = is_array($institution->settings) ? $institution->settings : [];
        $settings[self::SETTINGS_KEY] = $store;
        $institution->settings = $settings;
        $institution->save();
    }

    private function defaultLogistics(): array
    {
        return [
            'sono' => false,
            'micros_count' => 0,
            'projector' => false,
            'visio' => false,
            'podium' => false,
            'tables_count' => 0,
            'chairs_count' => 0,
            'banners' => false,
            'coffee_break' => false,
            'transport_hosting' => false,
            'photo_video_coverage' => false,
            'comm_poster' => false,
            'comm_social_media' => false,
            'comm_press_release' => false,
            'comm_invitation' => false,
            'comm_media_coverage' => false,
            'notes' => '',
        ];
    }

    private function defaultPhase2Checklist(): array
    {
        return [
            'accueil' => false,
            'ouverture' => false,
            'interventions' => false,
            'ateliers' => false,
            'qa' => false,
            'cloture' => false,
        ];
    }

    private function defaultPhase3Bilan(): array
    {
        return [
            'actual_date' => '',
            'actual_participants' => 0,
            'results_obtained' => '',
            'difficulties' => '',
            'recommendations' => '',
            'evaluation_score' => 0,
            'archived_at' => null,
        ];
    }

    private function makeQrDataUri(string $url, int $size = 130): string
    {
        if (class_exists(QrCode::class)) {
            try {
                $svg = QrCode::format('svg')->size($size)->margin(0)->generate($url);

                return 'data:image/svg+xml;base64,'.base64_encode($svg);
            } catch (\Throwable) {
                // Fallback below
            }
        }

        return 'https://api.qrserver.com/v1/create-qr-code/?size='.$size.'x'.$size.'&data='.urlencode($url);
    }

    private function publicImageToBase64(?string $url): ?string
    {
        if (! $url) {
            return null;
        }
        $clean = ltrim(str_replace('/storage/', '', $url), '/');
        if (Storage::disk('public')->exists($clean)) {
            $raw = Storage::disk('public')->get($clean);
            $ext = strtolower(pathinfo($clean, PATHINFO_EXTENSION) ?: 'png');
            $mime = match ($ext) {
                'jpg', 'jpeg' => 'image/jpeg',
                'webp' => 'image/webp',
                'svg' => 'image/svg+xml',
                default => 'image/png',
            };

            return 'data:'.$mime.';base64,'.base64_encode($raw);
        }

        return null;
    }

    private function makeZelligeFriezeDataUri(string $primary = '#0c2340', string $accent = '#c59b27'): string
    {
        $p = preg_match('/^#[0-9a-fA-F]{6}$/', $primary) ? $primary : '#0c2340';
        $a = preg_match('/^#[0-9a-fA-F]{6}$/', $accent) ? $accent : '#c59b27';
        $tiles = '';
        for ($i = 0; $i < 24; $i++) {
            $x = $i * 32;
            $cx = $x + 16;
            $tiles .= "<rect x='{$x}' y='0' width='32' height='18' fill='{$p}'/>";
            $tiles .= "<polygon points='{$cx},2 ".($cx + 6).",9 {$cx},16 ".($cx - 6).",9' fill='{$a}'/>";
            $tiles .= "<polygon points='{$cx},5 ".($cx + 3).",9 {$cx},13 ".($cx - 3).",9' fill='#ffffff'/>";
            $tiles .= "<circle cx='".($x + 3)."' cy='9' r='2' fill='#047857'/>";
            $tiles .= "<circle cx='".($x + 29)."' cy='9' r='2' fill='#b91c1c'/>";
        }
        $svg = "<svg xmlns='http://www.w3.org/2000/svg' width='768' height='18' viewBox='0 0 768 18'>{$tiles}</svg>";

        return 'data:image/svg+xml;base64,'.base64_encode($svg);
    }

    private function localAssetToBase64(string $relativePath): ?string
    {
        $full = public_path(ltrim($relativePath, '/'));
        if (! file_exists($full)) {
            return null;
        }
        $ext = strtolower(pathinfo($full, PATHINFO_EXTENSION) ?: 'png');
        $mime = $ext === 'jpg' || $ext === 'jpeg' ? 'image/jpeg' : ($ext === 'svg' ? 'image/svg+xml' : 'image/png');

        return 'data:'.$mime.';base64,'.base64_encode((string) file_get_contents($full));
    }

    private function collectClubExecutiveEmails(array $profilesMap, int $clubId): array
    {
        $prof = is_array($profilesMap[(string) $clubId] ?? null) ? $profilesMap[(string) $clubId] : [];
        $emails = [];
        $presEmail = mb_strtolower(trim((string) ($prof['president_email'] ?? '')));
        if ($presEmail !== '' && filter_var($presEmail, FILTER_VALIDATE_EMAIL)) {
            $emails[] = $presEmail;
        }
        // Fallback / CC Vice-President automatically so communication continues even if President is absent
        $vpEmail = mb_strtolower(trim((string) ($prof['vice_president_email'] ?? '')));
        if ($vpEmail !== '' && filter_var($vpEmail, FILTER_VALIDATE_EMAIL) && ! in_array($vpEmail, $emails, true)) {
            $emails[] = $vpEmail;
        }
        foreach (is_array($prof['bureau'] ?? null) ? $prof['bureau'] : [] as $member) {
            if (($member['role_key'] ?? '') === 'vice_president') {
                $mEmail = mb_strtolower(trim((string) ($member['email'] ?? '')));
                if ($mEmail !== '' && filter_var($mEmail, FILTER_VALIDATE_EMAIL) && ! in_array($mEmail, $emails, true)) {
                    $emails[] = $mEmail;
                }
            }
        }

        return $emails;
    }

    private function sendClubEmailIfConfigured(array $profilesMap, int $clubId, string $clubName, string $subject, string $headline, string $body, ?string $actionLabel = null, ?string $actionUrl = null, ?string $deadline = null): bool
    {
        $emails = $this->collectClubExecutiveEmails($profilesMap, $clubId);
        if (empty($emails)) {
            return false;
        }
        $sentAny = false;
        foreach ($emails as $email) {
            try {
                Mail::to($email)->send(new ClubCommunicationMail(
                    clubName: $clubName,
                    mailSubject: $subject,
                    headline: $headline,
                    bodyText: $body,
                    actionLabel: $actionLabel,
                    actionUrl: $actionUrl,
                    deadline: $deadline,
                ));
                $sentAny = true;
            } catch (\Throwable) {
                // Continue to fallback recipient (e.g. Vice-President)
            }
        }

        return $sentAny;
    }

    private function notifyClubPresident(array $profilesMap, int $clubId, string $clubName, string $title, string $message, string $category = 'club_update', string $actionUrl = '/student/mon-club'): void
    {
        $emails = $this->collectClubExecutiveEmails($profilesMap, $clubId);
        foreach ($emails as $email) {
            try {
                $targetUser = User::whereRaw('LOWER(email) = ?', [$email])->first();
                if ($targetUser) {
                    $targetUser->notify(new ClubStudentNotification(
                        title: $title,
                        message: $message,
                        clubName: $clubName,
                        category: $category,
                        actionUrl: $actionUrl,
                    ));
                }
            } catch (\Throwable) {
                // Non-blocking
            }
        }
    }

    private function notifyCommunicationAgentsEvent(string $clubName, string $title, string $message, string $category = 'club_agent_alert', string $actionUrl = '/admin/clubs-communication'): void
    {
        try {
            $recipients = User::whereHas('roles', function ($q) {
                $q->whereIn('name', [
                    'communication-clubs', 'super-admin', 'super_admin',
                    'admin', 'institution-admin', 'director',
                ]);
            })->get();

            if ($recipients->isNotEmpty()) {
                Notification::send($recipients, new ClubCommunicationAgentNotification(
                    title: $title,
                    message: $message,
                    clubName: $clubName,
                    category: $category,
                    actionUrl: $actionUrl,
                ));
            }
        } catch (\Throwable) {
            // Non-blocking
        }
    }

    private function notifyCommunicationAgents(array $activity, string $clubName): void
    {
        try {
            $recipients = User::whereHas('roles', function ($q) {
                $q->whereIn('name', [
                    'communication-clubs', 'super-admin', 'super_admin',
                    'admin', 'institution-admin', 'director',
                ]);
            })->get();

            if ($recipients->isNotEmpty()) {
                Notification::send($recipients, new NewClubActivityAdminNotification(
                    activityId: (string) $activity['id'],
                    clubName: $clubName,
                    title: (string) $activity['title'],
                    estimatedBudget: (float) ($activity['estimated_budget_dh'] ?? 0),
                    eventDate: (string) ($activity['event_date'] ?? now()->format('Y-m-d')),
                ));
            }
        } catch (\Throwable) {
            // Never block activity creation if notification fails
        }
    }

    private function detectConflicts(array $activities): array
    {
        $active = array_values(array_filter(
            $activities,
            fn ($a) => ($a['status'] ?? '') !== 'rejected' && ! empty($a['event_date'])
        ));

        $conflicts = [];
        $count = count($active);

        for ($i = 0; $i < $count; $i++) {
            for ($j = $i + 1; $j < $count; $j++) {
                $a = $active[$i];
                $b = $active[$j];
                if (($a['event_date'] ?? '') === ($b['event_date'] ?? '')) {
                    $sameLoc = mb_strtolower(trim((string) ($a['location'] ?? ''))) === mb_strtolower(trim((string) ($b['location'] ?? '')))
                        && trim((string) ($a['location'] ?? '')) !== '';
                    $conflicts[] = [
                        'id' => 'cnf-'.$a['id'].'-'.$b['id'],
                        'severity' => $sameLoc ? 'high' : 'medium',
                        'type' => $sameLoc ? 'same_room' : 'same_day',
                        'date' => $a['event_date'],
                        'location' => $sameLoc ? $a['location'] : ($a['location'].' / '.$b['location']),
                        'activity_ids' => [$a['id'], $b['id']],
                        'message' => $sameLoc
                            ? "Conflit salle ({$a['location']}) le {$a['event_date']} entre « {$a['title']} » et « {$b['title']} »."
                            : "Chevauchement même jour ({$a['event_date']}) entre « {$a['title']} » ({$a['club_name']}) et « {$b['title']} » ({$b['club_name']}).",
                    ];
                }
            }
        }

        // Check exam calendar conflicts if exams table exists
        try {
            if (Schema::hasTable('exams') && Schema::hasColumn('exams', 'exam_date')) {
                $dates = array_values(array_unique(array_filter(array_column($active, 'event_date'))));
                if (! empty($dates)) {
                    $examDates = DB::table('exams')
                        ->whereIn(DB::raw('DATE(exam_date)'), $dates)
                        ->pluck(DB::raw('DATE(exam_date)'))
                        ->unique()
                        ->all();

                    foreach ($active as $a) {
                        if (in_array($a['event_date'], $examDates, true)) {
                            $conflicts[] = [
                                'id' => 'cnf-exam-'.$a['id'],
                                'severity' => 'high',
                                'type' => 'exam_period',
                                'date' => $a['event_date'],
                                'location' => $a['location'] ?? '',
                                'activity_ids' => [$a['id']],
                                'message' => "Alerte Examens : « {$a['title']} » tombe le {$a['event_date']} pendant une journée d'examens planifiés.",
                            ];
                        }
                    }
                }
            }
        } catch (\Throwable) {
            // Non-blocking
        }

        return $conflicts;
    }

    private function inferAcademicYear(?string $dateStr): string
    {
        $ts = $dateStr ? strtotime($dateStr) : false;
        $year = $ts ? (int) date('Y', $ts) : (int) date('Y');
        $month = $ts ? (int) date('m', $ts) : (int) date('m');

        return $month >= 9 ? $year.'-'.($year + 1) : ($year - 1).'-'.$year;
    }

    private function buildOverviewData(Institution $institution, ?string $academicYearFilter = null): array
    {
        $store = $this->getStore($institution);
        $budgetsMap = $store['budgets'];
        $profilesMap = $store['profiles'];
        $activities = array_values($store['activities']);
        $needsSave = false;

        // Ensure every activity has a checkin_token and a dedicated host_token (Agent d'Accueil)
        foreach ($activities as $idx => $act) {
            if (empty($act['checkin_token'])) {
                $activities[$idx]['checkin_token'] = 'evt-'.bin2hex(random_bytes(8));
                $needsSave = true;
            }
            if (empty($act['host_token'])) {
                $activities[$idx]['host_token'] = 'hst-'.bin2hex(random_bytes(10));
                $needsSave = true;
            }
        }
        if ($needsSave) {
            $store['activities'] = $activities;
            $this->saveStore($institution, $store);
        }

        $clubs = Club::withCount(['members', 'events'])->orderBy('name')->get();
        $clubsById = $clubs->keyBy('id');
        $frontendUrl = rtrim((string) (config('app.frontend_url') ?: config('app.url') ?: 'https://erp.irsale.fr'), '/');

        // Enrich activities
        $enrichedActivities = array_map(function (array $act) use ($clubsById, $profilesMap, $frontendUrl) {
            $clubId = (int) ($act['club_id'] ?? 0);
            $club = $clubsById->get($clubId);
            $prof = is_array($profilesMap[(string) $clubId] ?? null) ? $profilesMap[(string) $clubId] : [];
            $expenses = is_array($act['expenses'] ?? null) ? $act['expenses'] : [];
            $totalSpent = array_reduce($expenses, fn (float $sum, $e) => $sum + (float) ($e['amount_dh'] ?? 0), 0.0);
            $photos = is_array($act['photos'] ?? null) ? $act['photos'] : [];
            $attendees = is_array($act['attendees'] ?? null) ? $act['attendees'] : [];
            $registrations = is_array($act['registrations'] ?? null) ? $act['registrations'] : [];
            $regCount = count($registrations);
            $checkedInFromReg = count(array_filter($registrations, fn ($r) => ! empty($r['checked_in'])));
            $presentCount = count($attendees);
            $absentCount = max(0, $regCount - $checkedInFromReg);
            $attendanceRatePct = $regCount > 0 ? round(($checkedInFromReg / $regCount) * 100, 1) : ($presentCount > 0 ? 100.0 : 0.0);

            $categoryBreakdown = [
                'student' => 0,
                'professor' => 0,
                'researcher' => 0,
                'professional' => 0,
                'partner' => 0,
                'other' => 0,
            ];
            foreach ($registrations as $r) {
                $cat = (string) ($r['participant_status'] ?? 'student');
                if (! array_key_exists($cat, $categoryBreakdown)) {
                    $cat = 'other';
                }
                $categoryBreakdown[$cat]++;
            }
            if ($regCount === 0) {
                foreach ($attendees as $att) {
                    $cat = ($att['attendee_type'] ?? 'student') === 'student' ? 'student' : 'other';
                    $categoryBreakdown[$cat]++;
                }
            }

            $feedbacks = is_array($act['feedbacks'] ?? null) ? $act['feedbacks'] : [];
            $avgRating = count($feedbacks) > 0
                ? round(array_reduce($feedbacks, fn (float $s, $f) => $s + (float) ($f['rating'] ?? 0), 0.0) / count($feedbacks), 1)
                : 0.0;
            $logistics = array_merge($this->defaultLogistics(), is_array($act['logistics'] ?? null) ? $act['logistics'] : []);
            $phase2Checklist = array_merge($this->defaultPhase2Checklist(), is_array($act['phase2_checklist'] ?? null) ? $act['phase2_checklist'] : []);
            $phase3Bilan = array_merge($this->defaultPhase3Bilan(), is_array($act['phase3_bilan'] ?? null) ? $act['phase3_bilan'] : []);
            $externalGuests = is_array($act['external_guests'] ?? null) ? $act['external_guests'] : [];
            $token = (string) ($act['checkin_token'] ?? '');
            $statusStr = (string) ($act['status'] ?? 'pending');
            $isArchived = (bool) ($act['is_archived'] ?? ($statusStr === 'completed' && ! empty($phase3Bilan['archived_at'])));
            $lifecyclePhase = ($statusStr === 'completed' || $isArchived)
                ? 'apres'
                : ($statusStr === 'approved' ? 'pendant' : 'avant');

            return array_merge($act, [
                'club_name' => $club?->name ?? ($act['club_name'] ?? 'Club ENCG'),
                'club_category' => $prof['genre'] ?? ($club?->category ?? 'Associatif'),
                'club_logo_url' => $prof['logo_url'] ?? ($club?->logo_url ?? null),
                'club_slogan' => $prof['slogan'] ?? '',
                'theme' => (string) ($act['theme'] ?? ''),
                'objectives' => (string) ($act['objectives'] ?? ''),
                'supervisor_name' => (string) ($act['supervisor_name'] ?? ''),
                'target_audience' => (string) ($act['target_audience'] ?? ''),
                'duration_label' => (string) ($act['duration_label'] ?? ''),
                'expected_impact' => (string) ($act['expected_impact'] ?? ''),
                'has_sponsors' => (bool) ($act['has_sponsors'] ?? (! empty($act['sponsors']))),
                'program_schedule' => is_array($act['program_schedule'] ?? null) ? $act['program_schedule'] : [],
                'start_time' => $act['start_time'] ?? '14:00',
                'end_time' => $act['end_time'] ?? '18:00',
                'logistics' => $logistics,
                'phase2_checklist' => $phase2Checklist,
                'phase2_incidents' => (string) ($act['phase2_incidents'] ?? ''),
                'phase3_bilan' => $phase3Bilan,
                'is_archived' => $isArchived,
                'lifecycle_phase' => $lifecyclePhase,
                'status_history' => is_array($act['status_history'] ?? null) ? $act['status_history'] : [],
                'media_docs' => is_array($act['media_docs'] ?? null) ? $act['media_docs'] : [],
                'external_guests' => $externalGuests,
                'poster_url' => $act['poster_url'] ?? null,
                'poster_status' => $act['poster_status'] ?? (! empty($act['poster_url']) ? 'pending_review' : 'none'),
                'poster_feedback' => $act['poster_feedback'] ?? '',
                'checkin_token' => $token,
                'checkin_url' => $token ? $frontendUrl.'/evenement/presence/'.$token : null,
                'host_token' => (string) ($act['host_token'] ?? ''),
                'host_url' => ! empty($act['host_token']) ? $frontendUrl.'/evenement/accueil/'.$act['host_token'] : null,
                'max_capacity' => isset($act['max_capacity']) && $act['max_capacity'] !== '' ? (int) $act['max_capacity'] : null,
                'registration_deadline' => ! empty($act['registration_deadline']) ? (string) $act['registration_deadline'] : null,
                'registrations' => $registrations,
                'registrations_count' => $regCount,
                'present_count' => $presentCount,
                'absent_count' => $absentCount,
                'attendance_rate_pct' => $attendanceRatePct,
                'category_breakdown' => $categoryBreakdown,
                'attendees' => $attendees,
                'checked_in_count' => count($attendees),
                'feedbacks' => $feedbacks,
                'feedback_count' => count($feedbacks),
                'avg_rating' => $avgRating,
                'expenses' => $expenses,
                'total_spent_dh' => round($totalSpent, 2),
                'photos' => $photos,
                'photos_count' => count($photos),
                'academic_year' => ! empty($act['academic_year'])
                    ? (string) $act['academic_year']
                    : $this->inferAcademicYear((string) ($act['event_date'] ?? '')),
            ]);
        }, $activities);

        usort($enrichedActivities, fn ($a, $b) => strcmp((string) ($b['event_date'] ?? ''), (string) ($a['event_date'] ?? '')));

        $currentAcYear = $this->inferAcademicYear(now()->format('Y-m-d'));
        $availableYears = array_values(array_unique(array_merge(
            [$currentAcYear],
            array_filter(array_column($enrichedActivities, 'academic_year'))
        )));
        rsort($availableYears);

        $selectedAcYear = trim((string) ($academicYearFilter ?? ''));
        if ($selectedAcYear !== '' && strtolower($selectedAcYear) !== 'all') {
            $enrichedActivities = array_values(array_filter(
                $enrichedActivities,
                fn ($a) => ($a['academic_year'] ?? '') === $selectedAcYear
            ));
        } else {
            $selectedAcYear = 'all';
        }

        $conflicts = $this->detectConflicts($enrichedActivities);

        // Compute per-club metrics, identity, budget consumption, and activity score
        $clubStats = $clubs->map(function (Club $club) use ($budgetsMap, $profilesMap, $enrichedActivities) {
            $b = is_array($budgetsMap[(string) $club->id] ?? null) ? $budgetsMap[(string) $club->id] : [];
            $p = is_array($profilesMap[(string) $club->id] ?? null) ? $profilesMap[(string) $club->id] : [];
            $allocated = (float) ($b['allocated_budget_dh'] ?? 15000);
            $sponsoring = (float) ($b['sponsoring_dh'] ?? 0);
            $totalBudget = $allocated + $sponsoring;

            $clubActs = array_values(array_filter(
                $enrichedActivities,
                fn ($a) => (int) ($a['club_id'] ?? 0) === (int) $club->id
            ));

            $approvedOrDone = array_values(array_filter(
                $clubActs,
                fn ($a) => in_array($a['status'] ?? '', ['approved', 'completed'], true)
            ));
            $completedActs = array_values(array_filter(
                $clubActs,
                fn ($a) => ($a['status'] ?? '') === 'completed'
            ));
            $pendingActs = array_values(array_filter(
                $clubActs,
                fn ($a) => ($a['status'] ?? '') === 'pending'
            ));

            $totalParticipants = 0;
            $totalSpeakers = 0;
            $totalPhotos = 0;
            $totalSpent = 0.0;
            $ratingSum = 0.0;
            $ratingCount = 0;

            foreach ($clubActs as $a) {
                if (in_array($a['status'] ?? '', ['approved', 'completed'], true)) {
                    $totalParticipants += (int) ($a['participants_count'] ?? 0) + (int) ($a['external_guests_count'] ?? 0);
                    $speakers = is_array($a['speakers'] ?? null) ? $a['speakers'] : [];
                    $totalSpeakers += count($speakers);
                    $totalPhotos += (int) ($a['photos_count'] ?? 0);
                    $totalSpent += (float) ($a['total_spent_dh'] ?? 0);
                    foreach (is_array($a['feedbacks'] ?? null) ? $a['feedbacks'] : [] as $fb) {
                        $ratingSum += (float) ($fb['rating'] ?? 0);
                        $ratingCount++;
                    }
                }
            }

            $avgRating = $ratingCount > 0 ? round($ratingSum / $ratingCount, 1) : 0.0;

            $score = (int) round(
                count($completedActs) * 30
                + (count($approvedOrDone) - count($completedActs)) * 15
                + ($totalParticipants / 10)
                + ($totalSpeakers * 6)
                + ($totalPhotos * 2)
                + (($club->members_count ?? 0) / 5)
                + ($avgRating * 4)
            );

            $remaining = max(0, $totalBudget - $totalSpent);
            $burnPct = $totalBudget > 0 ? round(($totalSpent / $totalBudget) * 100, 1) : 0;

            return [
                'id' => $club->id,
                'name' => $club->name,
                'category' => $p['genre'] ?? ($club->category ?? 'Entrepreneuriat & Management'),
                'slogan' => $p['slogan'] ?? '',
                'description' => $p['description'] ?? ($club->description ?? ''),
                'logo_url' => $p['logo_url'] ?? ($club->logo_url ?? null),
                'stamp_url' => $p['stamp_url'] ?? null,
                'cert_theme' => array_merge([
                    'preset' => 'royal_fassi',
                    'primary_color' => '#0c2340',
                    'accent_color' => '#c59b27',
                    'border_style' => 'zellige_royal',
                    'custom_footer' => '',
                ], is_array($p['cert_theme'] ?? null) ? $p['cert_theme'] : []),
                'accent_color' => $p['accent_color'] ?? '#0c2340',
                'founded_year' => $p['founded_year'] ?? '',
                'president_name' => $p['president_name'] ?? ($club->president_name ?? 'Bureau Exécutif'),
                'president_email' => $p['president_email'] ?? '',
                'president_phone' => $p['president_phone'] ?? '',
                'vice_president_name' => $p['vice_president_name'] ?? '',
                'vice_president_email' => $p['vice_president_email'] ?? '',
                'bureau' => is_array($p['bureau'] ?? null) ? array_values($p['bureau']) : [],
                'instagram_url' => $p['instagram_url'] ?? '',
                'linkedin_url' => $p['linkedin_url'] ?? '',
                'is_active' => (bool) ($p['is_active'] ?? $club->is_active ?? true),
                'members_count' => (int) ($club->members_count ?? 0),
                'allocated_budget_dh' => $allocated,
                'sponsoring_dh' => $sponsoring,
                'total_budget_dh' => $totalBudget,
                'total_spent_dh' => round($totalSpent, 2),
                'remaining_budget_dh' => round($remaining, 2),
                'budget_usage_pct' => $burnPct,
                'budget_notes' => $b['notes'] ?? '',
                'activities_total' => count($clubActs),
                'activities_completed' => count($completedActs),
                'activities_pending' => count($pendingActs),
                'total_participants' => $totalParticipants,
                'total_speakers' => $totalSpeakers,
                'total_photos' => $totalPhotos,
                'avg_rating' => $avgRating,
                'feedback_count' => $ratingCount,
                'activity_score' => $score,
            ];
        })->sortByDesc('activity_score')->values();

        $rankedClubs = $clubStats->map(fn ($row, $idx) => array_merge($row, ['rank' => $idx + 1]))->all();
        $clubsStatsById = collect($rankedClubs)->keyBy('id');
        $enrichedActivities = array_map(function (array $act) use ($clubsStatsById) {
            $cs = $clubsStatsById->get((int) ($act['club_id'] ?? 0));

            return array_merge($act, [
                'club_total_budget_dh' => $cs['total_budget_dh'] ?? 15000,
                'club_total_spent_dh' => $cs['total_spent_dh'] ?? 0,
                'club_remaining_budget_dh' => $cs['remaining_budget_dh'] ?? 15000,
                'club_budget_usage_pct' => $cs['budget_usage_pct'] ?? 0,
            ]);
        }, $enrichedActivities);

        $kpiTotalBudget = array_reduce($rankedClubs, fn (float $s, $c) => $s + $c['total_budget_dh'], 0.0);
        $kpiTotalSpent = array_reduce($rankedClubs, fn (float $s, $c) => $s + $c['total_spent_dh'], 0.0);
        $kpiTotalParticipants = array_reduce($rankedClubs, fn (int $s, $c) => $s + $c['total_participants'], 0);
        $kpiPending = count(array_filter($enrichedActivities, fn ($a) => ($a['status'] ?? '') === 'pending'));
        $kpiCompleted = count(array_filter($enrichedActivities, fn ($a) => ($a['status'] ?? '') === 'completed'));
        $kpiPostersPending = count(array_filter($enrichedActivities, fn ($a) => ($a['poster_status'] ?? '') === 'pending_review'));

        $applications = array_values($store['applications']);
        $sponsors = array_values($store['sponsors']);
        $awardVotes = is_array($store['award_votes'] ?? null) ? $store['award_votes'] : [];
        $votesByClub = [];
        foreach ($awardVotes as $v) {
            $cid = (int) ($v['club_id'] ?? 0);
            if ($cid > 0) {
                $votesByClub[$cid] = ($votesByClub[$cid] ?? 0) + 1;
            }
        }
        $maxActScore = max(1, ...array_map(fn ($c) => (int) ($c['activity_score'] ?? 0), $rankedClubs ?: [['activity_score' => 1]]));
        $maxVotes = max(1, ...array_values($votesByClub ?: [1]));

        $rankedClubs = array_map(function (array $c) use ($votesByClub, $maxActScore, $maxVotes) {
            $votes = (int) ($votesByClub[$c['id']] ?? 0);
            $awardScore = round((($c['activity_score'] / $maxActScore) * 60) + (($votes / $maxVotes) * 40), 1);

            return array_merge($c, [
                'award_votes' => $votes,
                'award_score' => $awardScore,
            ]);
        }, $rankedClubs);

        $todayStr = now()->format('Y-m-d');
        $equipment = array_values(array_map(function (array $eq) use ($todayStr) {
            $isOverdue = ($eq['status'] ?? 'available') === 'loaned'
                && ! empty($eq['due_date'])
                && strcmp((string) $eq['due_date'], $todayStr) < 0;

            return array_merge($eq, ['is_overdue' => $isOverdue]);
        }, $store['equipment']));
        $overdueEquipmentCount = count(array_filter($equipment, fn ($e) => ! empty($e['is_overdue'])));

        $threads = array_values(array_map(function (array $t) use ($frontendUrl) {
            $tok = (string) ($t['reply_token'] ?? '');

            return array_merge($t, [
                'reply_url' => $tok ? $frontendUrl.'/clubs-encg/message/'.$tok : null,
            ]);
        }, $store['threads']));
        $kpiPendingApps = count(array_filter($applications, fn ($a) => ($a['status'] ?? 'pending') === 'pending'));
        $kpiRepliedThreads = count(array_filter($threads, fn ($t) => ($t['status'] ?? '') === 'replied'));
        $creationRequests = array_values($store['creation_requests']);
        $kpiPendingCreations = count(array_filter($creationRequests, fn ($r) => ($r['status'] ?? 'pending') === 'pending'));
        $passationRequests = array_values($store['passation_requests']);
        $kpiPendingPassations = count(array_filter($passationRequests, fn ($r) => ($r['status'] ?? 'pending') === 'pending'));

        $campusRooms = [];
        try {
            if (Schema::hasTable('rooms')) {
                $campusRooms = DB::table('rooms')
                    ->orderByRaw("CASE WHEN type = 'amphitheater' THEN 0 ELSE 1 END")
                    ->orderBy('name')
                    ->get(['id', 'name', 'type', 'capacity'])
                    ->map(fn ($r) => [
                        'id' => (int) $r->id,
                        'name' => (string) $r->name,
                        'type' => (string) ($r->type ?? 'classroom'),
                        'capacity' => (int) ($r->capacity ?? 0),
                    ])
                    ->values()
                    ->all();
            }
        } catch (\Throwable) {
            $campusRooms = [];
        }

        $annualPrograms = array_values(is_array($store['annual_programs'] ?? null) ? $store['annual_programs'] : []);
        $kpiPendingAnnualPrograms = count(array_filter($annualPrograms, fn ($ap) => ($ap['status'] ?? 'pending') === 'pending'));

        return [
            'kpis' => [
                'active_clubs' => count(array_filter($rankedClubs, fn ($c) => $c['is_active'])),
                'total_clubs' => count($rankedClubs),
                'total_activities' => count($enrichedActivities),
                'pending_requests' => $kpiPending,
                'completed_activities' => $kpiCompleted,
                'archived_activities' => count(array_filter($enrichedActivities, fn ($a) => ! empty($a['is_archived']) || ($a['status'] ?? '') === 'completed')),
                'total_participants' => $kpiTotalParticipants,
                'total_budget_dh' => round($kpiTotalBudget, 2),
                'total_spent_dh' => round($kpiTotalSpent, 2),
                'remaining_budget_dh' => round(max(0, $kpiTotalBudget - $kpiTotalSpent), 2),
                'conflicts_count' => count($conflicts),
                'posters_pending_count' => $kpiPostersPending,
                'pending_applications_count' => $kpiPendingApps,
                'sponsors_count' => count($sponsors),
                'threads_count' => count($threads),
                'replied_threads_count' => $kpiRepliedThreads,
                'equipment_count' => count($equipment),
                'overdue_equipment_count' => $overdueEquipmentCount,
                'total_award_votes' => count($awardVotes),
                'pending_creation_requests_count' => $kpiPendingCreations,
                'pending_passation_requests_count' => $kpiPendingPassations,
                'pending_annual_programs_count' => $kpiPendingAnnualPrograms,
            ],
            'clubs' => $rankedClubs,
            'activities' => $enrichedActivities,
            'conflicts' => $conflicts,
            'applications' => $applications,
            'sponsors' => $sponsors,
            'threads' => $threads,
            'equipment' => $equipment,
            'creation_requests' => $creationRequests,
            'passation_requests' => $passationRequests,
            'annual_programs' => $annualPrograms,
            'campus_rooms' => $campusRooms,
            'selected_academic_year' => $selectedAcYear,
            'available_years' => $availableYears,
        ];
    }

    /**
     * Full overview for the Agent Communication & Vie Associative Hub.
     */
    public function overview(Request $request): JsonResponse
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $academicYear = $request->query('academic_year');

        return response()->json([
            'success' => true,
            'data' => $this->buildOverviewData($institution, is_string($academicYear) ? $academicYear : null),
        ]);
    }

    /**
     * Create a new club with full identity (name, genre, slogan, description, bureau).
     */
    public function storeClub(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'request_type' => 'nullable|in:creation,renewal',
            'club_id' => 'nullable|integer',
            'name' => 'required|string|max:160',
            'domiciled_at_encgf' => 'nullable|boolean',
            'genre' => 'required|string|max:100',
            'slogan' => 'nullable|string|max:200',
            'description' => 'nullable|string|max:2500',
            'creation_date' => 'nullable|date',
            'president_name' => 'nullable|string|max:140',
            'president_cin' => 'nullable|string|max:40',
            'president_email' => 'nullable|email|max:140',
            'president_phone' => 'nullable|string|max:40',
            'instagram_url' => 'nullable|string|max:255',
            'linkedin_url' => 'nullable|string|max:255',
            'founded_year' => 'nullable|string|max:10',
            'accent_color' => 'nullable|string|max:20',
            'allocated_budget_dh' => 'nullable|numeric|min:0|max:5000000',
            'cin_copy' => 'nullable|file|mimes:pdf,jpg,jpeg,png,webp|max:10240',
            'members_list_file' => 'nullable|file|mimes:pdf,doc,docx,xls,xlsx|max:10240',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $isRenewal = ($validated['request_type'] ?? 'creation') === 'renewal';

        $cinCopyUrl = null;
        if ($request->hasFile('cin_copy')) {
            $cinCopyUrl = '/storage/'.$request->file('cin_copy')->store('clubs/creation-docs', 'public');
        }
        $membersListUrl = null;
        if ($request->hasFile('members_list_file')) {
            $membersListUrl = '/storage/'.$request->file('members_list_file')->store('clubs/creation-docs', 'public');
        }

        $club = null;
        if ($isRenewal && ! empty($validated['club_id'])) {
            $club = Club::find((int) $validated['club_id']);
        }
        if ($club) {
            $club->name = trim($validated['name']);
            if (! empty($validated['description'])) {
                $club->description = trim((string) $validated['description']);
            }
            if (Schema::hasColumn('clubs', 'category')) {
                $club->category = trim($validated['genre']);
            }
            if (Schema::hasColumn('clubs', 'president_name') && ! empty($validated['president_name'])) {
                $club->president_name = trim($validated['president_name']);
            }
            if (Schema::hasColumn('clubs', 'is_active')) {
                $club->is_active = true;
            }
            $club->save();
        } else {
            $attrs = [
                'institution_id' => $institution->id,
                'name' => trim($validated['name']),
                'description' => trim((string) ($validated['description'] ?? '')),
            ];
            if (Schema::hasColumn('clubs', 'category')) {
                $attrs['category'] = trim($validated['genre']);
            }
            if (Schema::hasColumn('clubs', 'president_name') && ! empty($validated['president_name'])) {
                $attrs['president_name'] = trim($validated['president_name']);
            }
            if (Schema::hasColumn('clubs', 'is_active')) {
                $attrs['is_active'] = true;
            }
            $club = Club::create($attrs);
        }

        $store = $this->getStore($institution);
        $existingProfile = is_array($store['profiles'][(string) $club->id] ?? null)
            ? $store['profiles'][(string) $club->id]
            : [];
        $creationDate = trim((string) ($validated['creation_date'] ?? ($existingProfile['creation_date'] ?? date('Y-m-d'))));
        $store['profiles'][(string) $club->id] = array_merge($existingProfile, [
            'genre' => trim($validated['genre']),
            'slogan' => trim((string) ($validated['slogan'] ?? ($existingProfile['slogan'] ?? ''))),
            'description' => trim((string) ($validated['description'] ?? ($existingProfile['description'] ?? ''))),
            'domiciled_at_encgf' => $request->has('domiciled_at_encgf') ? (bool) $request->boolean('domiciled_at_encgf') : (bool) ($existingProfile['domiciled_at_encgf'] ?? true),
            'creation_date' => $creationDate,
            'president_name' => trim((string) ($validated['president_name'] ?? ($existingProfile['president_name'] ?? 'Bureau Exécutif'))),
            'president_cin' => strtoupper(trim((string) ($validated['president_cin'] ?? ($existingProfile['president_cin'] ?? '')))),
            'president_email' => trim((string) ($validated['president_email'] ?? ($existingProfile['president_email'] ?? ''))),
            'president_phone' => trim((string) ($validated['president_phone'] ?? ($existingProfile['president_phone'] ?? ''))),
            'cin_copy_url' => $cinCopyUrl ?? ($existingProfile['cin_copy_url'] ?? null),
            'members_list_url' => $membersListUrl ?? ($existingProfile['members_list_url'] ?? null),
            'instagram_url' => trim((string) ($validated['instagram_url'] ?? ($existingProfile['instagram_url'] ?? ''))),
            'linkedin_url' => trim((string) ($validated['linkedin_url'] ?? ($existingProfile['linkedin_url'] ?? ''))),
            'founded_year' => trim((string) ($validated['founded_year'] ?? ($creationDate ? substr($creationDate, 0, 4) : date('Y')))),
            'accent_color' => trim((string) ($validated['accent_color'] ?? ($existingProfile['accent_color'] ?? '#0c2340'))),
            'renewed_for_year' => '2026/2027',
            'is_active' => true,
            'updated_at' => now()->toIso8601String(),
        ]);
        if (isset($validated['allocated_budget_dh'])) {
            $store['budgets'][(string) $club->id] = [
                'allocated_budget_dh' => round((float) $validated['allocated_budget_dh'], 2),
                'sponsoring_dh' => (float) ($store['budgets'][(string) $club->id]['sponsoring_dh'] ?? 0),
                'notes' => $isRenewal ? 'Renouvellement 2026/2027' : '',
                'updated_at' => now()->toIso8601String(),
            ];
        }
        $this->saveStore($institution, $store);

        return response()->json([
            'success' => true,
            'message' => $isRenewal ? 'Club renouvelé pour 2026/2027 avec succès.' : 'Club créé avec succès.',
            'data' => ['id' => $club->id, 'name' => $club->name],
        ], 201);
    }

    /**
     * Update a club's identity/branding space (name, genre, slogan, description, bureau, socials).
     */
    public function updateClubProfile(Request $request, int $clubId): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'sometimes|string|max:160',
            'genre' => 'sometimes|string|max:100',
            'slogan' => 'nullable|string|max:200',
            'description' => 'nullable|string|max:2000',
            'president_name' => 'nullable|string|max:140',
            'president_email' => 'nullable|string|max:140',
            'president_phone' => 'nullable|string|max:40',
            'instagram_url' => 'nullable|string|max:255',
            'linkedin_url' => 'nullable|string|max:255',
            'founded_year' => 'nullable|string|max:10',
            'accent_color' => 'nullable|string|max:20',
            'is_active' => 'sometimes|boolean',
        ]);

        $club = Club::findOrFail($clubId);
        if (! empty($validated['name'])) {
            $club->name = trim($validated['name']);
        }
        if (array_key_exists('description', $validated)) {
            $club->description = trim((string) ($validated['description'] ?? ''));
        }
        if (Schema::hasColumn('clubs', 'category') && ! empty($validated['genre'])) {
            $club->category = trim($validated['genre']);
        }
        if (Schema::hasColumn('clubs', 'president_name') && array_key_exists('president_name', $validated)) {
            $club->president_name = trim((string) ($validated['president_name'] ?? ''));
        }
        if (Schema::hasColumn('clubs', 'is_active') && array_key_exists('is_active', $validated)) {
            $club->is_active = (bool) $validated['is_active'];
        }
        $club->save();

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $existing = is_array($store['profiles'][(string) $clubId] ?? null) ? $store['profiles'][(string) $clubId] : [];
        $store['profiles'][(string) $clubId] = array_merge($existing, $validated, [
            'updated_at' => now()->toIso8601String(),
        ]);
        $this->saveStore($institution, $store);

        return response()->json([
            'success' => true,
            'message' => 'Identité du club mise à jour.',
            'data' => $store['profiles'][(string) $clubId],
        ]);
    }

    /**
     * Upload a club's official logo image.
     */
    public function uploadClubLogo(Request $request, int $clubId): JsonResponse
    {
        $request->validate([
            'logo' => 'required|image|mimes:jpeg,jpg,png,webp|max:3072',
        ]);

        $club = Club::findOrFail($clubId);
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);

        $file = $request->file('logo');
        $ext = strtolower($file->getClientOriginalExtension() ?: 'png');
        $path = "clubs/logos/{$clubId}/".Str::uuid().'.'.$ext;
        Storage::disk('public')->put($path, file_get_contents($file->getRealPath()));
        $url = '/storage/'.$path;

        $existing = is_array($store['profiles'][(string) $clubId] ?? null) ? $store['profiles'][(string) $clubId] : [];
        if (! empty($existing['logo_path'])) {
            Storage::disk('public')->delete($existing['logo_path']);
        }
        $store['profiles'][(string) $clubId] = array_merge($existing, [
            'logo_path' => $path,
            'logo_url' => $url,
            'updated_at' => now()->toIso8601String(),
        ]);
        $this->saveStore($institution, $store);

        if (Schema::hasColumn('clubs', 'logo_url')) {
            $club->logo_url = $url;
            $club->save();
        }

        return response()->json([
            'success' => true,
            'message' => 'Logo du club enregistré.',
            'data' => ['logo_url' => $url],
        ], 201);
    }

    private function syncActivityRoomBooking(array &$activity, ?User $actor, string $clubName): void
    {
        try {
            $location = trim((string) ($activity['location'] ?? ''));
            if ($location === '' || str_starts_with(mb_strtolower($location), 'externe')) {
                return;
            }
            $room = Room::whereRaw('LOWER(name) = ?', [mb_strtolower($location)])->first();
            if (! $room) {
                return;
            }
            $date = trim((string) ($activity['event_date'] ?? now()->format('Y-m-d')));
            $startStr = trim((string) ($activity['start_time'] ?? '14:00')) ?: '14:00';
            $endStr = trim((string) ($activity['end_time'] ?? '18:00')) ?: '18:00';
            $startDt = Carbon::parse("{$date} {$startStr}");
            $endDt = Carbon::parse("{$date} {$endStr}");
            if ($endDt->lessThanOrEqualTo($startDt)) {
                $endDt = $startDt->copy()->addHours(2);
            }
            $mappedStatus = match ($activity['status'] ?? 'pending') {
                'approved', 'completed' => 'approved',
                'rejected' => 'rejected',
                default => 'pending',
            };
            $purpose = "[CLUB] {$clubName} — ".($activity['title'] ?? 'Événement');
            $existingId = (int) ($activity['room_booking_id'] ?? 0);
            $booking = $existingId > 0 ? RoomBooking::find($existingId) : null;

            if ($booking) {
                $booking->update([
                    'room_id' => $room->id,
                    'room_name' => $room->name,
                    'purpose' => $purpose,
                    'start_time' => $startDt,
                    'end_time' => $endDt,
                    'status' => $mappedStatus,
                ]);
            } else {
                $bookedBy = $actor?->id ?? User::first()?->id;
                if (! $bookedBy) {
                    return;
                }
                $booking = RoomBooking::create([
                    'room_id' => $room->id,
                    'room_name' => $room->name,
                    'booked_by' => $bookedBy,
                    'purpose' => $purpose,
                    'start_time' => $startDt,
                    'end_time' => $endDt,
                    'status' => $mappedStatus,
                ]);
                $activity['room_booking_id'] = $booking->id;
            }
        } catch (\Throwable) {
            // Never block activity save if room booking sync fails
        }
    }

    /**
     * Create a new club activity / event request.
     */
    public function storeActivity(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'club_id' => 'required|integer|exists:clubs,id',
            'title' => 'required|string|max:200',
            'theme' => 'nullable|string|max:250',
            'objectives' => 'nullable|string|max:1500',
            'supervisor_name' => 'nullable|string|max:160',
            'target_audience' => 'nullable|string|max:200',
            'duration_label' => 'nullable|string|max:80',
            'expected_impact' => 'nullable|string|max:1000',
            'has_sponsors' => 'nullable|boolean',
            'program_schedule' => 'nullable|array|max:30',
            'type' => 'required|string|max:60',
            'event_date' => 'required|date',
            'start_time' => 'nullable|string|max:10',
            'end_time' => 'nullable|string|max:10',
            'location' => 'required|string|max:160',
            'description' => 'nullable|string|max:2000',
            'estimated_budget_dh' => 'nullable|numeric|min:0|max:2000000',
            'expected_participants' => 'nullable|integer|min:0|max:10000',
            'max_capacity' => 'nullable|integer|min:1|max:10000',
            'registration_deadline' => 'nullable|date',
            'participants_count' => 'nullable|integer|min:0|max:10000',
            'external_guests_count' => 'nullable|integer|min:0|max:5000',
            'speakers' => 'nullable|array|max:30',
            'speakers.*.name' => 'required_with:speakers|string|max:120',
            'speakers.*.role' => 'nullable|string|max:140',
            'speakers.*.organization' => 'nullable|string|max:140',
            'speakers.*.country' => 'nullable|string|max:80',
            'speakers.*.affiliation' => 'nullable|string|max:160',
            'speakers.*.bio' => 'nullable|string|max:600',
            'speakers.*.talk_title' => 'nullable|string|max:200',
            'sponsors' => 'nullable|string|max:500',
            'logistics' => 'nullable|array',
            'external_guests' => 'nullable|array|max:100',
            'external_guests.*.full_name' => 'required_with:external_guests|string|max:120',
            'external_guests.*.cin' => 'nullable|string|max:30',
            'external_guests.*.organization' => 'nullable|string|max:140',
            'external_guests.*.vehicle_plate' => 'nullable|string|max:40',
            'status' => 'sometimes|in:draft,pending,under_review,changes_requested,approved,completed,rejected,cancelled',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $club = Club::findOrFail($validated['club_id']);
        $store = $this->getStore($institution);

        $isManager = $request->user()?->hasAnyRole([
            'communication-clubs', 'super-admin', 'super_admin', 'admin', 'institution-admin', 'institution_admin', 'director',
        ]) ?? false;

        if (! $isManager) {
            $access = $this->resolveClubBureauAccess($institution, $request->user());
            if (! $access || ! in_array($access['role'], ['president', 'vice_president'], true) || (int) $access['club_id'] !== (int) $validated['club_id']) {
                return response()->json([
                    'success' => false,
                    'message' => 'Accès refusé : seul le Président ou Vice-Président de ce club peut soumettre une activité.',
                ], 403);
            }
        }

        $activity = [
            'id' => 'act-'.bin2hex(random_bytes(6)),
            'checkin_token' => 'evt-'.bin2hex(random_bytes(8)),
            'host_token' => 'hst-'.bin2hex(random_bytes(10)),
            'club_id' => $club->id,
            'club_name' => $club->name,
            'title' => trim($validated['title']),
            'theme' => trim((string) ($validated['theme'] ?? '')),
            'objectives' => trim((string) ($validated['objectives'] ?? '')),
            'supervisor_name' => trim((string) ($validated['supervisor_name'] ?? '')),
            'target_audience' => trim((string) ($validated['target_audience'] ?? '')),
            'duration_label' => trim((string) ($validated['duration_label'] ?? '')),
            'expected_impact' => trim((string) ($validated['expected_impact'] ?? '')),
            'has_sponsors' => (bool) ($validated['has_sponsors'] ?? (! empty($validated['sponsors']))),
            'program_schedule' => array_values($validated['program_schedule'] ?? []),
            'type' => trim($validated['type']),
            'event_date' => $validated['event_date'],
            'start_time' => trim((string) ($validated['start_time'] ?? '14:00')),
            'end_time' => trim((string) ($validated['end_time'] ?? '18:00')),
            'location' => trim($validated['location']),
            'description' => trim((string) ($validated['description'] ?? '')),
            'estimated_budget_dh' => (float) ($validated['estimated_budget_dh'] ?? 0),
            'expected_participants' => (int) ($validated['expected_participants'] ?? 0),
            'max_capacity' => isset($validated['max_capacity']) ? (int) $validated['max_capacity'] : null,
            'registration_deadline' => ! empty($validated['registration_deadline']) ? (string) $validated['registration_deadline'] : null,
            'registrations' => [],
            'participants_count' => (int) ($validated['participants_count'] ?? 0),
            'external_guests_count' => (int) ($validated['external_guests_count'] ?? 0),
            'speakers' => array_values($validated['speakers'] ?? []),
            'sponsors' => trim((string) ($validated['sponsors'] ?? '')),
            'logistics' => array_merge($this->defaultLogistics(), is_array($validated['logistics'] ?? null) ? $validated['logistics'] : []),
            'phase2_checklist' => $this->defaultPhase2Checklist(),
            'phase2_incidents' => '',
            'phase3_bilan' => $this->defaultPhase3Bilan(),
            'is_archived' => false,
            'status_history' => [
                [
                    'status' => $isManager
                ? ($validated['status'] ?? 'approved')
                : (($validated['status'] ?? '') === 'draft' ? 'draft' : 'pending'),
                    'label' => $isManager ? 'Créée & Approuvée par Agent Communication' : 'Demande soumise par le Club',
                    'by' => $request->user()?->name ?? 'Club ENCG',
                    'at' => now()->toIso8601String(),
                    'note' => '',
                ],
            ],
            'media_docs' => [],
            'external_guests' => array_values($validated['external_guests'] ?? []),
            'poster_url' => null,
            'poster_status' => 'none',
            'poster_feedback' => '',
            'attendees' => [],
            'status' => $isManager
                ? ($validated['status'] ?? 'approved')
                : (($validated['status'] ?? '') === 'draft' ? 'draft' : 'pending'),
            'admin_note' => '',
            'expenses' => [],
            'photos' => [],
            'submitted_by' => $request->user()?->name ?? 'Club ENCG',
            'created_at' => now()->toIso8601String(),
            'updated_at' => now()->toIso8601String(),
        ];

        $this->syncActivityRoomBooking($activity, $request->user(), $club->name);

        array_unshift($store['activities'], $activity);
        $this->saveStore($institution, $store);

        if ($activity['status'] === 'pending') {
            $this->notifyCommunicationAgents($activity, $club->name);
        }

        return response()->json([
            'success' => true,
            'message' => $activity['status'] === 'pending'
                ? 'Demande d’activité transmise à l’Agent Communication pour validation.'
                : 'Activité enregistrée avec succès.',
            'data' => $activity,
        ], 201);
    }

    /**
     * Update an activity: approve/reject/complete, logistics, security guests, speakers, sponsors.
     */
    public function updateActivity(Request $request, string $activityId, bool $allowManagerFields = true): JsonResponse
    {
        $isManager = $allowManagerFields && ($request->user()?->hasAnyRole([
            'communication-clubs', 'super-admin', 'super_admin', 'admin', 'institution-admin', 'institution_admin', 'director',
        ]) ?? false);

        $validated = $request->validate([
            'status' => 'sometimes|in:draft,pending,under_review,changes_requested,approved,completed,rejected,cancelled',
            'theme' => 'sometimes|nullable|string|max:250',
            'description' => 'sometimes|nullable|string|max:2000',
            'objectives' => 'sometimes|nullable|string|max:1500',
            'supervisor_name' => 'sometimes|nullable|string|max:160',
            'target_audience' => 'sometimes|nullable|string|max:200',
            'duration_label' => 'sometimes|nullable|string|max:80',
            'expected_impact' => 'sometimes|nullable|string|max:1000',
            'has_sponsors' => 'sometimes|boolean',
            'max_capacity' => 'sometimes|nullable|integer|min:1|max:10000',
            'registration_deadline' => 'sometimes|nullable|date',
            'program_schedule' => 'sometimes|array|max:30',
            'participants_count' => 'sometimes|integer|min:0|max:10000',
            'external_guests_count' => 'sometimes|integer|min:0|max:5000',
            'estimated_budget_dh' => 'sometimes|numeric|min:0|max:2000000',
            'speakers' => 'sometimes|array|max:30',
            'speakers.*.name' => 'required_with:speakers|string|max:120',
            'speakers.*.role' => 'nullable|string|max:140',
            'speakers.*.organization' => 'nullable|string|max:140',
            'speakers.*.country' => 'nullable|string|max:80',
            'speakers.*.affiliation' => 'nullable|string|max:160',
            'speakers.*.bio' => 'nullable|string|max:600',
            'speakers.*.talk_title' => 'nullable|string|max:200',
            'sponsors' => 'sometimes|nullable|string|max:500',
            'admin_note' => 'sometimes|nullable|string|max:1000',
            'location' => 'sometimes|string|max:160',
            'event_date' => 'sometimes|date',
            'start_time' => 'sometimes|string|max:10',
            'end_time' => 'sometimes|string|max:10',
            'logistics' => 'sometimes|array',
            'phase2_checklist' => 'sometimes|array',
            'phase2_incidents' => 'sometimes|nullable|string|max:2000',
            'phase3_bilan' => 'sometimes|array',
            'is_archived' => 'sometimes|boolean',
            'external_guests' => 'sometimes|array|max:100',
            'external_guests.*.full_name' => 'required_with:external_guests|string|max:120',
            'external_guests.*.cin' => 'nullable|string|max:30',
            'external_guests.*.organization' => 'nullable|string|max:140',
            'external_guests.*.vehicle_plate' => 'nullable|string|max:40',
        ]);

        if (! $isManager) {
            unset($validated['status'], $validated['admin_note'], $validated['is_archived']);
        }

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $updated = null;
        $reSubmittedByClub = false;

        foreach ($store['activities'] as &$act) {
            if ((string) ($act['id'] ?? '') === $activityId) {
                $wasChangesRequested = ($act['status'] ?? '') === 'changes_requested';
                foreach ($validated as $k => $v) {
                    if ($k === 'logistics' && is_array($v)) {
                        $act['logistics'] = array_merge($this->defaultLogistics(), is_array($act['logistics'] ?? null) ? $act['logistics'] : [], $v);
                    } elseif ($k === 'phase2_checklist' && is_array($v)) {
                        $act['phase2_checklist'] = array_merge($this->defaultPhase2Checklist(), is_array($act['phase2_checklist'] ?? null) ? $act['phase2_checklist'] : [], $v);
                    } elseif ($k === 'phase3_bilan' && is_array($v)) {
                        $act['phase3_bilan'] = array_merge($this->defaultPhase3Bilan(), is_array($act['phase3_bilan'] ?? null) ? $act['phase3_bilan'] : [], $v);
                    } else {
                        $act[$k] = $v;
                    }
                }
                if (! empty($act['is_archived']) && empty($act['phase3_bilan']['archived_at'])) {
                    $act['phase3_bilan'] = array_merge($this->defaultPhase3Bilan(), is_array($act['phase3_bilan'] ?? null) ? $act['phase3_bilan'] : [], [
                        'archived_at' => now()->toIso8601String(),
                    ]);
                    $act['status'] = 'completed';
                }
                if (isset($validated['status']) || ! empty($validated['is_archived'])) {
                    $hist = is_array($act['status_history'] ?? null) ? $act['status_history'] : [];
                    $newSt = (string) ($act['status'] ?? 'pending');
                    $histLabels = [
                        'draft' => 'Enregistrée en brouillon',
                        'pending' => 'Soumise pour validation',
                        'under_review' => 'En cours d’examen',
                        'changes_requested' => 'Complément demandé',
                        'approved' => 'Approuvée & Autorisée ✓',
                        'completed' => ! empty($act['is_archived']) ? 'Clôturée & Archivée ✓' : 'Clôturée (Réalisée)',
                        'rejected' => 'Refusée ✕',
                        'cancelled' => 'Annulée',
                    ];
                    $hist[] = [
                        'status' => $newSt,
                        'label' => $histLabels[$newSt] ?? $newSt,
                        'by' => $request->user()?->name ?? 'Agent Communication',
                        'at' => now()->toIso8601String(),
                        'note' => trim((string) ($validated['admin_note'] ?? '')),
                    ];
                    $act['status_history'] = $hist;
                } elseif (! $isManager && $wasChangesRequested) {
                    // Retour automatique à l'Agent Communication après dépôt des compléments
                    $act['status'] = 'pending';
                    $hist = is_array($act['status_history'] ?? null) ? $act['status_history'] : [];
                    $hist[] = [
                        'status' => 'pending',
                        'label' => 'Compléments déposés par le Club ✓',
                        'by' => $request->user()?->name ?? 'Président du Club',
                        'at' => now()->toIso8601String(),
                        'note' => 'Dossier complété et renvoyé automatiquement pour validation.',
                    ];
                    $act['status_history'] = $hist;
                    $reSubmittedByClub = true;
                }
                $act['updated_at'] = now()->toIso8601String();
                $this->syncActivityRoomBooking($act, $request->user(), (string) ($act['club_name'] ?? 'Club ENCG'));
                $updated = $act;
                break;
            }
        }
        unset($act);

        if (! $updated) {
            return response()->json(['success' => false, 'message' => 'Activité introuvable.'], 404);
        }

        $this->saveStore($institution, $store);

        if (isset($validated['status'])) {
            $statusLabels = [
                'draft' => 'Brouillon enregistré',
                'approved' => 'Activité approuvée ✓',
                'under_review' => 'Activité en cours d’examen',
                'changes_requested' => 'Complément demandé sur votre activité',
                'completed' => 'Activité clôturée (Réalisée)',
                'rejected' => 'Demande d’activité refusée',
                'cancelled' => 'Activité annulée',
                'pending' => 'Activité en attente',
            ];
            $labelStr = $statusLabels[$validated['status']] ?? 'Mise à jour activité';
            $this->notifyClubPresident(
                $store['profiles'],
                (int) ($updated['club_id'] ?? 0),
                (string) ($updated['club_name'] ?? 'Votre Club'),
                $labelStr,
                "L'événement « {$updated['title']} » est passé au statut : {$labelStr}.",
                'club_activity_status'
            );

            // Email officiel Resend au Président (+ copie Vice-Président)
            $prof = is_array($store['profiles'][(string) ($updated['club_id'] ?? 0)] ?? null)
                ? $store['profiles'][(string) ($updated['club_id'] ?? 0)]
                : [];
            $emails = array_values(array_unique(array_filter([
                trim((string) ($prof['president_email'] ?? '')),
                trim((string) ($prof['vice_president_email'] ?? '')),
            ])));
            if (! empty($emails) && in_array($validated['status'], ['approved', 'changes_requested', 'rejected', 'completed'], true)) {
                try {
                    $frontendUrl = rtrim((string) (config('app.frontend_url') ?: 'https://erp.irsale.fr'), '/');
                    Mail::to($emails)->send(new ClubActivityDecisionMail(
                        (string) ($updated['club_name'] ?? 'Club ENCG Fès'),
                        (string) ($updated['title'] ?? 'Activité'),
                        (string) $validated['status'],
                        $labelStr,
                        (string) ($updated['admin_note'] ?? ''),
                        $frontendUrl.'/student/mon-club'
                    ));
                } catch (\Throwable) {
                    // Non-blocking email delivery
                }
            }
        }

        if ($reSubmittedByClub) {
            $this->notifyCommunicationAgentsEvent(
                (string) ($updated['club_name'] ?? 'Club ENCG'),
                "Compléments déposés : {$updated['title']}",
                "Le bureau de « {$updated['club_name']} » a complété sa fiche pour « {$updated['title']} ». Le dossier est prêt pour re-validation.",
                'club_activity_resubmitted'
            );
        }

        return response()->json([
            'success' => true,
            'message' => $reSubmittedByClub
                ? 'Compléments enregistrés ! Votre demande a été renvoyée automatiquement à l’Agent Communication.'
                : 'Activité mise à jour.',
            'data' => $updated,
        ]);
    }

    /**
     * Upload an event poster for graphic charter validation.
     */
    public function uploadPoster(Request $request, string $activityId): JsonResponse
    {
        $request->validate([
            'poster' => 'required|image|mimes:jpeg,jpg,png,webp|max:6144',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $updated = null;

        foreach ($store['activities'] as &$act) {
            if ((string) ($act['id'] ?? '') === $activityId) {
                $file = $request->file('poster');
                $ext = strtolower($file->getClientOriginalExtension() ?: 'png');
                $path = "clubs/posters/{$activityId}/".Str::uuid().'.'.$ext;
                Storage::disk('public')->put($path, file_get_contents($file->getRealPath()));

                if (! empty($act['poster_path'])) {
                    Storage::disk('public')->delete($act['poster_path']);
                }

                $act['poster_path'] = $path;
                $act['poster_url'] = '/storage/'.$path;
                $act['poster_status'] = 'pending_review';
                $act['poster_feedback'] = '';
                $act['updated_at'] = now()->toIso8601String();
                $this->syncActivityRoomBooking($act, $request->user(), (string) ($act['club_name'] ?? 'Club ENCG'));
                $updated = $act;
                break;
            }
        }
        unset($act);

        if (! $updated) {
            return response()->json(['success' => false, 'message' => 'Activité introuvable.'], 404);
        }

        $this->saveStore($institution, $store);

        // Notify Agent Communication that a new poster is waiting for graphic charter review
        $this->notifyCommunicationAgentsEvent(
            (string) ($updated['club_name'] ?? 'Club ENCG'),
            'Nouvelle affiche à valider 🎨',
            "Le club « {$updated['club_name']} » a soumis l'affiche de « {$updated['title']} » pour validation de la charte ENCG Fès.",
            'club_poster_submitted'
        );

        return response()->json([
            'success' => true,
            'message' => 'Affiche soumise pour validation de la charte graphique.',
            'data' => [
                'poster_url' => $updated['poster_url'],
                'poster_status' => $updated['poster_status'],
            ],
        ], 201);
    }

    /**
     * Agent Communication approves or requests edits on an event poster.
     */
    public function reviewPoster(Request $request, string $activityId): JsonResponse
    {
        $validated = $request->validate([
            'poster_status' => 'required|in:approved,changes_requested',
            'poster_feedback' => 'nullable|string|max:600',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $updated = null;

        foreach ($store['activities'] as &$act) {
            if ((string) ($act['id'] ?? '') === $activityId) {
                $act['poster_status'] = $validated['poster_status'];
                $act['poster_feedback'] = trim((string) ($validated['poster_feedback'] ?? ''));
                $act['poster_reviewed_by'] = $request->user()?->name ?? 'Agent Communication';
                $act['poster_reviewed_at'] = now()->toIso8601String();
                $act['updated_at'] = now()->toIso8601String();
                $this->syncActivityRoomBooking($act, $request->user(), (string) ($act['club_name'] ?? 'Club ENCG'));
                $updated = $act;
                break;
            }
        }
        unset($act);

        if (! $updated) {
            return response()->json(['success' => false, 'message' => 'Activité introuvable.'], 404);
        }

        $this->saveStore($institution, $store);

        // Notify club president by email (Resend Mailable) + in-app bell notification
        $this->notifyClubPresident(
            $store['profiles'],
            (int) ($updated['club_id'] ?? 0),
            (string) ($updated['club_name'] ?? 'Club ENCG'),
            $validated['poster_status'] === 'approved' ? 'Affiche Validée ✓' : 'Correction Affiche demandée',
            $validated['poster_status'] === 'approved'
                ? "Votre affiche pour « {$updated['title']} » est conforme à la charte ENCG Fès."
                : "Corrections demandées sur l'affiche « {$updated['title']} » : ".($updated['poster_feedback'] ?: 'Vérifiez les logos officiels.'),
            'club_poster_review'
        );
        $this->sendClubEmailIfConfigured(
            $store['profiles'],
            (int) ($updated['club_id'] ?? 0),
            (string) ($updated['club_name'] ?? 'Club ENCG'),
            $validated['poster_status'] === 'approved' ? 'Affiche Validée — '.$updated['title'] : 'Correction Affiche demandée — '.$updated['title'],
            $validated['poster_status'] === 'approved' ? 'Votre affiche officielle est validée ✓' : 'Corrections demandées sur votre affiche',
            $validated['poster_status'] === 'approved'
                ? "L'affiche de votre événement « {$updated['title']} » est conforme à la charte graphique ENCG Fès. Vous pouvez la publier."
                : "L'Agent Communication demande les ajustements suivants sur votre affiche « {$updated['title']} » :\n\n".($updated['poster_feedback'] ?: 'Merci de vérifier les logos officiels ENCG Fès / USMBA.'),
        );

        return response()->json([
            'success' => true,
            'message' => $validated['poster_status'] === 'approved'
                ? 'Affiche validée conforme à la charte ENCG Fès.'
                : 'Demande de correction envoyée au club.',
            'data' => [
                'poster_status' => $updated['poster_status'],
                'poster_feedback' => $updated['poster_feedback'],
            ],
        ]);
    }

    /**
     * Add an itemized expense to a club activity (with mandatory invoice/receipt for club presidents).
     */
    public function addExpense(Request $request, string $activityId, bool $requireReceipt = false): JsonResponse
    {
        $validated = $request->validate([
            'category' => 'required|string|max:80',
            'label' => 'required|string|max:200',
            'amount_dh' => 'required|numeric|min:0.01|max:2000000',
            'receipt_ref' => 'nullable|string|max:100',
            'expense_date' => 'nullable|date',
            'receipt_file' => ($requireReceipt ? 'required' : 'nullable').'|file|mimes:pdf,jpg,jpeg,png,webp|max:6144',
        ], [
            'receipt_file.required' => 'La facture ou le reçu justificatif (PDF ou photo) est obligatoire pour enregistrer une dépense.',
            'receipt_file.mimes' => 'La facture doit être au format PDF, JPG, PNG ou WEBP (max 6 Mo).',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $expense = null;
        $actClubName = 'Club ENCG';
        $actTitle = '';
        $amountDh = round((float) $validated['amount_dh'], 2);

        // Budget cap & over-budget guard for Club President/VP
        $targetAct = collect($store['activities'])->firstWhere('id', $activityId);
        if (! $targetAct) {
            return response()->json(['success' => false, 'message' => 'Activité introuvable.'], 404);
        }
        $targetClubId = (int) ($targetAct['club_id'] ?? 0);
        $bConf = is_array($store['budgets'][(string) $targetClubId] ?? null) ? $store['budgets'][(string) $targetClubId] : [];
        $clubTotalBudget = (float) ($bConf['allocated_budget_dh'] ?? 15000) + (float) ($bConf['sponsoring_dh'] ?? 0);
        $clubSpentSoFar = 0.0;
        foreach ($store['activities'] as $a) {
            if ((int) ($a['club_id'] ?? 0) === $targetClubId) {
                foreach (is_array($a['expenses'] ?? null) ? $a['expenses'] : [] as $ex) {
                    $clubSpentSoFar += (float) ($ex['amount_dh'] ?? 0);
                }
            }
        }
        $remainingBefore = max(0.0, round($clubTotalBudget - $clubSpentSoFar, 2));
        if ($requireReceipt && ($clubSpentSoFar + $amountDh) > ($clubTotalBudget + 0.01)) {
            return response()->json([
                'success' => false,
                'message' => "Dépassement de budget bloqué : reliquat disponible {$remainingBefore} DH (dépense demandée : {$amountDh} DH). Demandez à l'Agent Communication d'ajuster votre dotation ou d'enregistrer un sponsor.",
            ], 422);
        }

        $receiptPath = null;
        $receiptUrl = null;
        $receiptOriginalName = null;
        if ($request->hasFile('receipt_file')) {
            $file = $request->file('receipt_file');
            $ext = strtolower($file->getClientOriginalExtension() ?: 'pdf');
            $receiptPath = "clubs/receipts/{$activityId}/".Str::uuid().'.'.$ext;
            Storage::disk('public')->put($receiptPath, file_get_contents($file->getRealPath()));
            $receiptUrl = '/storage/'.$receiptPath;
            $receiptOriginalName = $file->getClientOriginalName();
        }

        foreach ($store['activities'] as &$act) {
            if ((string) ($act['id'] ?? '') === $activityId) {
                $actClubName = (string) ($act['club_name'] ?? 'Club ENCG');
                $actTitle = (string) ($act['title'] ?? '');
                $expense = [
                    'id' => 'exp-'.bin2hex(random_bytes(5)),
                    'category' => trim($validated['category']),
                    'label' => trim($validated['label']),
                    'amount_dh' => $amountDh,
                    'receipt_ref' => trim((string) ($validated['receipt_ref'] ?? '')),
                    'receipt_path' => $receiptPath,
                    'receipt_url' => $receiptUrl,
                    'receipt_original_name' => $receiptOriginalName,
                    'receipt_status' => $receiptUrl ? ($requireReceipt ? 'pending' : 'verified') : 'missing',
                    'receipt_feedback' => '',
                    'expense_date' => $validated['expense_date'] ?? now()->format('Y-m-d'),
                    'recorded_by' => $request->user()?->name ?? 'Agent Communication',
                ];
                $act['expenses'] = is_array($act['expenses'] ?? null) ? $act['expenses'] : [];
                $act['expenses'][] = $expense;
                $act['updated_at'] = now()->toIso8601String();
                break;
            }
        }
        unset($act);

        if (! $expense) {
            if ($receiptPath) {
                Storage::disk('public')->delete($receiptPath);
            }

            return response()->json(['success' => false, 'message' => 'Activité introuvable.'], 404);
        }

        $this->saveStore($institution, $store);

        if ($requireReceipt) {
            $this->notifyCommunicationAgentsEvent(
                $actClubName,
                'Nouvelle dépense avec facture 🧾',
                "{$actClubName} a déclaré une dépense de {$expense['amount_dh']} DH ({$expense['label']}) pour « {$actTitle} » avec facture justificative jointe.",
                'club_expense_receipt'
            );
        }

        $newUsagePct = $clubTotalBudget > 0 ? round((($clubSpentSoFar + $amountDh) / $clubTotalBudget) * 100, 1) : 0;

        return response()->json([
            'success' => true,
            'data' => $expense,
            'budget_usage_pct' => $newUsagePct,
            'budget_warning' => $newUsagePct >= 80
                ? "Attention : votre club a consommé {$newUsagePct}% de son budget annuel."
                : null,
        ], 201);
    }

    public function reviewExpenseReceipt(Request $request, string $activityId, string $expenseId): JsonResponse
    {
        $validated = $request->validate([
            'receipt_status' => 'required|in:verified,rejected',
            'receipt_feedback' => 'nullable|string|max:500',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $updatedExp = null;
        $targetClubId = 0;
        $actClubName = 'Club ENCG';
        $actTitle = '';

        foreach ($store['activities'] as &$act) {
            if ((string) ($act['id'] ?? '') === $activityId) {
                $targetClubId = (int) ($act['club_id'] ?? 0);
                $actClubName = (string) ($act['club_name'] ?? 'Club ENCG');
                $actTitle = (string) ($act['title'] ?? '');
                foreach ($act['expenses'] ?? [] as &$e) {
                    if ((string) ($e['id'] ?? '') === $expenseId) {
                        $e['receipt_status'] = $validated['receipt_status'];
                        $e['receipt_feedback'] = trim((string) ($validated['receipt_feedback'] ?? ''));
                        $e['receipt_reviewed_by'] = $request->user()?->name ?? 'Agent Communication';
                        $e['receipt_reviewed_at'] = now()->toIso8601String();
                        $updatedExp = $e;
                        break;
                    }
                }
                unset($e);
                $act['updated_at'] = now()->toIso8601String();
                break;
            }
        }
        unset($act);

        if (! $updatedExp) {
            return response()->json(['success' => false, 'message' => 'Dépense introuvable.'], 404);
        }

        $this->saveStore($institution, $store);

        // Notify President / VP in-app
        try {
            $emails = $this->collectClubExecutiveEmails($store['profiles'], $targetClubId);
            foreach ($emails as $em) {
                $u = User::whereRaw('LOWER(email) = ?', [$em])->first();
                if ($u) {
                    $u->notify(new ClubStudentNotification(
                        title: $validated['receipt_status'] === 'verified' ? 'Facture Validée ✓' : 'Facture Rejetée — Correction requise',
                        message: $validated['receipt_status'] === 'verified'
                            ? "La facture de {$updatedExp['amount_dh']} DH ({$updatedExp['label']} · {$actTitle}) a été validée par l'Agent Communication."
                            : "La facture de {$updatedExp['amount_dh']} DH ({$updatedExp['label']} · {$actTitle}) a été rejetée : ".($updatedExp['receipt_feedback'] ?: 'Merci de déposer un justificatif conforme.'),
                        clubName: $actClubName,
                        actionUrl: '/student/mon-club'
                    ));
                }
            }
        } catch (\Throwable) {
            // Non-blocking
        }

        return response()->json([
            'success' => true,
            'message' => $validated['receipt_status'] === 'verified' ? 'Facture validée conforme !' : 'Facture rejetée et club notifié.',
            'data' => $updatedExp,
        ]);
    }

    public function exportReceiptsZip(Request $request)
    {
        if (! class_exists(\ZipArchive::class)) {
            return response()->json(['success' => false, 'message' => 'Extension ZIP non disponible sur le serveur.'], 500);
        }

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $academicYear = $request->query('academic_year');
        $activityFilter = trim((string) $request->query('activity_id', ''));
        $clubFilter = (int) $request->query('club_id', 0);
        $overview = $this->buildOverviewData($institution, is_string($academicYear) ? $academicYear : null);

        $tmpPath = tempnam(sys_get_temp_dir(), 'encg_receipts_').'.zip';
        $zip = new \ZipArchive;
        if ($zip->open($tmpPath, \ZipArchive::CREATE | \ZipArchive::OVERWRITE) !== true) {
            return response()->json(['success' => false, 'message' => 'Impossible de créer l’archive ZIP.'], 500);
        }

        $csvRows = ["\xEF\xBB\xBFClub;Événement;Date;Catégorie;Libellé;Montant (DH);N° Réf;Statut Facture;Fichier"];
        $filesAdded = 0;

        foreach ($overview['activities'] as $act) {
            if ($activityFilter !== '' && (string) ($act['id'] ?? '') !== $activityFilter) {
                continue;
            }
            if ($clubFilter > 0 && (int) ($act['club_id'] ?? 0) !== $clubFilter) {
                continue;
            }
            $clubSlug = Str::slug((string) ($act['club_name'] ?? 'club'));
            $actSlug = Str::slug((string) ($act['title'] ?? 'event'));
            foreach ($act['expenses'] ?? [] as $idx => $e) {
                $path = (string) ($e['receipt_path'] ?? '');
                $entryName = '';
                if ($path !== '' && Storage::disk('public')->exists($path)) {
                    $ext = pathinfo($path, PATHINFO_EXTENSION) ?: 'pdf';
                    $entryName = "{$clubSlug}/{$act['event_date']}_{$actSlug}/".($idx + 1).'_'.Str::slug((string) ($e['label'] ?? 'facture')).'.'.$ext;
                    $zip->addFromString($entryName, Storage::disk('public')->get($path));
                    $filesAdded++;
                }
                $csvRows[] = implode(';', [
                    str_replace(';', ',', (string) ($act['club_name'] ?? '')),
                    str_replace(';', ',', (string) ($act['title'] ?? '')),
                    (string) ($e['expense_date'] ?? $act['event_date'] ?? ''),
                    str_replace(';', ',', (string) ($e['category'] ?? '')),
                    str_replace(';', ',', (string) ($e['label'] ?? '')),
                    number_format((float) ($e['amount_dh'] ?? 0), 2, '.', ''),
                    str_replace(';', ',', (string) ($e['receipt_ref'] ?? '')),
                    (string) ($e['receipt_status'] ?? ($entryName !== '' ? 'pending' : 'missing')),
                    $entryName ?: 'MANQUANTE',
                ]);
            }
        }

        $zip->addFromString('BORDEREAU_FACTURES_ENCG_FES.csv', implode("\r\n", $csvRows));
        $zip->close();

        if ($filesAdded === 0 && count($csvRows) <= 1) {
            @unlink($tmpPath);

            return response()->json(['success' => false, 'message' => 'Aucune dépense ou facture disponible pour cet export.'], 422);
        }

        $downloadName = 'Dossier_Factures_Clubs_ENCG_Fes_'.now()->format('Y-m-d').'.zip';

        return response()->download($tmpPath, $downloadName, [
            'Content-Type' => 'application/zip',
        ])->deleteFileAfterSend(true);
    }

    public function deleteExpense(Request $request, string $activityId, string $expenseId): JsonResponse
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);

        foreach ($store['activities'] as &$act) {
            if ((string) ($act['id'] ?? '') === $activityId) {
                $remaining = [];
                foreach (is_array($act['expenses'] ?? null) ? $act['expenses'] : [] as $e) {
                    if ((string) ($e['id'] ?? '') === $expenseId) {
                        if (! empty($e['receipt_path'])) {
                            Storage::disk('public')->delete($e['receipt_path']);
                        }

                        continue;
                    }
                    $remaining[] = $e;
                }
                $act['expenses'] = $remaining;
                $act['updated_at'] = now()->toIso8601String();
                break;
            }
        }
        unset($act);

        $this->saveStore($institution, $store);

        return response()->json(['success' => true]);
    }

    /**
     * Upload an event photo to public storage for communication & archive gallery.
     */
    public function uploadPhoto(Request $request, string $activityId): JsonResponse
    {
        $request->validate([
            'photo' => 'required|image|mimes:jpeg,jpg,png,webp|max:5120',
            'caption' => 'nullable|string|max:160',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $photoItem = null;

        foreach ($store['activities'] as &$act) {
            if ((string) ($act['id'] ?? '') === $activityId) {
                $file = $request->file('photo');
                $ext = strtolower($file->getClientOriginalExtension() ?: 'jpg');
                $path = "clubs/events/{$activityId}/".Str::uuid().'.'.$ext;
                Storage::disk('public')->put($path, file_get_contents($file->getRealPath()));

                $photoItem = [
                    'id' => 'ph-'.bin2hex(random_bytes(5)),
                    'path' => $path,
                    'url' => '/storage/'.$path,
                    'caption' => trim((string) ($request->input('caption') ?? '')),
                    'uploaded_at' => now()->toIso8601String(),
                ];
                $act['photos'] = is_array($act['photos'] ?? null) ? $act['photos'] : [];
                $act['photos'][] = $photoItem;
                $act['updated_at'] = now()->toIso8601String();
                break;
            }
        }
        unset($act);

        if (! $photoItem) {
            return response()->json(['success' => false, 'message' => 'Activité introuvable.'], 404);
        }

        $this->saveStore($institution, $store);

        return response()->json(['success' => true, 'data' => $photoItem], 201);
    }

    public function deletePhoto(Request $request, string $activityId, string $photoId): JsonResponse
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);

        foreach ($store['activities'] as &$act) {
            if ((string) ($act['id'] ?? '') === $activityId) {
                $remaining = [];
                foreach (is_array($act['photos'] ?? null) ? $act['photos'] : [] as $ph) {
                    if ((string) ($ph['id'] ?? '') === $photoId) {
                        if (! empty($ph['path'])) {
                            Storage::disk('public')->delete($ph['path']);
                        }

                        continue;
                    }
                    $remaining[] = $ph;
                }
                $act['photos'] = $remaining;
                $act['updated_at'] = now()->toIso8601String();
                break;
            }
        }
        unset($act);

        $this->saveStore($institution, $store);

        return response()->json(['success' => true]);
    }

    /**
     * Update a club's annual allocated budget & sponsoring.
     */
    public function updateClubBudget(Request $request, int $clubId): JsonResponse
    {
        $validated = $request->validate([
            'allocated_budget_dh' => 'required|numeric|min:0|max:5000000',
            'sponsoring_dh' => 'nullable|numeric|min:0|max:5000000',
            'notes' => 'nullable|string|max:500',
        ]);

        Club::findOrFail($clubId);
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);

        $store['budgets'][(string) $clubId] = [
            'allocated_budget_dh' => round((float) $validated['allocated_budget_dh'], 2),
            'sponsoring_dh' => round((float) ($validated['sponsoring_dh'] ?? 0), 2),
            'notes' => trim((string) ($validated['notes'] ?? '')),
            'updated_at' => now()->toIso8601String(),
        ];

        $this->saveStore($institution, $store);

        return response()->json([
            'success' => true,
            'message' => 'Budget du club mis à jour.',
            'data' => $store['budgets'][(string) $clubId],
        ]);
    }

    // ──────────────────────────────────────────────────────────────────────────
    // PUBLIC QR CHECK-IN (Zero-Login Attendance at the Amphitheater Door)
    // ──────────────────────────────────────────────────────────────────────────

    private function findActivityByToken(string $token): ?array
    {
        foreach (Institution::all() as $institution) {
            $store = $this->getStore($institution);
            foreach ($store['activities'] as $idx => $act) {
                if ((string) ($act['checkin_token'] ?? '') === $token) {
                    return [$institution, $store, $idx, $act];
                }
            }
        }

        return null;
    }

    public function publicEventInfo(string $token): JsonResponse
    {
        $found = $this->findActivityByToken($token);
        if (! $found) {
            return response()->json(['success' => false, 'message' => 'Événement introuvable ou lien expiré.'], 404);
        }

        [$institution, $store, , $act] = $found;
        $club = Club::find((int) ($act['club_id'] ?? 0));
        $prof = is_array($store['profiles'][(string) ($act['club_id'] ?? 0)] ?? null)
            ? $store['profiles'][(string) ($act['club_id'] ?? 0)]
            : [];

        $registrations = is_array($act['registrations'] ?? null) ? $act['registrations'] : [];
        $regCount = count($registrations);
        $maxCap = isset($act['max_capacity']) && $act['max_capacity'] !== '' ? (int) $act['max_capacity'] : null;
        $deadline = ! empty($act['registration_deadline']) ? (string) $act['registration_deadline'] : null;
        $isFull = $maxCap !== null && $regCount >= $maxCap;
        $isPastDeadline = $deadline !== null && now()->format('Y-m-d') > $deadline;
        $regClosed = $isFull || $isPastDeadline;
        $regClosedReason = $isFull
            ? 'Capacité maximale atteinte ('.$maxCap.' places).'
            : ($isPastDeadline ? 'Inscriptions clôturées le '.$deadline.'.' : null);

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $act['id'],
                'title' => $act['title'],
                'theme' => $act['theme'] ?? '',
                'description' => $act['description'] ?? '',
                'type' => $act['type'] ?? 'conference',
                'event_date' => $act['event_date'],
                'start_time' => $act['start_time'] ?? '14:00',
                'end_time' => $act['end_time'] ?? '18:00',
                'location' => $act['location'],
                'status' => $act['status'],
                'club_name' => $club?->name ?? ($act['club_name'] ?? 'Club ENCG Fès'),
                'club_slogan' => $prof['slogan'] ?? '',
                'club_logo_url' => $prof['logo_url'] ?? ($club?->logo_url ?? null),
                'checked_in_count' => count(is_array($act['attendees'] ?? null) ? $act['attendees'] : []),
                'registrations_count' => $regCount,
                'max_capacity' => $maxCap,
                'spots_remaining' => $maxCap !== null ? max(0, $maxCap - $regCount) : null,
                'registration_deadline' => $deadline,
                'registration_closed' => $regClosed,
                'registration_closed_reason' => $regClosedReason,
                'is_open' => in_array($act['status'] ?? '', ['approved', 'completed'], true),
            ],
        ]);
    }

    public function publicEventCheckin(Request $request, string $token): JsonResponse
    {
        $validated = $request->validate([
            'full_name' => 'required|string|max:140',
            'cne_or_cin' => 'required|string|max:40',
            'email' => 'nullable|email|max:140',
            'filiere_or_org' => 'nullable|string|max:140',
            'attendee_type' => 'required|in:student,external',
        ]);

        $found = $this->findActivityByToken($token);
        if (! $found) {
            return response()->json(['success' => false, 'message' => 'Événement introuvable.'], 404);
        }

        [$institution, $store, $idx, $act] = $found;
        if (! in_array($act['status'] ?? '', ['approved', 'completed'], true)) {
            return response()->json(['success' => false, 'message' => 'Le pointage n’est pas encore ouvert pour cet événement.'], 422);
        }

        $attendees = is_array($act['attendees'] ?? null) ? $act['attendees'] : [];
        $normId = strtoupper(preg_replace('/\s+/', '', trim($validated['cne_or_cin'])));

        foreach ($attendees as $existing) {
            if (strtoupper(preg_replace('/\s+/', '', (string) ($existing['cne_or_cin'] ?? ''))) === $normId) {
                return response()->json([
                    'success' => true,
                    'already_checked_in' => true,
                    'message' => 'Votre présence est déjà enregistrée.',
                    'data' => $existing,
                ]);
            }
        }

        $ref = 'ATT-'.strtoupper(substr(md5($token.$normId.microtime(true)), 0, 8));
        $entry = [
            'ref' => $ref,
            'full_name' => strip_tags(trim($validated['full_name'])),
            'cne_or_cin' => strip_tags($normId),
            'email' => trim((string) ($validated['email'] ?? '')),
            'filiere_or_org' => strip_tags(trim((string) ($validated['filiere_or_org'] ?? 'ENCG Fès'))),
            'attendee_type' => $validated['attendee_type'],
            'checked_in_at' => now()->toIso8601String(),
        ];

        $attendees[] = $entry;
        $act['attendees'] = $attendees;

        // Auto-sync real attendance counts (keep max of manual vs scanned so we never lose data)
        $studentCount = count(array_filter($attendees, fn ($x) => ($x['attendee_type'] ?? 'student') === 'student'));
        $extCount = count(array_filter($attendees, fn ($x) => ($x['attendee_type'] ?? '') === 'external'));
        $act['participants_count'] = max((int) ($act['participants_count'] ?? 0), $studentCount);
        $act['external_guests_count'] = max((int) ($act['external_guests_count'] ?? 0), $extCount);
        $act['updated_at'] = now()->toIso8601String();

        $store['activities'][$idx] = $act;
        $this->saveStore($institution, $store);

        return response()->json([
            'success' => true,
            'already_checked_in' => false,
            'message' => 'Présence enregistrée avec succès ! Votre attestation est prête.',
            'data' => $entry,
        ], 201);
    }

    // ──────────────────────────────────────────────────────────────────────────
    // OFFICIAL PDF EXPORTS (Authorization, Certificates, Annual Report)
    // ──────────────────────────────────────────────────────────────────────────

    public function downloadAuthorizationPdf(Request $request, string $activityId)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $overview = $this->buildOverviewData($institution);
        $activity = collect($overview['activities'])->firstWhere('id', $activityId);
        abort_if(! $activity, 404, 'Activité introuvable.');
        abort_if(! in_array($activity['status'] ?? '', ['approved', 'completed'], true), 403, 'L’activité doit être approuvée par l’Agent Communication avant de générer une autorisation officielle.');

        $club = collect($overview['clubs'])->firstWhere('id', (int) ($activity['club_id'] ?? 0));
        $ref = 'AUTH-CLUB-'.date('Y').'-'.strtoupper(substr(md5($activityId), 0, 6));
        $verifyUrl = $activity['checkin_url'] ?: (config('app.frontend_url') ?: 'https://erp.irsale.fr');
        $theme = is_array($club['cert_theme'] ?? null) ? $club['cert_theme'] : ['primary_color' => '#0c2340', 'accent_color' => '#c59b27'];

        $pdf = Pdf::loadView('pdf.club_event_authorization', [
            'activity' => $activity,
            'club' => $club,
            'ref' => $ref,
            'dateIssued' => now()->format('d/m/Y'),
            'qrBase64' => $this->makeQrDataUri($verifyUrl, 110),
            'clubLogoBase64' => $this->publicImageToBase64($club['logo_url'] ?? null),
            'clubStampBase64' => $this->publicImageToBase64($club['stamp_url'] ?? null),
            'zelligeFriezeBase64' => $this->makeZelligeFriezeDataUri((string) ($theme['primary_color'] ?? '#0c2340'), (string) ($theme['accent_color'] ?? '#c59b27')),
            'certTheme' => $theme,
            'encgLogoBase64' => $this->localAssetToBase64('images/encg-fes-logo.png'),
            'ministryLogoBase64' => $this->localAssetToBase64('images/royaume-maroc-mesrsi.png'),
        ])->setPaper('a4', 'portrait')->setOptions(['isRemoteEnabled' => true]);

        return $pdf->stream('Autorisation_Evenement_'.Str::slug($activity['title']).'.pdf');
    }

    public function downloadCertificatePdf(Request $request, string $activityId)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $overview = $this->buildOverviewData($institution);
        $activity = collect($overview['activities'])->firstWhere('id', $activityId);
        abort_if(! $activity, 404, 'Activité introuvable.');
        abort_if(! in_array($activity['status'] ?? '', ['approved', 'completed'], true), 403, 'L’activité doit être approuvée par l’Agent Communication avant de générer une autorisation officielle.');

        $club = collect($overview['clubs'])->firstWhere('id', (int) ($activity['club_id'] ?? 0));
        $type = $request->query('type', 'participant') === 'speaker' ? 'speaker' : 'participant';
        $recipientName = trim((string) $request->query('name', 'Participant ENCG Fès'));
        $recipientRole = trim((string) $request->query('role', $type === 'speaker' ? 'Intervenant(e) Invité(e)' : 'Étudiant(e) Participant(e)'));
        $recipientOrg = trim((string) $request->query('org', 'ENCG Fès — USMBA'));
        $certRef = 'CERT-'.strtoupper(substr(md5($activityId.$recipientName.$type), 0, 8));

        return $this->renderCertificatePdf($activity, $club, $type, $recipientName, $recipientRole, $recipientOrg, $certRef);
    }

    public function publicCertificatePdf(Request $request, string $token)
    {
        $found = $this->findActivityByToken($token);
        abort_if(! $found, 404, 'Événement introuvable.');

        [$institution, $store, , $act] = $found;
        $ref = trim((string) $request->query('ref', ''));
        $attendee = collect($act['attendees'] ?? [])->firstWhere('ref', $ref);
        abort_if(! $attendee, 404, 'Présence introuvable pour cette référence.');

        $clubModel = Club::find((int) ($act['club_id'] ?? 0));
        $prof = is_array($store['profiles'][(string) ($act['club_id'] ?? 0)] ?? null)
            ? $store['profiles'][(string) ($act['club_id'] ?? 0)]
            : [];
        $club = [
            'name' => $clubModel?->name ?? ($act['club_name'] ?? 'Club ENCG Fès'),
            'slogan' => $prof['slogan'] ?? '',
            'logo_url' => $prof['logo_url'] ?? ($clubModel?->logo_url ?? null),
            'stamp_url' => $prof['stamp_url'] ?? null,
            'cert_theme' => is_array($prof['cert_theme'] ?? null) ? $prof['cert_theme'] : [],
            'president_name' => $prof['president_name'] ?? ($clubModel?->president_name ?? 'Président du Club'),
        ];

        return $this->renderCertificatePdf(
            $act,
            $club,
            'participant',
            (string) $attendee['full_name'],
            ($attendee['attendee_type'] ?? 'student') === 'student' ? 'Étudiant(e) Participant(e)' : 'Invité(e) Participant(e)',
            (string) ($attendee['filiere_or_org'] ?? 'ENCG Fès'),
            $ref
        );
    }

    private function renderCertificatePdf(
        array $activity,
        ?array $club,
        string $type,
        string $recipientName,
        string $recipientRole,
        string $recipientOrg,
        string $certRef
    ) {
        $frontendUrl = rtrim((string) (config('app.frontend_url') ?: 'https://erp.irsale.fr'), '/');
        $verifyUrl = $frontendUrl.'/verifier-certificat/'.urlencode($certRef);
        $theme = array_merge([
            'preset' => 'royal_fassi',
            'primary_color' => '#0c2340',
            'accent_color' => '#c59b27',
            'border_style' => 'zellige_royal',
            'custom_footer' => '',
        ], is_array($club['cert_theme'] ?? null) ? $club['cert_theme'] : []);

        $pdf = Pdf::loadView('pdf.club_event_certificate', [
            'activity' => $activity,
            'club' => $club,
            'type' => $type,
            'recipientName' => $recipientName,
            'recipientRole' => $recipientRole,
            'recipientOrg' => $recipientOrg,
            'certRef' => $certRef,
            'dateIssued' => now()->format('d/m/Y'),
            'qrBase64' => $this->makeQrDataUri($verifyUrl, 96),
            'clubLogoBase64' => $this->publicImageToBase64($club['logo_url'] ?? null),
            'clubStampBase64' => $this->publicImageToBase64($club['stamp_url'] ?? null),
            'zelligeFriezeBase64' => $this->makeZelligeFriezeDataUri((string) $theme['primary_color'], (string) $theme['accent_color']),
            'certTheme' => $theme,
            'encgLogoBase64' => $this->localAssetToBase64('images/encg-fes-logo.png'),
        ])->setPaper('a4', 'landscape')->setOptions(['isRemoteEnabled' => true]);

        return $pdf->stream('Attestation_'.Str::slug($recipientName).'_'.Str::slug($activity['title'] ?? 'event').'.pdf');
    }

    public function downloadCertificatesBatchPdf(Request $request, string $activityId)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $overview = $this->buildOverviewData($institution);
        $activity = collect($overview['activities'])->firstWhere('id', $activityId);
        abort_if(! $activity, 404, 'Activité introuvable.');
        abort_if(! in_array($activity['status'] ?? '', ['approved', 'completed'], true), 403, 'L’activité doit être approuvée par l’Agent Communication avant de générer une autorisation officielle.');

        $club = collect($overview['clubs'])->firstWhere('id', (int) $activity['club_id']);
        $scope = strtolower(trim((string) $request->query('scope', 'all')));
        if (! in_array($scope, ['speakers', 'participants', 'all'], true)) {
            $scope = 'all';
        }

        $frontendUrl = rtrim((string) (config('app.frontend_url') ?: 'https://erp.irsale.fr'), '/');
        $items = [];
        if (in_array($scope, ['speakers', 'all'], true)) {
            foreach ($activity['speakers'] ?? [] as $idx => $sp) {
                $name = trim((string) ($sp['name'] ?? ''));
                if ($name === '') {
                    continue;
                }
                $certRef = 'CERT-SPK-'.strtoupper(substr(md5($activityId.'|'.$idx.'|'.$name), 0, 8));
                $items[] = [
                    'type' => 'speaker',
                    'recipientName' => $name,
                    'recipientRole' => trim((string) ($sp['role'] ?? '')) ?: 'Intervenant(e)',
                    'recipientOrg' => trim((string) ($sp['organization'] ?? '')) ?: 'ENCG Fès',
                    'certRef' => $certRef,
                    'qrBase64' => $this->makeQrDataUri($frontendUrl.'/verifier-certificat/'.urlencode($certRef), 96),
                ];
            }
        }

        if (in_array($scope, ['participants', 'all'], true)) {
            foreach ($activity['attendees'] ?? [] as $idx => $att) {
                $name = trim((string) ($att['full_name'] ?? ''));
                if ($name === '') {
                    continue;
                }
                $certRef = trim((string) ($att['ref'] ?? '')) ?: ('CERT-ATT-'.strtoupper(substr(md5($activityId.'|'.$idx.'|'.$name), 0, 8)));
                $items[] = [
                    'type' => 'participant',
                    'recipientName' => $name,
                    'recipientRole' => ($att['attendee_type'] ?? 'student') === 'student' ? 'Étudiant(e) Participant(e)' : 'Invité(e) Participant(e)',
                    'recipientOrg' => trim((string) ($att['filiere_or_org'] ?? '')) ?: 'ENCG Fès',
                    'certRef' => $certRef,
                    'qrBase64' => $this->makeQrDataUri($frontendUrl.'/verifier-certificat/'.urlencode($certRef), 96),
                ];
            }
        }

        if (count($items) === 0) {
            return response()->json([
                'success' => false,
                'message' => 'Aucun bénéficiaire trouvé pour générer le lot de certificats.',
            ], 422);
        }

        $theme = array_merge([
            'preset' => 'royal_fassi',
            'primary_color' => '#0c2340',
            'accent_color' => '#c59b27',
            'border_style' => 'zellige_royal',
            'custom_footer' => '',
        ], is_array($club['cert_theme'] ?? null) ? $club['cert_theme'] : []);

        $pdf = Pdf::loadView('pdf.club_event_certificates_batch', [
            'activity' => $activity,
            'club' => $club,
            'items' => $items,
            'dateIssued' => now()->format('d/m/Y'),
            'qrBase64' => $items[0]['qrBase64'] ?? '',
            'clubLogoBase64' => $this->publicImageToBase64($club['logo_url'] ?? null),
            'clubStampBase64' => $this->publicImageToBase64($club['stamp_url'] ?? null),
            'zelligeFriezeBase64' => $this->makeZelligeFriezeDataUri((string) $theme['primary_color'], (string) $theme['accent_color']),
            'certTheme' => $theme,
            'encgLogoBase64' => $this->localAssetToBase64('images/encg-fes-logo.png'),
        ])->setPaper('a4', 'landscape')->setOptions(['isRemoteEnabled' => true]);

        return $pdf->stream('Lot_Certificats_'.$scope.'_'.Str::slug($activity['title'] ?? 'event').'.pdf');
    }

    public function publicVerifyCertificate(string $ref): JsonResponse
    {
        $cleanRef = strtoupper(trim(urldecode($ref)));
        $institution = Institution::first();
        if (! $institution || $cleanRef === '') {
            return response()->json(['verified' => false, 'message' => 'Référence introuvable ou invalide.'], 404);
        }

        $overview = $this->buildOverviewData($institution);
        $clubsById = collect($overview['clubs'])->keyBy('id');

        foreach ($overview['activities'] as $act) {
            $actId = (string) ($act['id'] ?? '');
            $club = $clubsById->get((int) ($act['club_id'] ?? 0));

            foreach ($act['attendees'] ?? [] as $idx => $att) {
                $name = trim((string) ($att['full_name'] ?? ''));
                $storedRef = strtoupper(trim((string) ($att['ref'] ?? '')));
                $fallbackBatchRef = 'CERT-ATT-'.strtoupper(substr(md5($actId.'|'.$idx.'|'.$name), 0, 8));
                $singleRef = 'CERT-'.strtoupper(substr(md5($actId.$name.'participant'), 0, 8));

                if ($cleanRef === $storedRef || $cleanRef === $fallbackBatchRef || $cleanRef === $singleRef) {
                    return response()->json([
                        'verified' => true,
                        'data' => [
                            'cert_ref' => $cleanRef,
                            'type' => 'participant',
                            'type_label' => 'Attestation de Participation',
                            'recipient_name' => $name,
                            'recipient_role' => ($att['attendee_type'] ?? 'student') === 'student' ? 'Étudiant(e) Participant(e)' : 'Invité(e) Participant(e)',
                            'recipient_org' => trim((string) ($att['filiere_or_org'] ?? '')) ?: 'ENCG Fès',
                            'activity_title' => $act['title'] ?? '',
                            'event_date' => $act['event_date'] ?? '',
                            'location' => $act['location'] ?? 'ENCG Fès',
                            'club_name' => $club['name'] ?? ($act['club_name'] ?? 'Club ENCG Fès'),
                            'club_logo_url' => $club['logo_url'] ?? null,
                            'president_name' => $club['president_name'] ?? 'Bureau Exécutif',
                            'academic_year' => $act['academic_year'] ?? $this->inferAcademicYear($act['event_date'] ?? null),
                        ],
                    ]);
                }
            }

            foreach ($act['speakers'] ?? [] as $idx => $sp) {
                $name = trim((string) ($sp['name'] ?? ''));
                if ($name === '') {
                    continue;
                }
                $batchRef = 'CERT-SPK-'.strtoupper(substr(md5($actId.'|'.$idx.'|'.$name), 0, 8));
                $singleRef = 'CERT-'.strtoupper(substr(md5($actId.$name.'speaker'), 0, 8));

                if ($cleanRef === $batchRef || $cleanRef === $singleRef) {
                    return response()->json([
                        'verified' => true,
                        'data' => [
                            'cert_ref' => $cleanRef,
                            'type' => 'speaker',
                            'type_label' => 'Certificat de Remerciement',
                            'recipient_name' => $name,
                            'recipient_role' => trim((string) ($sp['role'] ?? '')) ?: 'Intervenant(e) Invité(e)',
                            'recipient_org' => trim((string) ($sp['organization'] ?? '')) ?: 'ENCG Fès',
                            'activity_title' => $act['title'] ?? '',
                            'event_date' => $act['event_date'] ?? '',
                            'location' => $act['location'] ?? 'ENCG Fès',
                            'club_name' => $club['name'] ?? ($act['club_name'] ?? 'Club ENCG Fès'),
                            'club_logo_url' => $club['logo_url'] ?? null,
                            'president_name' => $club['president_name'] ?? 'Bureau Exécutif',
                            'academic_year' => $act['academic_year'] ?? $this->inferAcademicYear($act['event_date'] ?? null),
                        ],
                    ]);
                }
            }
        }

        return response()->json([
            'verified' => false,
            'message' => 'Aucun certificat officiel ENCG Fès ne correspond à cette référence.',
        ], 404);
    }

    public function addManualAttendee(Request $request, string $activityId): JsonResponse
    {
        $validated = $request->validate([
            'full_name' => 'required|string|max:140',
            'cne_or_cin' => 'nullable|string|max:40',
            'filiere_or_org' => 'nullable|string|max:140',
            'email' => 'nullable|email|max:140',
            'attendee_type' => 'nullable|in:student,guest',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $idx = collect($store['activities'])->search(fn ($a) => ($a['id'] ?? '') === $activityId);
        if ($idx === false) {
            return response()->json(['success' => false, 'message' => 'Activité introuvable.'], 404);
        }

        $attendees = is_array($store['activities'][$idx]['attendees'] ?? null) ? $store['activities'][$idx]['attendees'] : [];
        $fullName = trim((string) $validated['full_name']);
        $cneOrCin = strtoupper(trim((string) ($validated['cne_or_cin'] ?? '')));

        $entry = [
            'ref' => 'CERT-'.strtoupper(substr(bin2hex(random_bytes(5)), 0, 8)),
            'full_name' => $fullName,
            'cne_or_cin' => $cneOrCin !== '' ? $cneOrCin : 'MANUEL',
            'filiere_or_org' => trim((string) ($validated['filiere_or_org'] ?? '')) ?: 'ENCG Fès',
            'email' => trim((string) ($validated['email'] ?? '')),
            'attendee_type' => $validated['attendee_type'] ?? 'student',
            'source' => 'manual',
            'checked_in_at' => now()->toIso8601String(),
        ];

        $attendees[] = $entry;
        $store['activities'][$idx]['attendees'] = $attendees;
        $store['activities'][$idx]['participants_count'] = max((int) ($store['activities'][$idx]['participants_count'] ?? 0), count($attendees));
        $this->saveStore($institution, $store);

        return response()->json([
            'success' => true,
            'message' => 'Participant ajouté avec succès.',
            'data' => $entry,
        ], 201);
    }

    public function importAttendeesCsv(Request $request, string $activityId): JsonResponse
    {
        $request->validate([
            'file' => 'required|file|max:4096',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $idx = collect($store['activities'])->search(fn ($a) => ($a['id'] ?? '') === $activityId);
        if ($idx === false) {
            return response()->json(['success' => false, 'message' => 'Activité introuvable.'], 404);
        }

        $raw = (string) file_get_contents($request->file('file')->getRealPath());
        $raw = preg_replace('/^\xEF\xBB\xBF/', '', $raw) ?? $raw;
        if (! mb_check_encoding($raw, 'UTF-8')) {
            $raw = mb_convert_encoding($raw, 'UTF-8', 'Windows-1252,ISO-8859-1');
        }

        $lines = preg_split('/\r\n|\r|\n/', trim($raw)) ?: [];
        if (count($lines) === 0) {
            return response()->json(['success' => false, 'message' => 'Fichier CSV vide.'], 422);
        }

        $firstLine = $lines[0];
        $delimiter = substr_count($firstLine, ';') >= substr_count($firstLine, ',') ? ';' : ',';
        $headers = array_map(fn ($h) => mb_strtolower(trim((string) $h)), str_getcsv($firstLine, $delimiter));
        $hasHeader = collect($headers)->contains(fn ($h) => str_contains($h, 'nom') || str_contains($h, 'name') || str_contains($h, 'cne') || str_contains($h, 'email'));
        $startIdx = $hasHeader ? 1 : 0;

        $attendees = is_array($store['activities'][$idx]['attendees'] ?? null) ? $store['activities'][$idx]['attendees'] : [];
        $existingKeys = [];
        foreach ($attendees as $a) {
            $existingKeys[mb_strtolower(trim((string) ($a['full_name'] ?? ''))).'|'.strtoupper(trim((string) ($a['cne_or_cin'] ?? '')))] = true;
        }

        $imported = 0;
        $skipped = 0;
        for ($i = $startIdx; $i < count($lines); $i++) {
            if (trim($lines[$i]) === '') {
                continue;
            }
            $cols = str_getcsv($lines[$i], $delimiter);
            $name = '';
            $cne = '';
            $org = 'ENCG Fès';
            $email = '';
            $type = 'student';

            if ($hasHeader) {
                foreach ($headers as $ci => $h) {
                    $val = trim((string) ($cols[$ci] ?? ''));
                    if ($val === '') {
                        continue;
                    }
                    if (str_contains($h, 'nom') || str_contains($h, 'name') || str_contains($h, 'participant')) {
                        $name = $name === '' ? $val : $name.' '.$val;
                    } elseif (str_contains($h, 'cne') || str_contains($h, 'cin') || str_contains($h, 'code')) {
                        $cne = strtoupper($val);
                    } elseif (str_contains($h, 'email') || str_contains($h, 'mail')) {
                        $email = $val;
                    } elseif (str_contains($h, 'fili') || str_contains($h, 'org') || str_contains($h, 'entrep') || str_contains($h, 'groupe')) {
                        $org = $val;
                    } elseif (str_contains($h, 'type') && (str_contains(mb_strtolower($val), 'invit') || str_contains(mb_strtolower($val), 'guest'))) {
                        $type = 'guest';
                    }
                }
            } else {
                $name = trim((string) ($cols[0] ?? ''));
                $cne = strtoupper(trim((string) ($cols[1] ?? '')));
                $org = trim((string) ($cols[2] ?? '')) ?: 'ENCG Fès';
                $email = trim((string) ($cols[3] ?? ''));
            }

            if ($name === '') {
                $skipped++;

                continue;
            }

            $key = mb_strtolower($name).'|'.($cne !== '' ? $cne : 'IMPORT');
            if (isset($existingKeys[$key])) {
                $skipped++;

                continue;
            }
            $existingKeys[$key] = true;

            $attendees[] = [
                'ref' => 'CERT-'.strtoupper(substr(bin2hex(random_bytes(5)), 0, 8)),
                'full_name' => $name,
                'cne_or_cin' => $cne !== '' ? $cne : 'IMPORT',
                'filiere_or_org' => $org,
                'email' => filter_var($email, FILTER_VALIDATE_EMAIL) ? $email : '',
                'attendee_type' => $type,
                'source' => 'csv_import',
                'checked_in_at' => now()->toIso8601String(),
            ];
            $imported++;
        }

        $store['activities'][$idx]['attendees'] = $attendees;
        $store['activities'][$idx]['participants_count'] = max((int) ($store['activities'][$idx]['participants_count'] ?? 0), count($attendees));
        $this->saveStore($institution, $store);

        return response()->json([
            'success' => true,
            'message' => "{$imported} participant(s) importé(s) avec succès".($skipped > 0 ? " ({$skipped} ignoré(s) / doublons)." : '.'),
            'data' => ['imported' => $imported, 'skipped' => $skipped, 'total' => count($attendees)],
        ]);
    }

    public function sendCertificatesEmail(Request $request, string $activityId): JsonResponse
    {
        $validated = $request->validate([
            'scope' => 'nullable|in:speakers,participants,all',
        ]);
        $scope = $validated['scope'] ?? 'all';

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $overview = $this->buildOverviewData($institution);
        $activity = collect($overview['activities'])->firstWhere('id', $activityId);
        if (! $activity) {
            return response()->json(['success' => false, 'message' => 'Activité introuvable.'], 404);
        }

        $club = collect($overview['clubs'])->firstWhere('id', (int) $activity['club_id']);
        $frontendUrl = rtrim((string) (config('app.frontend_url') ?: 'https://erp.irsale.fr'), '/');
        $theme = array_merge([
            'preset' => 'royal_fassi',
            'primary_color' => '#0c2340',
            'accent_color' => '#c59b27',
            'border_style' => 'zellige_royal',
            'custom_footer' => '',
        ], is_array($club['cert_theme'] ?? null) ? $club['cert_theme'] : []);

        $clubLogoBase64 = $this->publicImageToBase64($club['logo_url'] ?? null);
        $clubStampBase64 = $this->publicImageToBase64($club['stamp_url'] ?? null);
        $zelligeFriezeBase64 = $this->makeZelligeFriezeDataUri((string) $theme['primary_color'], (string) $theme['accent_color']);
        $encgLogoBase64 = $this->localAssetToBase64('images/encg-fes-logo.png');

        $targets = [];
        if (in_array($scope, ['speakers', 'all'], true)) {
            foreach ($activity['speakers'] ?? [] as $idx => $sp) {
                $name = trim((string) ($sp['name'] ?? ''));
                if ($name === '') {
                    continue;
                }
                $targets[] = [
                    'type' => 'speaker',
                    'name' => $name,
                    'role' => trim((string) ($sp['role'] ?? '')) ?: 'Intervenant(e)',
                    'org' => trim((string) ($sp['organization'] ?? '')) ?: 'ENCG Fès',
                    'email' => trim((string) ($sp['email'] ?? '')),
                    'ref' => 'CERT-SPK-'.strtoupper(substr(md5($activityId.'|'.$idx.'|'.$name), 0, 8)),
                ];
            }
        }
        if (in_array($scope, ['participants', 'all'], true)) {
            foreach ($activity['attendees'] ?? [] as $idx => $att) {
                $name = trim((string) ($att['full_name'] ?? ''));
                if ($name === '') {
                    continue;
                }
                $targets[] = [
                    'type' => 'participant',
                    'name' => $name,
                    'role' => ($att['attendee_type'] ?? 'student') === 'student' ? 'Étudiant(e) Participant(e)' : 'Invité(e) Participant(e)',
                    'org' => trim((string) ($att['filiere_or_org'] ?? '')) ?: 'ENCG Fès',
                    'email' => trim((string) ($att['email'] ?? '')),
                    'ref' => trim((string) ($att['ref'] ?? '')) ?: ('CERT-ATT-'.strtoupper(substr(md5($activityId.'|'.$idx.'|'.$name), 0, 8))),
                ];
            }
        }

        $sent = 0;
        $skippedNoEmail = 0;
        $failed = 0;

        foreach ($targets as $t) {
            if (! filter_var($t['email'], FILTER_VALIDATE_EMAIL)) {
                $skippedNoEmail++;

                continue;
            }
            try {
                $verifyUrl = $frontendUrl.'/verifier-certificat/'.urlencode($t['ref']);
                $pdfBytes = Pdf::loadView('pdf.club_event_certificate', [
                    'activity' => $activity,
                    'club' => $club,
                    'type' => $t['type'],
                    'recipientName' => $t['name'],
                    'recipientRole' => $t['role'],
                    'recipientOrg' => $t['org'],
                    'certRef' => $t['ref'],
                    'dateIssued' => now()->format('d/m/Y'),
                    'qrBase64' => $this->makeQrDataUri($verifyUrl, 96),
                    'clubLogoBase64' => $clubLogoBase64,
                    'clubStampBase64' => $clubStampBase64,
                    'zelligeFriezeBase64' => $zelligeFriezeBase64,
                    'certTheme' => $theme,
                    'encgLogoBase64' => $encgLogoBase64,
                ])->setPaper('a4', 'landscape')->setOptions(['isRemoteEnabled' => true])->output();

                $filename = ($t['type'] === 'speaker' ? 'Certificat_' : 'Attestation_').Str::slug($t['name']).'.pdf';

                Mail::to($t['email'])->send(new ClubCertificateMail(
                    recipientName: $t['name'],
                    clubName: (string) ($club['name'] ?? ($activity['club_name'] ?? 'Club ENCG Fès')),
                    activityTitle: (string) ($activity['title'] ?? 'Événement ENCG Fès'),
                    eventDate: (string) ($activity['event_date'] ?? now()->format('d/m/Y')),
                    location: (string) ($activity['location'] ?? 'ENCG Fès'),
                    certificateType: $t['type'],
                    certRef: $t['ref'],
                    verifyUrl: $verifyUrl,
                    pdfBytes: $pdfBytes,
                    pdfFilename: $filename,
                ));
                $sent++;
            } catch (\Throwable) {
                $failed++;
            }
        }

        return response()->json([
            'success' => true,
            'message' => $sent > 0
                ? "{$sent} certificat(s) PDF envoyé(s) par email !".($skippedNoEmail > 0 ? " ({$skippedNoEmail} sans email)." : '')
                : "Aucun email envoyé ({$skippedNoEmail} bénéficiaire(s) sans adresse email renseignée).",
            'data' => [
                'sent_count' => $sent,
                'skipped_no_email_count' => $skippedNoEmail,
                'failed_count' => $failed,
            ],
        ]);
    }

    public function downloadAnnualReportPdf(Request $request)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $requestedYear = trim((string) $request->query('academic_year', ''));
        $overview = $this->buildOverviewData($institution, $requestedYear !== '' ? $requestedYear : null);
        $academicYear = ($requestedYear !== '' && strtolower($requestedYear) !== 'all')
            ? $requestedYear
            : (date('m') >= 9 ? date('Y').'-'.(date('Y') + 1) : (date('Y') - 1).'-'.date('Y'));

        // Collect up to 6 recent event photos as base64 for the report gallery
        $featuredPhotos = [];
        foreach ($overview['activities'] as $act) {
            foreach ($act['photos'] ?? [] as $ph) {
                $b64 = $this->publicImageToBase64($ph['url'] ?? null);
                if ($b64) {
                    $featuredPhotos[] = [
                        'src' => $b64,
                        'caption' => $ph['caption'] ?: $act['title'],
                        'club' => $act['club_name'],
                    ];
                }
                if (count($featuredPhotos) >= 6) {
                    break 2;
                }
            }
        }

        $pdf = Pdf::loadView('pdf.club_annual_report', [
            'academicYear' => $academicYear,
            'dateIssued' => now()->format('d/m/Y'),
            'kpis' => $overview['kpis'],
            'clubs' => $overview['clubs'],
            'activities' => $overview['activities'],
            'featuredPhotos' => $featuredPhotos,
            'encgLogoBase64' => $this->localAssetToBase64('images/encg-fes-logo.png'),
            'ministryLogoBase64' => $this->localAssetToBase64('images/royaume-maroc-mesrsi.png'),
        ])->setPaper('a4', 'portrait')->setOptions(['isRemoteEnabled' => true]);

        return $pdf->stream('Rapport_Annuel_Vie_Associative_ENCG_Fes_'.$academicYear.'.pdf');
    }

    // ──────────────────────────────────────────────────────────────────────────
    // PUBLIC SHOWCASE, RECRUITMENT, SPONSOR CRM, PASSATION & 5★ FEEDBACK
    // ──────────────────────────────────────────────────────────────────────────

    public function publicClubsShowcase(): JsonResponse
    {
        $institution = Institution::first();
        if (! $institution) {
            return response()->json(['success' => true, 'data' => ['clubs' => [], 'upcoming_events' => []]]);
        }

        $overview = $this->buildOverviewData($institution);
        $publicClubs = array_values(array_map(function (array $c) use ($overview) {
            $clubPhotos = [];
            foreach ($overview['activities'] as $a) {
                if ((int) ($a['club_id'] ?? 0) === (int) $c['id']) {
                    foreach ($a['photos'] ?? [] as $ph) {
                        $clubPhotos[] = $ph;
                        if (count($clubPhotos) >= 4) {
                            break 2;
                        }
                    }
                }
            }

            return [
                'id' => $c['id'],
                'rank' => $c['rank'],
                'name' => $c['name'],
                'category' => $c['category'],
                'slogan' => $c['slogan'],
                'description' => $c['description'],
                'logo_url' => $c['logo_url'],
                'accent_color' => $c['accent_color'],
                'founded_year' => $c['founded_year'],
                'president_name' => $c['president_name'],
                'instagram_url' => $c['instagram_url'],
                'linkedin_url' => $c['linkedin_url'],
                'members_count' => $c['members_count'],
                'activities_completed' => $c['activities_completed'],
                'total_participants' => $c['total_participants'],
                'avg_rating' => $c['avg_rating'],
                'award_votes' => $c['award_votes'] ?? 0,
                'award_score' => $c['award_score'] ?? 0,
                'photos' => $clubPhotos,
            ];
        }, array_filter($overview['clubs'], fn ($c) => $c['is_active'])));

        $upcoming = array_values(array_map(fn ($a) => [
            'id' => $a['id'],
            'title' => $a['title'],
            'club_name' => $a['club_name'],
            'event_date' => $a['event_date'],
            'start_time' => $a['start_time'],
            'location' => $a['location'],
            'poster_url' => $a['poster_status'] === 'approved' ? $a['poster_url'] : null,
            'checkin_url' => $a['checkin_url'],
        ], array_filter($overview['activities'], fn ($a) => in_array($a['status'] ?? '', ['approved', 'completed'], true))));

        return response()->json([
            'success' => true,
            'data' => [
                'clubs' => $publicClubs,
                'upcoming_events' => array_slice($upcoming, 0, 8),
            ],
        ]);
    }

    public function publicApplyClub(Request $request, int $clubId): JsonResponse
    {
        $validated = $request->validate([
            'full_name' => 'required|string|max:140',
            'cne' => 'required|string|max:40',
            'email' => 'required|email|max:140',
            'phone' => 'required|string|max:30',
            'filiere' => 'required|string|max:120',
            'pole' => 'required|string|max:80',
            'motivation' => 'nullable|string|max:1000',
        ]);

        $club = Club::findOrFail($clubId);
        $institution = Institution::find($club->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $normCne = strtoupper(preg_replace('/\s+/', '', trim($validated['cne'])));

        foreach ($store['applications'] as $app) {
            if ((int) ($app['club_id'] ?? 0) === $club->id && strtoupper((string) ($app['cne'] ?? '')) === $normCne) {
                return response()->json([
                    'success' => false,
                    'message' => 'Vous avez déjà soumis une candidature pour ce club avec ce CNE.',
                ], 422);
            }
        }

        $entry = [
            'id' => 'app-'.bin2hex(random_bytes(5)),
            'club_id' => $club->id,
            'club_name' => $club->name,
            'full_name' => trim($validated['full_name']),
            'cne' => $normCne,
            'email' => trim($validated['email']),
            'phone' => trim($validated['phone']),
            'filiere' => trim($validated['filiere']),
            'pole' => trim($validated['pole']),
            'motivation' => trim((string) ($validated['motivation'] ?? '')),
            'status' => 'pending',
            'created_at' => now()->toIso8601String(),
        ];

        array_unshift($store['applications'], $entry);
        $this->saveStore($institution, $store);

        $this->notifyClubPresident(
            $store['profiles'],
            $club->id,
            $club->name,
            'Nouvelle candidature recrutement',
            "{$entry['full_name']} ({$entry['filiere']}) souhaite rejoindre le pôle « {$entry['pole']} » de votre club.",
            'club_recruitment'
        );
        $this->notifyCommunicationAgentsEvent(
            $club->name,
            'Nouvelle candidature club',
            "{$entry['full_name']} ({$entry['filiere']}) a postulé pour rejoindre « {$club->name} » (Pôle : {$entry['pole']}).",
            'club_recruitment'
        );

        return response()->json([
            'success' => true,
            'message' => "Candidature envoyée au club « {$club->name} » ! Le bureau vous contactera bientôt.",
            'data' => $entry,
        ], 201);
    }

    public function reviewApplication(Request $request, string $appId): JsonResponse
    {
        $validated = $request->validate([
            'status' => 'required|in:accepted,rejected,pending',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $found = false;

        foreach ($store['applications'] as &$app) {
            if ((string) ($app['id'] ?? '') === $appId) {
                $app['status'] = $validated['status'];
                $app['reviewed_by'] = $request->user()?->name ?? 'Agent Communication';
                $app['reviewed_at'] = now()->toIso8601String();
                $found = true;
                break;
            }
        }
        unset($app);

        if (! $found) {
            return response()->json(['success' => false, 'message' => 'Candidature introuvable.'], 404);
        }

        $this->saveStore($institution, $store);

        return response()->json(['success' => true, 'message' => 'Statut de la candidature mis à jour.']);
    }

    public function addSponsor(Request $request, int $clubId): JsonResponse
    {
        $validated = $request->validate([
            'company' => 'required|string|max:140',
            'contact_name' => 'required|string|max:140',
            'role' => 'nullable|string|max:100',
            'phone' => 'nullable|string|max:40',
            'email' => 'nullable|email|max:140',
            'status' => 'required|in:prospect,contacted,confirmed,partner',
            'amount_dh' => 'nullable|numeric|min:0|max:5000000',
            'notes' => 'nullable|string|max:500',
        ]);

        $club = Club::findOrFail($clubId);
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);

        $item = [
            'id' => 'spn-'.bin2hex(random_bytes(5)),
            'club_id' => $club->id,
            'club_name' => $club->name,
            'company' => trim($validated['company']),
            'contact_name' => trim($validated['contact_name']),
            'role' => trim((string) ($validated['role'] ?? '')),
            'phone' => trim((string) ($validated['phone'] ?? '')),
            'email' => trim((string) ($validated['email'] ?? '')),
            'status' => $validated['status'],
            'amount_dh' => round((float) ($validated['amount_dh'] ?? 0), 2),
            'notes' => trim((string) ($validated['notes'] ?? '')),
            'created_at' => now()->toIso8601String(),
        ];

        array_unshift($store['sponsors'], $item);
        $this->saveStore($institution, $store);

        return response()->json(['success' => true, 'data' => $item], 201);
    }

    public function deleteSponsor(Request $request, int $clubId, string $sponsorId): JsonResponse
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $store['sponsors'] = array_values(array_filter(
            $store['sponsors'],
            fn ($s) => ! ((int) ($s['club_id'] ?? 0) === $clubId && (string) ($s['id'] ?? '') === $sponsorId)
        ));
        $this->saveStore($institution, $store);

        return response()->json(['success' => true]);
    }

    public function publicEventFeedback(Request $request, string $token): JsonResponse
    {
        $validated = $request->validate([
            'rating' => 'required|integer|min:1|max:5',
            'organization_rating' => 'nullable|integer|min:1|max:5',
            'content_rating' => 'nullable|integer|min:1|max:5',
            'speakers_rating' => 'nullable|integer|min:1|max:5',
            'welcome_rating' => 'nullable|integer|min:1|max:5',
            'comment' => 'nullable|string|max:600',
            'attendee_ref' => 'nullable|string|max:40',
        ]);

        $found = $this->findActivityByToken($token);
        if (! $found) {
            return response()->json(['success' => false, 'message' => 'Événement introuvable.'], 404);
        }

        [$institution, $store, $idx, $act] = $found;
        $feedbacks = is_array($act['feedbacks'] ?? null) ? $act['feedbacks'] : [];

        $entry = [
            'id' => 'fb-'.bin2hex(random_bytes(4)),
            'rating' => (int) $validated['rating'],
            'organization_rating' => (int) ($validated['organization_rating'] ?? $validated['rating']),
            'content_rating' => (int) ($validated['content_rating'] ?? $validated['rating']),
            'speakers_rating' => (int) ($validated['speakers_rating'] ?? $validated['rating']),
            'welcome_rating' => (int) ($validated['welcome_rating'] ?? $validated['rating']),
            'comment' => strip_tags(trim((string) ($validated['comment'] ?? ''))),
            'attendee_ref' => strip_tags(trim((string) ($validated['attendee_ref'] ?? ''))),
            'submitted_at' => now()->toIso8601String(),
        ];

        $feedbacks[] = $entry;
        $act['feedbacks'] = $feedbacks;
        $act['updated_at'] = now()->toIso8601String();
        $store['activities'][$idx] = $act;
        $this->saveStore($institution, $store);

        return response()->json([
            'success' => true,
            'message' => 'Merci pour votre évaluation ! Votre avis aide le club à s’améliorer.',
            'data' => $entry,
        ], 201);
    }

    public function downloadSponsoringDossierPdf(Request $request, int $clubId)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $overview = $this->buildOverviewData($institution);
        $club = collect($overview['clubs'])->firstWhere('id', $clubId);
        abort_if(! $club, 404, 'Club introuvable.');

        $clubActivities = array_values(array_filter($overview['activities'], fn ($a) => (int) ($a['club_id'] ?? 0) === $clubId));
        $clubPhotos = [];
        foreach ($clubActivities as $a) {
            foreach ($a['photos'] ?? [] as $ph) {
                $b64 = $this->publicImageToBase64($ph['url'] ?? null);
                if ($b64) {
                    $clubPhotos[] = ['src' => $b64, 'caption' => $ph['caption'] ?: $a['title']];
                }
                if (count($clubPhotos) >= 3) {
                    break 2;
                }
            }
        }

        $academicYear = date('m') >= 9 ? date('Y').'-'.(date('Y') + 1) : (date('Y') - 1).'-'.date('Y');
        $pdf = Pdf::loadView('pdf.club_sponsoring_dossier', [
            'club' => $club,
            'activities' => array_slice($clubActivities, 0, 6),
            'clubPhotos' => $clubPhotos,
            'academicYear' => $academicYear,
            'dateIssued' => now()->format('d/m/Y'),
            'clubLogoBase64' => $this->publicImageToBase64($club['logo_url'] ?? null),
            'encgLogoBase64' => $this->localAssetToBase64('images/encg-fes-logo.png'),
        ])->setPaper('a4', 'portrait')->setOptions(['isRemoteEnabled' => true]);

        return $pdf->stream('Dossier_Sponsoring_'.Str::slug($club['name']).'_'.$academicYear.'.pdf');
    }

    public function downloadPassationPdf(Request $request, int $clubId)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $overview = $this->buildOverviewData($institution);
        $club = collect($overview['clubs'])->firstWhere('id', $clubId);
        abort_if(! $club, 404, 'Club introuvable.');

        $clubSponsors = array_values(array_filter($overview['sponsors'], fn ($s) => (int) ($s['club_id'] ?? 0) === $clubId));
        $oldPresident = trim((string) $request->query('old_president', $club['president_name'] ?? 'Président Sortant'));
        $newPresident = trim((string) $request->query('new_president', 'Président Entrant'));
        $academicYear = date('m') >= 9 ? date('Y').'-'.(date('Y') + 1) : (date('Y') - 1).'-'.date('Y');

        $pdf = Pdf::loadView('pdf.club_passation_pv', [
            'club' => $club,
            'sponsors' => $clubSponsors,
            'oldPresident' => $oldPresident,
            'newPresident' => $newPresident,
            'academicYear' => $academicYear,
            'dateIssued' => now()->format('d/m/Y'),
            'ref' => 'PV-PASS-'.date('Y').'-'.str_pad((string) $clubId, 3, '0', STR_PAD_LEFT),
            'clubLogoBase64' => $this->publicImageToBase64($club['logo_url'] ?? null),
            'encgLogoBase64' => $this->localAssetToBase64('images/encg-fes-logo.png'),
        ])->setPaper('a4', 'portrait')->setOptions(['isRemoteEnabled' => true]);

        return $pdf->stream('PV_Passation_'.Str::slug($club['name']).'_'.$academicYear.'.pdf');
    }

    // ──────────────────────────────────────────────────────────────────────────
    // DIRECT COMMUNICATION, INFO REQUESTS & CUSTOM FORMS (Agent <-> Clubs)
    // ──────────────────────────────────────────────────────────────────────────

    public function storeMessageThread(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'target_club_id' => 'nullable|integer',
            'subject' => 'required|string|max:200',
            'body' => 'required|string|max:2500',
            'kind' => 'required|in:message,info_request,form',
            'priority' => 'required|in:normal,urgent',
            'deadline' => 'nullable|date',
            'form_fields' => 'nullable|array|max:15',
            'form_fields.*' => 'string|max:160',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $targetId = (int) ($validated['target_club_id'] ?? 0);

        $targetClubs = $targetId > 0
            ? Club::where('id', $targetId)->get()
            : Club::orderBy('name')->get();

        if ($targetClubs->isEmpty()) {
            return response()->json(['success' => false, 'message' => 'Aucun club cible trouvé.'], 404);
        }

        $formFields = array_values(array_filter(array_map('trim', $validated['form_fields'] ?? [])));
        $senderName = $request->user()?->name ?? 'Agent Communication';
        $created = [];

        foreach ($targetClubs as $club) {
            $thread = [
                'id' => 'thr-'.bin2hex(random_bytes(5)),
                'reply_token' => 'msg-'.bin2hex(random_bytes(8)),
                'club_id' => $club->id,
                'club_name' => $club->name,
                'subject' => trim($validated['subject']),
                'kind' => $validated['kind'],
                'priority' => $validated['priority'],
                'deadline' => $validated['deadline'] ?? null,
                'form_fields' => $formFields,
                'form_answers' => [],
                'status' => 'open',
                'messages' => [
                    [
                        'id' => 'm-'.bin2hex(random_bytes(4)),
                        'sender_type' => 'agent',
                        'sender_name' => $senderName,
                        'body' => trim($validated['body']),
                        'attachment_url' => null,
                        'attachment_name' => null,
                        'created_at' => now()->toIso8601String(),
                    ],
                ],
                'created_at' => now()->toIso8601String(),
                'updated_at' => now()->toIso8601String(),
            ];
            array_unshift($store['threads'], $thread);
            $created[] = $thread;
        }

        $this->saveStore($institution, $store);

        $frontendUrl = rtrim((string) (config('app.frontend_url') ?: config('app.url') ?: 'https://erp.irsale.fr'), '/');
        $emailedCount = 0;
        foreach ($created as $thr) {
            $this->notifyClubPresident(
                $store['profiles'],
                (int) $thr['club_id'],
                (string) $thr['club_name'],
                $thr['kind'] === 'form' ? 'Nouveau formulaire à remplir' : 'Nouveau message Agent Communication',
                "Objet : {$thr['subject']} — Répondez directement depuis votre Espace Mon Club.",
                'club_message'
            );
            $sent = $this->sendClubEmailIfConfigured(
                $store['profiles'],
                (int) $thr['club_id'],
                (string) $thr['club_name'],
                (string) $thr['subject'],
                $thr['kind'] === 'form' ? 'Formulaire à compléter — Service Communication' : (string) $thr['subject'],
                (string) $validated['body'],
                'Répondre directement sur la plateforme',
                $frontendUrl.'/clubs-encg/message/'.$thr['reply_token'],
                $thr['deadline'] ?? null,
            );
            if ($sent) {
                $emailedCount++;
            }
        }

        return response()->json([
            'success' => true,
            'message' => count($created) > 1
                ? 'Demande envoyée à '.count($created).' clubs'.($emailedCount > 0 ? " ({$emailedCount} email(s) envoyé(s))." : '.')
                : 'Message envoyé au club avec succès'.($emailedCount > 0 ? ' (email envoyé au président).' : '.'),
            'data' => $created[0],
            'count' => count($created),
            'emailed_count' => $emailedCount,
        ], 201);
    }

    public function replyMessageThread(Request $request, string $threadId): JsonResponse
    {
        $validated = $request->validate([
            'body' => 'required|string|max:2500',
            'status' => 'sometimes|in:open,replied,closed',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $updated = null;

        foreach ($store['threads'] as &$thr) {
            if ((string) ($thr['id'] ?? '') === $threadId) {
                $thr['messages'] = is_array($thr['messages'] ?? null) ? $thr['messages'] : [];
                $thr['messages'][] = [
                    'id' => 'm-'.bin2hex(random_bytes(4)),
                    'sender_type' => 'agent',
                    'sender_name' => $request->user()?->name ?? 'Agent Communication',
                    'body' => trim($validated['body']),
                    'attachment_url' => null,
                    'attachment_name' => null,
                    'created_at' => now()->toIso8601String(),
                ];
                if (! empty($validated['status'])) {
                    $thr['status'] = $validated['status'];
                }
                $thr['updated_at'] = now()->toIso8601String();
                $updated = $thr;
                break;
            }
        }
        unset($thr);

        if (! $updated) {
            return response()->json(['success' => false, 'message' => 'Conversation introuvable.'], 404);
        }

        $this->saveStore($institution, $store);

        $this->notifyClubPresident(
            $store['profiles'],
            (int) ($updated['club_id'] ?? 0),
            (string) ($updated['club_name'] ?? 'Club ENCG'),
            'Réponse Service Communication',
            "Nouvelle réponse sur « {$updated['subject']} » : ".Str::limit((string) $validated['body'], 100),
            'club_message'
        );

        return response()->json(['success' => true, 'data' => $updated]);
    }

    public function updateMessageThreadStatus(Request $request, string $threadId): JsonResponse
    {
        $validated = $request->validate([
            'status' => 'required|in:open,replied,closed',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $found = false;

        foreach ($store['threads'] as &$thr) {
            if ((string) ($thr['id'] ?? '') === $threadId) {
                $thr['status'] = $validated['status'];
                $thr['updated_at'] = now()->toIso8601String();
                $found = true;
                break;
            }
        }
        unset($thr);

        if (! $found) {
            return response()->json(['success' => false, 'message' => 'Conversation introuvable.'], 404);
        }

        $this->saveStore($institution, $store);

        return response()->json(['success' => true, 'message' => 'Statut mis à jour.']);
    }

    private function findThreadByToken(string $token): ?array
    {
        foreach (Institution::all() as $institution) {
            $store = $this->getStore($institution);
            foreach ($store['threads'] as $idx => $thr) {
                if ((string) ($thr['reply_token'] ?? '') === $token) {
                    return [$institution, $store, $idx, $thr];
                }
            }
        }

        return null;
    }

    public function publicThreadInfo(string $token): JsonResponse
    {
        $found = $this->findThreadByToken($token);
        if (! $found) {
            return response()->json(['success' => false, 'message' => 'Lien de conversation introuvable ou expiré.'], 404);
        }

        [, $store, , $thr] = $found;
        $prof = is_array($store['profiles'][(string) ($thr['club_id'] ?? 0)] ?? null)
            ? $store['profiles'][(string) ($thr['club_id'] ?? 0)]
            : [];

        return response()->json([
            'success' => true,
            'data' => array_merge($thr, [
                'club_logo_url' => $prof['logo_url'] ?? null,
                'club_slogan' => $prof['slogan'] ?? '',
            ]),
        ]);
    }

    public function publicThreadReply(Request $request, string $token): JsonResponse
    {
        $validated = $request->validate([
            'sender_name' => 'required|string|max:120',
            'body' => 'required|string|max:2500',
            'form_answers' => 'nullable',
            'attachment' => 'nullable|file|mimes:pdf,jpg,jpeg,png,webp,doc,docx,xls,xlsx|max:6144',
        ]);

        $found = $this->findThreadByToken($token);
        if (! $found) {
            return response()->json(['success' => false, 'message' => 'Conversation introuvable.'], 404);
        }

        [$institution, $store, $idx, $thr] = $found;
        if (($thr['status'] ?? '') === 'closed') {
            return response()->json(['success' => false, 'message' => 'Cette demande est clôturée par le Service Communication.'], 422);
        }

        $attUrl = null;
        $attName = null;
        if ($request->hasFile('attachment')) {
            $file = $request->file('attachment');
            $ext = strtolower($file->getClientOriginalExtension() ?: 'pdf');
            $path = "clubs/messages/{$thr['id']}/".Str::uuid().'.'.$ext;
            Storage::disk('public')->put($path, file_get_contents($file->getRealPath()));
            $attUrl = '/storage/'.$path;
            $attName = $file->getClientOriginalName();
        }

        $answers = $request->input('form_answers');
        if (is_string($answers)) {
            $decoded = json_decode($answers, true);
            $answers = is_array($decoded) ? $decoded : [];
        }
        if (is_array($answers) && ! empty($answers)) {
            $thr['form_answers'] = array_merge(is_array($thr['form_answers'] ?? null) ? $thr['form_answers'] : [], $answers);
        }

        $thr['messages'] = is_array($thr['messages'] ?? null) ? $thr['messages'] : [];
        $thr['messages'][] = [
            'id' => 'm-'.bin2hex(random_bytes(4)),
            'sender_type' => 'club',
            'sender_name' => trim($validated['sender_name']),
            'body' => trim($validated['body']),
            'attachment_url' => $attUrl,
            'attachment_name' => $attName,
            'created_at' => now()->toIso8601String(),
        ];
        $thr['status'] = 'replied';
        $thr['updated_at'] = now()->toIso8601String();

        $store['threads'][$idx] = $thr;
        $this->saveStore($institution, $store);

        // Notify Agent Communication in-app
        $this->notifyCommunicationAgentsEvent(
            (string) ($thr['club_name'] ?? 'Club ENCG'),
            'Réponse club reçue 💬',
            "{$validated['sender_name']} ({$thr['club_name']}) a répondu sur « {$thr['subject']} » : ".Str::limit(trim($validated['body']), 110),
            'club_message_reply'
        );

        return response()->json([
            'success' => true,
            'message' => 'Votre réponse a bien été transmise à l’Agent Communication !',
            'data' => $thr,
        ], 201);
    }

    // ──────────────────────────────────────────────────────────────────────────
    // CLUB MEMBER PVC BADGE PDF, ACCOUNTING EXCEL .XLSX, EQUIPMENT STOCK,
    // CLUB AWARDS VOTING & CAMPUS TV KIOSK DISPLAY
    // ──────────────────────────────────────────────────────────────────────────

    public function downloadMemberBadgePdf(Request $request, int $clubId)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $overview = $this->buildOverviewData($institution);
        $club = collect($overview['clubs'])->firstWhere('id', $clubId);
        abort_if(! $club, 404, 'Club introuvable.');

        $memberName = trim((string) $request->query('name', $club['president_name'] ?? 'Membre Bureau'));
        $memberRole = trim((string) $request->query('role', 'Président du Club'));
        $memberCne = strtoupper(trim((string) $request->query('cne', '')));
        $academicYear = date('m') >= 9 ? date('Y').'-'.(date('Y') + 1) : (date('Y') - 1).'-'.date('Y');
        $badgeRef = 'BDG-'.str_pad((string) $clubId, 2, '0', STR_PAD_LEFT).'-'.strtoupper(substr(md5($clubId.$memberName.$memberRole), 0, 6));
        $frontendUrl = rtrim((string) (config('app.frontend_url') ?: 'https://erp.irsale.fr'), '/');

        $pdf = Pdf::loadView('pdf.club_member_badge', [
            'club' => $club,
            'memberName' => $memberName,
            'memberRole' => $memberRole,
            'memberCne' => $memberCne,
            'academicYear' => $academicYear,
            'badgeRef' => $badgeRef,
            'qrBase64' => $this->makeQrDataUri($frontendUrl.'/clubs-encg', 90),
            'clubLogoBase64' => $this->publicImageToBase64($club['logo_url'] ?? null),
            'encgLogoBase64' => $this->localAssetToBase64('images/encg-fes-logo.png'),
        ])->setPaper([0, 0, 242.65, 153.07], 'portrait')->setOptions(['isRemoteEnabled' => true]);

        return $pdf->stream('Badge_Club_'.Str::slug($memberName).'.pdf');
    }

    public function exportBudgetsExcel(Request $request)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $overview = $this->buildOverviewData($institution);

        $spreadsheet = new Spreadsheet;

        $sheet1 = $spreadsheet->getActiveSheet();
        $sheet1->setTitle('Budgets & Classement');
        $headers1 = ['Rang', 'Club', 'Genre', 'Président', 'Activités Réalisées', 'Participants', 'Note ★', 'Score', 'Dotation ENCG (DH)', 'Sponsoring (DH)', 'Budget Global (DH)', 'Dépensé (DH)', 'Reliquat (DH)'];
        $sheet1->fromArray($headers1, null, 'A1');
        $sheet1->getStyle('A1:M1')->applyFromArray([
            'font' => ['bold' => true, 'color' => ['rgb' => 'FFFFFF']],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => '0C2340']],
        ]);

        $r = 2;
        foreach ($overview['clubs'] as $c) {
            $sheet1->fromArray([
                $c['rank'],
                $c['name'],
                $c['category'],
                $c['president_name'],
                $c['activities_completed'],
                $c['total_participants'],
                $c['avg_rating'],
                $c['activity_score'],
                $c['allocated_budget_dh'],
                $c['sponsoring_dh'],
                $c['total_budget_dh'],
                $c['total_spent_dh'],
                $c['remaining_budget_dh'],
            ], null, 'A'.$r);
            $r++;
        }
        foreach (range('A', 'M') as $col) {
            $sheet1->getColumnDimension($col)->setAutoSize(true);
        }

        $sheet2 = $spreadsheet->createSheet();
        $sheet2->setTitle('Détail Dépenses');
        $headers2 = ['Date', 'Club', 'Événement', 'Catégorie', 'Libellé Dépense', 'Réf. Facture / Reçu', 'Montant (DH)', 'Enregistré par'];
        $sheet2->fromArray($headers2, null, 'A1');
        $sheet2->getStyle('A1:H1')->applyFromArray([
            'font' => ['bold' => true, 'color' => ['rgb' => 'FFFFFF']],
            'fill' => ['fillType' => Fill::FILL_SOLID, 'startColor' => ['rgb' => '0C2340']],
        ]);

        $r2 = 2;
        foreach ($overview['activities'] as $act) {
            foreach ($act['expenses'] ?? [] as $exp) {
                $sheet2->fromArray([
                    $exp['expense_date'] ?? $act['event_date'],
                    $act['club_name'],
                    $act['title'],
                    $exp['category'] ?? '',
                    $exp['label'] ?? '',
                    $exp['receipt_ref'] ?? '',
                    $exp['amount_dh'] ?? 0,
                    $exp['recorded_by'] ?? '',
                ], null, 'A'.$r2);
                $r2++;
            }
        }
        foreach (range('A', 'H') as $col) {
            $sheet2->getColumnDimension($col)->setAutoSize(true);
        }

        $tmpFile = tempnam(sys_get_temp_dir(), 'clubs_budget_').'.xlsx';
        (new Xlsx($spreadsheet))->save($tmpFile);
        $content = (string) file_get_contents($tmpFile);
        @unlink($tmpFile);

        return response($content, 200, [
            'Content-Type' => 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition' => 'attachment; filename="Bilan_Budgets_Depenses_Clubs_ENCG_Fes_'.date('Y').'.xlsx"',
        ]);
    }

    public function storeEquipment(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:140',
            'category' => 'required|string|max:80',
            'quantity' => 'required|integer|min:1|max:500',
            'condition' => 'nullable|string|max:60',
            'notes' => 'nullable|string|max:300',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $item = [
            'id' => 'eq-'.bin2hex(random_bytes(5)),
            'name' => trim($validated['name']),
            'category' => trim($validated['category']),
            'quantity' => (int) $validated['quantity'],
            'condition' => trim((string) ($validated['condition'] ?? 'Bon état')),
            'notes' => trim((string) ($validated['notes'] ?? '')),
            'status' => 'available',
            'loaned_club_id' => null,
            'loaned_club_name' => null,
            'borrower_name' => null,
            'loaned_at' => null,
            'due_date' => null,
        ];
        array_unshift($store['equipment'], $item);
        $this->saveStore($institution, $store);

        return response()->json(['success' => true, 'data' => $item], 201);
    }

    public function loanEquipment(Request $request, string $equipmentId): JsonResponse
    {
        $validated = $request->validate([
            'club_id' => 'required|integer|exists:clubs,id',
            'borrower_name' => 'required|string|max:120',
            'due_date' => 'required|date',
        ]);

        $club = Club::findOrFail($validated['club_id']);
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $found = false;

        foreach ($store['equipment'] as &$eq) {
            if ((string) ($eq['id'] ?? '') === $equipmentId) {
                $eq['status'] = 'loaned';
                $eq['loaned_club_id'] = $club->id;
                $eq['loaned_club_name'] = $club->name;
                $eq['borrower_name'] = trim($validated['borrower_name']);
                $eq['loaned_at'] = now()->format('Y-m-d');
                $eq['due_date'] = $validated['due_date'];
                $found = true;
                break;
            }
        }
        unset($eq);

        if (! $found) {
            return response()->json(['success' => false, 'message' => 'Équipement introuvable.'], 404);
        }

        $this->saveStore($institution, $store);

        return response()->json(['success' => true, 'message' => 'Prêt enregistré.']);
    }

    public function returnEquipment(Request $request, string $equipmentId): JsonResponse
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);

        foreach ($store['equipment'] as &$eq) {
            if ((string) ($eq['id'] ?? '') === $equipmentId) {
                $eq['status'] = 'available';
                $eq['loaned_club_id'] = null;
                $eq['loaned_club_name'] = null;
                $eq['borrower_name'] = null;
                $eq['loaned_at'] = null;
                $eq['due_date'] = null;
                break;
            }
        }
        unset($eq);

        $this->saveStore($institution, $store);

        return response()->json(['success' => true, 'message' => 'Retour matériel confirmé.']);
    }

    public function deleteEquipment(Request $request, string $equipmentId): JsonResponse
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $store['equipment'] = array_values(array_filter(
            $store['equipment'],
            fn ($e) => (string) ($e['id'] ?? '') !== $equipmentId
        ));
        $this->saveStore($institution, $store);

        return response()->json(['success' => true]);
    }

    public function publicVoteAward(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'club_id' => 'required|integer|exists:clubs,id',
            'voter_cne' => 'required|string|min:5|max:30',
        ]);

        $club = Club::findOrFail($validated['club_id']);
        $institution = Institution::find($club->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $normCne = strtoupper(preg_replace('/\s+/', '', trim($validated['voter_cne'])));

        foreach ($store['award_votes'] as $v) {
            if (strtoupper((string) ($v['voter_cne'] ?? '')) === $normCne) {
                return response()->json([
                    'success' => false,
                    'message' => 'Ce CNE a déjà voté pour les ENCG Fès Club Awards cette année.',
                ], 422);
            }
        }

        $store['award_votes'][] = [
            'club_id' => $club->id,
            'club_name' => $club->name,
            'voter_cne' => $normCne,
            'voted_at' => now()->toIso8601String(),
        ];
        $this->saveStore($institution, $store);

        return response()->json([
            'success' => true,
            'message' => "Vote enregistré pour « {$club->name} » ! Merci pour votre participation aux ENCG Fès Club Awards.",
        ], 201);
    }

    public function publicTvDisplay(): JsonResponse
    {
        $institution = Institution::first();
        if (! $institution) {
            return response()->json(['success' => true, 'data' => ['events' => [], 'top_clubs' => [], 'awards_top' => []]]);
        }

        $overview = $this->buildOverviewData($institution);
        $events = array_values(array_map(fn ($a) => [
            'id' => $a['id'],
            'title' => $a['title'],
            'club_name' => $a['club_name'],
            'club_logo_url' => $a['club_logo_url'] ?? null,
            'event_date' => $a['event_date'],
            'start_time' => $a['start_time'],
            'location' => $a['location'],
            'poster_url' => $a['poster_status'] === 'approved' ? $a['poster_url'] : null,
            'checkin_url' => $a['checkin_url'],
            'participants_count' => (int) $a['participants_count'] + (int) $a['external_guests_count'],
        ], array_filter($overview['activities'], fn ($a) => in_array($a['status'] ?? '', ['approved', 'completed'], true))));

        $awardsSorted = $overview['clubs'];
        usort($awardsSorted, fn ($a, $b) => ($b['award_score'] ?? 0) <=> ($a['award_score'] ?? 0));

        $announcements = [];
        try {
            $announcements = Announcement::query()
                ->where('is_published', true)
                ->where(function ($q) {
                    $q->whereNull('expires_at')->orWhere('expires_at', '>=', now());
                })
                ->orderByDesc('is_pinned')
                ->latest('published_at')
                ->latest('created_at')
                ->limit(6)
                ->get(['id', 'title', 'body', 'type', 'is_pinned', 'published_at', 'created_at'])
                ->map(fn ($ann) => [
                    'id' => (string) $ann->id,
                    'title' => (string) $ann->title,
                    'body' => Str::limit(strip_tags((string) $ann->body), 180),
                    'type' => (string) ($ann->type ?: 'info'),
                    'is_pinned' => (bool) $ann->is_pinned,
                    'date' => optional($ann->published_at ?? $ann->created_at)->format('d/m/Y H:i'),
                ])
                ->values()
                ->all();
        } catch (\Throwable) {
            $announcements = [];
        }

        $roomUpdates = [];
        try {
            $roomUpdates = RoomBooking::query()
                ->where('status', 'approved')
                ->where('end_time', '>=', now()->startOfDay())
                ->orderBy('start_time')
                ->limit(6)
                ->get(['id', 'room_name', 'purpose', 'start_time', 'end_time'])
                ->map(fn ($rb) => [
                    'id' => (string) $rb->id,
                    'room_name' => (string) ($rb->room_name ?: 'Amphithéâtre ENCG'),
                    'purpose' => Str::limit((string) $rb->purpose, 90),
                    'date' => optional($rb->start_time)->format('d/m/Y'),
                    'slot' => trim((optional($rb->start_time)->format('H:i') ?? '').' - '.(optional($rb->end_time)->format('H:i') ?? '')),
                ])
                ->values()
                ->all();
        } catch (\Throwable) {
            $roomUpdates = [];
        }

        return response()->json([
            'success' => true,
            'data' => [
                'events' => array_slice($events, 0, 8),
                'top_clubs' => array_slice($overview['clubs'], 0, 3),
                'awards_top' => array_slice($awardsSorted, 0, 3),
                'total_votes' => $overview['kpis']['total_award_votes'] ?? 0,
                'announcements' => $announcements,
                'room_updates' => $roomUpdates,
                'tv_config' => AdminCampusTvController::loadConfig($institution),
            ],
        ]);
    }

    public function downloadEquipmentDischargePdf(Request $request, string $equipmentId)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $equipment = collect($store['equipment'])->firstWhere('id', $equipmentId);
        abort_if(! $equipment, 404, 'Équipement introuvable.');

        $ref = 'DECH-MAT-'.date('Y').'-'.strtoupper(substr(md5($equipmentId), 0, 6));
        $pdf = Pdf::loadView('pdf.club_equipment_discharge', [
            'equipment' => $equipment,
            'ref' => $ref,
            'dateIssued' => now()->format('d/m/Y'),
        ])->setPaper('a4', 'portrait');

        return $pdf->stream('Bon_Decharge_Materiel_'.Str::slug($equipment['name'] ?? 'materiel').'.pdf');
    }

    public function downloadAttendanceListPdf(Request $request, string $activityId)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $overview = $this->buildOverviewData($institution);
        $activity = collect($overview['activities'])->firstWhere('id', $activityId);
        abort_if(! $activity, 404, 'Activité introuvable.');
        abort_if(! in_array($activity['status'] ?? '', ['approved', 'completed'], true), 403, 'L’activité doit être approuvée par l’Agent Communication avant de générer une autorisation officielle.');

        $pdf = Pdf::loadView('pdf.club_attendance_list', [
            'activity' => $activity,
            'attendees' => $activity['attendees'] ?? [],
            'dateIssued' => now()->format('d/m/Y'),
        ])->setPaper('a4', 'portrait');

        return $pdf->stream('Liste_Presence_'.Str::slug($activity['title'] ?? 'event').'.pdf');
    }

    public function exportAttendanceCsv(Request $request, string $activityId)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $overview = $this->buildOverviewData($institution);
        $activity = collect($overview['activities'])->firstWhere('id', $activityId);
        abort_if(! $activity, 404, 'Activité introuvable.');
        abort_if(! in_array($activity['status'] ?? '', ['approved', 'completed'], true), 403, 'L’activité doit être approuvée par l’Agent Communication avant de générer une autorisation officielle.');

        $lines = ["\xEF\xBB\xBFNom Complet;CNE / CIN;Filiere / Organisme;Categorie;Statut Presence;Reference / Billet;Date"];
        $presentEmails = [];
        foreach ($activity['attendees'] ?? [] as $att) {
            $em = mb_strtolower(trim((string) ($att['email'] ?? '')));
            if ($em !== '') {
                $presentEmails[$em] = true;
            }
            $lines[] = implode(';', [
                str_replace(';', ',', (string) ($att['full_name'] ?? '')),
                str_replace(';', ',', (string) ($att['cne_or_cin'] ?? '')),
                str_replace(';', ',', (string) ($att['filiere_or_org'] ?? '')),
                ($att['attendee_type'] ?? 'student') === 'student' ? 'Etudiant' : 'Invite',
                'Present',
                (string) ($att['ref'] ?? ''),
                (string) ($att['checked_in_at'] ?? ''),
            ]);
        }
        foreach ($activity['registrations'] ?? [] as $reg) {
            if (! empty($reg['checked_in'])) {
                continue;
            }
            $em = mb_strtolower(trim((string) ($reg['email'] ?? '')));
            if ($em !== '' && isset($presentEmails[$em])) {
                continue;
            }
            $lines[] = implode(';', [
                str_replace(';', ',', (string) ($reg['full_name'] ?? '')),
                str_replace(';', ',', (string) ($reg['cne_or_cin'] ?? '')),
                str_replace(';', ',', (string) (($reg['institution_or_org'] ?? '').' '.($reg['filiere_or_dept'] ?? ''))),
                (string) ($reg['participant_status'] ?? 'student'),
                'Absent (Pre-inscrit)',
                (string) ($reg['ticket_code'] ?? ''),
                (string) ($reg['registered_at'] ?? ''),
            ]);
        }

        return response(implode("\n", $lines), 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="Liste_Presence_'.Str::slug($activity['title'] ?? 'event').'.csv"',
        ]);
    }

    // ──────────────────────────────────────────────────────────────────────────
    // STUDENT CLUB PRESIDENT & VICE-PRESIDENT PORTAL ("Mon Club — Bureau")
    // + CLUB CREATION WORKFLOW & EXECUTIVE BUREAU NOMINATIONS
    // ──────────────────────────────────────────────────────────────────────────

    private function resolveClubBureauAccess(Institution $institution, User $user): ?array
    {
        $store = $this->getStore($institution);
        $email = mb_strtolower(trim((string) $user->email));
        if ($email === '') {
            return null;
        }
        foreach ($store['profiles'] as $cid => $prof) {
            if (mb_strtolower(trim((string) ($prof['president_email'] ?? ''))) === $email) {
                return ['club_id' => (int) $cid, 'role' => 'president'];
            }
            if (mb_strtolower(trim((string) ($prof['vice_president_email'] ?? ''))) === $email) {
                return ['club_id' => (int) $cid, 'role' => 'vice_president'];
            }
            foreach (is_array($prof['bureau'] ?? null) ? $prof['bureau'] : [] as $member) {
                if (mb_strtolower(trim((string) ($member['email'] ?? ''))) === $email) {
                    return [
                        'club_id' => (int) $cid,
                        'role' => ($member['role_key'] ?? '') === 'vice_president' ? 'vice_president' : 'bureau_member',
                        'role_label' => $member['role_label'] ?? 'Membre Bureau',
                    ];
                }
            }
        }

        return null;
    }

    public function searchStudents(Request $request): JsonResponse
    {
        $q = trim((string) $request->query('q', ''));
        $query = User::whereHas('roles', fn ($r) => $r->where('name', 'student'))
            ->select(['id', 'name', 'email']);

        if ($q !== '') {
            $query->where(function ($sub) use ($q) {
                $sub->where('name', 'ilike', "%{$q}%")
                    ->orWhere('email', 'ilike', "%{$q}%");
            });
        }

        return response()->json([
            'success' => true,
            'data' => $query->orderBy('name')->limit(25)->get(),
        ]);
    }

    public function studentRequestClubCreation(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'request_type' => 'nullable|in:creation,renewal',
            'club_id' => 'nullable|integer',
            'name' => 'required|string|max:160',
            'domiciled_at_encgf' => 'nullable|boolean',
            'genre' => 'nullable|string|max:100',
            'slogan' => 'nullable|string|max:200',
            'description' => 'required|string|max:2500',
            'creation_date' => 'nullable|date',
            'objectives' => 'nullable|string|max:1000',
            'submitted_by_name' => 'nullable|string|max:160',
            'cin_number' => 'nullable|string|max:40',
            'phone' => 'nullable|string|max:40',
            'academic_email' => 'nullable|email|max:160',
            'proposed_president_email' => 'nullable|email|max:140',
            'cin_copy' => 'nullable|file|mimes:pdf,jpg,jpeg,png,webp|max:10240',
            'members_list_file' => 'nullable|file|mimes:pdf,doc,docx,xls,xlsx|max:10240',
        ]);

        $user = $request->user();
        $institution = Institution::find($user->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);

        $requestType = ($validated['request_type'] ?? 'creation') === 'renewal' ? 'renewal' : 'creation';
        $cinCopyUrl = null;
        if ($request->hasFile('cin_copy')) {
            $p = $request->file('cin_copy')->store('clubs/creation-docs', 'public');
            $cinCopyUrl = '/storage/'.$p;
        }
        $membersListUrl = null;
        if ($request->hasFile('members_list_file')) {
            $p = $request->file('members_list_file')->store('clubs/creation-docs', 'public');
            $membersListUrl = '/storage/'.$p;
        }

        $submitterName = trim((string) ($validated['submitted_by_name'] ?? '')) ?: $user->name;
        $academicEmail = trim((string) ($validated['academic_email'] ?? '')) ?: $user->email;

        $reqItem = [
            'id' => 'creq-'.bin2hex(random_bytes(5)),
            'request_type' => $requestType,
            'club_id' => ! empty($validated['club_id']) ? (int) $validated['club_id'] : null,
            'name' => trim($validated['name']),
            'domiciled_at_encgf' => $request->has('domiciled_at_encgf') ? (bool) $request->boolean('domiciled_at_encgf') : true,
            'genre' => trim((string) ($validated['genre'] ?? 'Entrepreneuriat & Finance')),
            'slogan' => trim((string) ($validated['slogan'] ?? '')),
            'description' => trim($validated['description']),
            'creation_date' => trim((string) ($validated['creation_date'] ?? date('Y-m-d'))),
            'objectives' => trim((string) ($validated['objectives'] ?? '')),
            'requested_by_user_id' => $user->id,
            'requested_by_name' => $submitterName,
            'requested_by_email' => $academicEmail,
            'cin_number' => strtoupper(trim((string) ($validated['cin_number'] ?? ''))),
            'cin_copy_url' => $cinCopyUrl,
            'phone' => trim((string) ($validated['phone'] ?? '')),
            'academic_email' => $academicEmail,
            'members_list_url' => $membersListUrl,
            'academic_year' => '2026/2027',
            'proposed_president_email' => trim((string) ($validated['proposed_president_email'] ?? $academicEmail)),
            'status' => 'pending',
            'admin_note' => '',
            'created_club_id' => null,
            'created_at' => now()->toIso8601String(),
        ];

        array_unshift($store['creation_requests'], $reqItem);
        $this->saveStore($institution, $store);

        $typeLabel = $requestType === 'renewal' ? 'renouvellement' : 'création';
        $this->notifyCommunicationAgentsEvent(
            $reqItem['name'],
            $requestType === 'renewal' ? 'Demande de renouvellement de club 🔄' : 'Demande de création de club ✨',
            "{$submitterName} a déposé une demande de {$typeLabel} du club « {$reqItem['name']} » (2026/2027). En attente de validation et désignation du Président.",
            'club_creation_request'
        );

        return response()->json([
            'success' => true,
            'message' => $requestType === 'renewal'
                ? 'Demande de renouvellement du club transmise à l’Agent Communication !'
                : 'Demande de création de club envoyée à l’Agent Communication pour approbation et désignation du Président.',
            'data' => $reqItem,
        ], 201);
    }

    public function reviewClubCreationRequest(Request $request, string $reqId): JsonResponse
    {
        $validated = $request->validate([
            'decision' => 'required|in:approved,rejected',
            'president_email' => 'required_if:decision,approved|nullable|email|max:140',
            'president_name' => 'nullable|string|max:140',
            'allocated_budget_dh' => 'nullable|numeric|min:0|max:5000000',
            'admin_note' => 'nullable|string|max:600',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $updated = null;
        $createdClub = null;

        foreach ($store['creation_requests'] as &$cr) {
            if ((string) ($cr['id'] ?? '') === $reqId) {
                $cr['status'] = $validated['decision'];
                $cr['admin_note'] = trim((string) ($validated['admin_note'] ?? ''));
                $cr['reviewed_by'] = $request->user()?->name ?? 'Agent Communication';
                $cr['reviewed_at'] = now()->toIso8601String();

                if ($validated['decision'] === 'approved') {
                    $presEmail = mb_strtolower(trim((string) $validated['president_email']));
                    $presUser = User::whereRaw('LOWER(email) = ?', [$presEmail])->first();
                    $presName = trim((string) ($validated['president_name'] ?: ($presUser?->name ?: ($cr['requested_by_name'] ?? 'Président du Club'))));
                    $isRenewal = ($cr['request_type'] ?? 'creation') === 'renewal';

                    $existingClub = null;
                    if ($isRenewal && ! empty($cr['club_id'])) {
                        $existingClub = Club::find((int) $cr['club_id']);
                    }
                    if ($isRenewal && ! $existingClub) {
                        $existingClub = Club::where('institution_id', $institution->id)
                            ->whereRaw('LOWER(name) = ?', [mb_strtolower((string) ($cr['name'] ?? ''))])
                            ->first();
                    }

                    if ($existingClub) {
                        $existingClub->description = $cr['description'] ?: $existingClub->description;
                        if (Schema::hasColumn('clubs', 'president_name')) {
                            $existingClub->president_name = $presName;
                        }
                        if (Schema::hasColumn('clubs', 'is_active')) {
                            $existingClub->is_active = true;
                        }
                        $existingClub->save();
                        $createdClub = $existingClub;
                    } else {
                        $attrs = [
                            'institution_id' => $institution->id,
                            'name' => $cr['name'],
                            'description' => $cr['description'],
                        ];
                        if (Schema::hasColumn('clubs', 'category')) {
                            $attrs['category'] = $cr['genre'] ?? 'Entrepreneuriat & Finance';
                        }
                        if (Schema::hasColumn('clubs', 'president_name')) {
                            $attrs['president_name'] = $presName;
                        }
                        if (Schema::hasColumn('clubs', 'is_active')) {
                            $attrs['is_active'] = true;
                        }
                        $createdClub = Club::create($attrs);
                    }

                    $cr['created_club_id'] = $createdClub->id;
                    $cr['assigned_president_name'] = $presName;
                    $cr['assigned_president_email'] = $presEmail;

                    $existingProfile = is_array($store['profiles'][(string) $createdClub->id] ?? null)
                        ? $store['profiles'][(string) $createdClub->id]
                        : [];
                    $store['profiles'][(string) $createdClub->id] = array_merge($existingProfile, [
                        'genre' => $cr['genre'] ?? ($existingProfile['genre'] ?? 'Entrepreneuriat & Finance'),
                        'slogan' => $cr['slogan'] ?? ($existingProfile['slogan'] ?? ''),
                        'description' => $cr['description'] ?: ($existingProfile['description'] ?? ''),
                        'domiciled_at_encgf' => (bool) ($cr['domiciled_at_encgf'] ?? true),
                        'creation_date' => $cr['creation_date'] ?? ($existingProfile['creation_date'] ?? date('Y-m-d')),
                        'president_name' => $presName,
                        'president_email' => $presEmail,
                        'president_phone' => $cr['phone'] ?? ($existingProfile['president_phone'] ?? ''),
                        'president_cin' => $cr['cin_number'] ?? ($existingProfile['president_cin'] ?? ''),
                        'cin_copy_url' => $cr['cin_copy_url'] ?? ($existingProfile['cin_copy_url'] ?? null),
                        'members_list_url' => $cr['members_list_url'] ?? ($existingProfile['members_list_url'] ?? null),
                        'renewed_for_year' => $cr['academic_year'] ?? '2026/2027',
                        'bureau' => is_array($existingProfile['bureau'] ?? null) ? $existingProfile['bureau'] : [],
                        'founded_year' => ! empty($cr['creation_date']) ? substr((string) $cr['creation_date'], 0, 4) : ($existingProfile['founded_year'] ?? date('Y')),
                        'accent_color' => $existingProfile['accent_color'] ?? '#0c2340',
                        'is_active' => true,
                        'updated_at' => now()->toIso8601String(),
                    ]);

                    if (! isset($store['budgets'][(string) $createdClub->id])) {
                        $store['budgets'][(string) $createdClub->id] = [
                            'allocated_budget_dh' => round((float) ($validated['allocated_budget_dh'] ?? 15000), 2),
                            'sponsoring_dh' => 0,
                            'notes' => $isRenewal ? 'Renouvellement 2026/2027' : 'Dotation initiale à la création du club',
                            'updated_at' => now()->toIso8601String(),
                        ];
                    }
                }

                $updated = $cr;
                break;
            }
        }
        unset($cr);

        if (! $updated) {
            return response()->json(['success' => false, 'message' => 'Demande introuvable.'], 404);
        }

        $this->saveStore($institution, $store);

        if ($createdClub) {
            $this->notifyClubPresident(
                $store['profiles'],
                $createdClub->id,
                $createdClub->name,
                'Félicitations ! Vous êtes désigné(e) Président(e) du Club',
                "L'Agent Communication a approuvé le club « {$createdClub->name} » et vous a officiellement désigné(e) Président(e). Rendez-vous sur Mon Club (Bureau) pour nommer votre Vice-Président, Secrétaire Général et Community Manager.",
                'club_created'
            );
        } elseif (! empty($updated['requested_by_user_id'])) {
            $reqUser = User::find((int) $updated['requested_by_user_id']);
            if ($reqUser) {
                $reqUser->notify(new ClubStudentNotification(
                    title: 'Demande de création de club non retenue',
                    message: "Votre demande pour « {$updated['name']} » : ".($updated['admin_note'] ?: 'Merci de contacter le Service Communication.'),
                    clubName: (string) $updated['name'],
                    category: 'club_rejected'
                ));
            }
        }

        return response()->json([
            'success' => true,
            'message' => $createdClub
                ? "Club « {$createdClub->name} » approuvé et Président désigné avec succès !"
                : 'Demande de création refusée.',
            'data' => $updated,
        ]);
    }

    public function assignClubPresident(Request $request, int $clubId): JsonResponse
    {
        $validated = $request->validate([
            'president_email' => 'required|email|max:140',
            'president_name' => 'nullable|string|max:140',
        ]);

        $club = Club::findOrFail($clubId);
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);

        $presEmail = mb_strtolower(trim($validated['president_email']));
        $presUser = User::whereRaw('LOWER(email) = ?', [$presEmail])->first();
        $presName = trim((string) ($validated['president_name'] ?: ($presUser?->name ?: 'Président du Club')));

        if (Schema::hasColumn('clubs', 'president_name')) {
            $club->president_name = $presName;
            $club->save();
        }

        $existing = is_array($store['profiles'][(string) $clubId] ?? null) ? $store['profiles'][(string) $clubId] : [];
        $store['profiles'][(string) $clubId] = array_merge($existing, [
            'president_name' => $presName,
            'president_email' => $presEmail,
            'updated_at' => now()->toIso8601String(),
        ]);
        $this->saveStore($institution, $store);

        $this->notifyClubPresident(
            $store['profiles'],
            $club->id,
            $club->name,
            'Nomination Officielle — Président(e) de Club',
            "Vous avez été affecté(e) Président(e) du club « {$club->name} » par l'Agent Communication. Vous pouvez maintenant composer votre Bureau Exécutif.",
            'club_president_assigned'
        );

        return response()->json([
            'success' => true,
            'message' => "{$presName} désigné(e) Président(e) de « {$club->name} ».",
        ]);
    }

    public function studentMyClub(Request $request): JsonResponse
    {
        $user = $request->user();
        $institution = Institution::find($user->institution_id ?? 1) ?? Institution::first();
        if (! $institution) {
            return response()->json(['success' => true, 'data' => ['is_president' => false, 'bureau_role' => null, 'my_creation_requests' => []]]);
        }

        $overview = $this->buildOverviewData($institution);
        $myCreationRequests = array_values(array_filter(
            $overview['creation_requests'],
            fn ($r) => (int) ($r['requested_by_user_id'] ?? 0) === (int) $user->id
        ));

        $availableClubsList = array_map(fn ($c) => [
            'id' => $c['id'],
            'name' => $c['name'],
            'category' => $c['category'] ?? '',
            'founded_year' => $c['founded_year'] ?? '',
        ], $overview['clubs'] ?? []);

        $access = $this->resolveClubBureauAccess($institution, $user);
        if (! $access) {
            return response()->json([
                'success' => true,
                'data' => [
                    'is_president' => false,
                    'bureau_role' => null,
                    'my_creation_requests' => $myCreationRequests,
                    'available_clubs' => $availableClubsList,
                    'student_profile' => [
                        'name' => $user->name,
                        'email' => $user->email,
                        'phone' => $user->phone ?? '',
                        'cin' => $user->student?->cin ?? '',
                    ],
                ],
            ]);
        }

        $clubId = $access['club_id'];
        $club = collect($overview['clubs'])->firstWhere('id', $clubId);

        return response()->json([
            'success' => true,
            'data' => [
                'is_president' => $access['role'] === 'president',
                'is_vice_president' => $access['role'] === 'vice_president',
                'bureau_role' => $access['role'],
                'bureau_role_label' => $access['role'] === 'president' ? 'Président(e)' : ($access['role'] === 'vice_president' ? 'Vice-Président(e) (Suppléant)' : ($access['role_label'] ?? 'Membre Bureau')),
                'club' => $club,
                'activities' => array_values(array_filter($overview['activities'], fn ($a) => (int) ($a['club_id'] ?? 0) === $clubId)),
                'applications' => array_values(array_filter($overview['applications'], fn ($a) => (int) ($a['club_id'] ?? 0) === $clubId)),
                'threads' => array_values(array_filter($overview['threads'], fn ($t) => (int) ($t['club_id'] ?? 0) === $clubId)),
                'equipment' => array_values(array_filter($overview['equipment'], fn ($e) => (int) ($e['loaned_club_id'] ?? 0) === $clubId)),
                'my_creation_requests' => $myCreationRequests,
                'passation_requests' => array_values(array_filter($overview['passation_requests'] ?? [], fn ($p) => (int) ($p['club_id'] ?? 0) === $clubId)),
                'annual_programs' => array_values(array_filter($overview['annual_programs'] ?? [], fn ($ap) => (int) ($ap['club_id'] ?? 0) === $clubId)),
                'campus_rooms' => $overview['campus_rooms'] ?? [],
            ],
        ]);
    }

    public function studentMyClubSubmitPassation(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'new_academic_year' => 'required|string|max:20',
            'reason' => 'required|string|max:120',
            'new_president_name' => 'required|string|max:140',
            'new_president_email' => 'required|email|max:140',
            'new_president_phone' => 'nullable|string|max:40',
            'new_bureau' => 'nullable|array|max:12',
            'new_bureau.*.role_key' => 'required|string|max:60',
            'new_bureau.*.role_label' => 'required|string|max:100',
            'new_bureau.*.name' => 'required|string|max:140',
            'new_bureau.*.email' => 'required|email|max:140',
            'new_bureau.*.phone' => 'nullable|string|max:40',
            'handover_notes' => 'nullable|string|max:2000',
        ]);

        $user = $request->user();
        $institution = Institution::find($user->institution_id ?? 1) ?? Institution::first();
        $access = $this->resolveClubBureauAccess($institution, $user);

        if (! $access || ! in_array($access['role'], ['president', 'vice_president'], true)) {
            return response()->json(['success' => false, 'message' => 'Accès réservé au Président ou Vice-Président sortant.'], 403);
        }

        $clubId = $access['club_id'];
        $club = Club::findOrFail($clubId);
        $store = $this->getStore($institution);
        $prof = is_array($store['profiles'][(string) $clubId] ?? null) ? $store['profiles'][(string) $clubId] : [];

        $cleanNewBureau = array_values(array_map(fn ($m) => [
            'role_key' => trim((string) $m['role_key']),
            'role_label' => trim((string) $m['role_label']),
            'name' => trim((string) $m['name']),
            'email' => mb_strtolower(trim((string) $m['email'])),
            'phone' => trim((string) ($m['phone'] ?? '')),
        ], $validated['new_bureau'] ?? []));

        $passation = [
            'id' => 'pass-'.bin2hex(random_bytes(5)),
            'club_id' => $clubId,
            'club_name' => $club->name,
            'new_academic_year' => trim((string) $validated['new_academic_year']),
            'reason' => trim((string) $validated['reason']),
            'outgoing_president_name' => (string) ($prof['president_name'] ?? $user->name),
            'outgoing_president_email' => mb_strtolower(trim((string) ($prof['president_email'] ?? $user->email))),
            'new_president_name' => trim((string) $validated['new_president_name']),
            'new_president_email' => mb_strtolower(trim((string) $validated['new_president_email'])),
            'new_president_phone' => trim((string) ($validated['new_president_phone'] ?? '')),
            'new_bureau' => $cleanNewBureau,
            'handover_notes' => trim((string) ($validated['handover_notes'] ?? '')),
            'status' => 'pending',
            'admin_note' => '',
            'created_at' => now()->toIso8601String(),
        ];

        $store['passation_requests'][] = $passation;
        $this->saveStore($institution, $store);

        $this->notifyCommunicationAgentsEvent(
            $club->name,
            'Demande de Passation de Pouvoir 🔄',
            "{$passation['outgoing_president_name']} demande la passation de « {$club->name} » ({$passation['new_academic_year']}) vers {$passation['new_president_name']} + ".count($cleanNewBureau).' membre(s) du nouveau Bureau.',
            'club_passation_requested'
        );

        return response()->json([
            'success' => true,
            'message' => 'Votre demande de passation de pouvoir a été transmise à l’Agent Communication !',
            'data' => $passation,
        ], 201);
    }

    public function reviewPassationRequest(Request $request, string $passationId): JsonResponse
    {
        $validated = $request->validate([
            'decision' => 'required|in:approved,rejected',
            'admin_note' => 'nullable|string|max:1000',
            'new_president_name' => 'nullable|string|max:140',
            'new_president_email' => 'nullable|email|max:140',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $idx = collect($store['passation_requests'])->search(fn ($p) => ($p['id'] ?? '') === $passationId);
        if ($idx === false) {
            return response()->json(['success' => false, 'message' => 'Demande de passation introuvable.'], 404);
        }

        $pass = $store['passation_requests'][$idx];
        $clubId = (int) ($pass['club_id'] ?? 0);
        $club = Club::find($clubId);
        $clubName = $club?->name ?? ($pass['club_name'] ?? 'Club ENCG Fès');

        if ($validated['decision'] === 'rejected') {
            $pass['status'] = 'rejected';
            $pass['admin_note'] = trim((string) ($validated['admin_note'] ?? 'Passation refusée par le Service Communication.'));
            $pass['reviewed_by'] = $request->user()->name;
            $pass['reviewed_at'] = now()->toIso8601String();
            $store['passation_requests'][$idx] = $pass;
            $this->saveStore($institution, $store);

            try {
                $outUser = User::whereRaw('LOWER(email) = ?', [mb_strtolower((string) ($pass['outgoing_president_email'] ?? ''))])->first();
                if ($outUser) {
                    $outUser->notify(new ClubStudentNotification(
                        title: 'Passation refusée',
                        message: "Votre demande de passation pour « {$clubName} » n'a pas été retenue : {$pass['admin_note']}",
                        clubName: $clubName,
                        actionUrl: '/student/mon-club'
                    ));
                }
            } catch (\Throwable) {
                // Non-blocking
            }

            return response()->json(['success' => true, 'message' => 'Demande de passation refusée.', 'data' => $pass]);
        }

        // APPROVED: Atomic power handover!
        $newPresName = trim((string) ($validated['new_president_name'] ?? '')) ?: (string) $pass['new_president_name'];
        $newPresEmail = mb_strtolower(trim((string) ($validated['new_president_email'] ?? '')) ?: (string) $pass['new_president_email']);
        $newPresPhone = (string) ($pass['new_president_phone'] ?? '');
        $newBureau = is_array($pass['new_bureau'] ?? null) ? $pass['new_bureau'] : [];
        $vp = collect($newBureau)->firstWhere('role_key', 'vice_president');

        $existingProfile = is_array($store['profiles'][(string) $clubId] ?? null) ? $store['profiles'][(string) $clubId] : [];
        $mandateHistory = is_array($existingProfile['mandate_history'] ?? null) ? $existingProfile['mandate_history'] : [];
        $mandateHistory[] = [
            'academic_year' => $this->inferAcademicYear(now()->format('Y-m-d')),
            'outgoing_president_name' => $pass['outgoing_president_name'] ?? ($existingProfile['president_name'] ?? ''),
            'outgoing_president_email' => $pass['outgoing_president_email'] ?? ($existingProfile['president_email'] ?? ''),
            'outgoing_bureau' => $existingProfile['bureau'] ?? [],
            'handed_over_to' => $newPresName,
            'reason' => $pass['reason'] ?? 'Fin de mandat',
            'handed_over_at' => now()->toIso8601String(),
        ];

        $store['profiles'][(string) $clubId] = array_merge($existingProfile, [
            'president_name' => $newPresName,
            'president_email' => $newPresEmail,
            'president_phone' => $newPresPhone,
            'vice_president_name' => $vp['name'] ?? '',
            'vice_president_email' => $vp['email'] ?? '',
            'bureau' => $newBureau,
            'mandate_history' => $mandateHistory,
            'updated_at' => now()->toIso8601String(),
        ]);

        if ($club) {
            $club->update([
                'president_name' => $newPresName,
                'president_email' => $newPresEmail,
            ]);
        }

        $pass['status'] = 'approved';
        $pass['new_president_name'] = $newPresName;
        $pass['new_president_email'] = $newPresEmail;
        $pass['admin_note'] = trim((string) ($validated['admin_note'] ?? 'Passation officielle validée et pouvoirs transférés.'));
        $pass['reviewed_by'] = $request->user()->name;
        $pass['reviewed_at'] = now()->toIso8601String();
        $store['passation_requests'][$idx] = $pass;
        $this->saveStore($institution, $store);

        // Notify outgoing President (mandate archived, access revoked)
        try {
            $outUser = User::whereRaw('LOWER(email) = ?', [mb_strtolower((string) ($pass['outgoing_president_email'] ?? ''))])->first();
            if ($outUser) {
                $outUser->notify(new ClubStudentNotification(
                    title: 'Passation Validée — Merci ! 🎓',
                    message: "La passation de « {$clubName} » vers {$newPresName} a été validée par l'Agent Communication. Votre mandat a été archivé avec succès.",
                    clubName: $clubName,
                    actionUrl: '/student/clubs'
                ));
            }
        } catch (\Throwable) {
            // Non-blocking
        }

        // Notify incoming President (power transferred!)
        try {
            $inUser = User::whereRaw('LOWER(email) = ?', [$newPresEmail])->first();
            if ($inUser) {
                $inUser->notify(new ClubStudentNotification(
                    title: 'Passation Officielle : Nouveau Président 👑',
                    message: "Félicitations ! Suite à la passation validée par l'Agent Communication, vous êtes désormais Président(e) officiel(le) de « {$clubName} » ({$pass['new_academic_year']}).",
                    clubName: $clubName,
                    actionUrl: '/student/mon-club'
                ));
            }
        } catch (\Throwable) {
            // Non-blocking
        }

        // Notify every incoming Bureau member
        foreach ($newBureau as $member) {
            try {
                $mEmail = mb_strtolower(trim((string) ($member['email'] ?? '')));
                $mUser = $mEmail !== '' ? User::whereRaw('LOWER(email) = ?', [$mEmail])->first() : null;
                if ($mUser) {
                    $mUser->notify(new ClubStudentNotification(
                        title: "Nouveau Bureau : {$member['role_label']}",
                        message: "Suite à la passation de « {$clubName} » ({$pass['new_academic_year']}), vous êtes officiellement nommé(e) {$member['role_label']}.",
                        clubName: $clubName,
                        actionUrl: '/student/mon-club'
                    ));
                }
            } catch (\Throwable) {
                // Non-blocking
            }
        }

        return response()->json([
            'success' => true,
            'message' => "Passation approuvée ! Les droits de « {$clubName} » ont été transférés à {$newPresName} et son nouveau Bureau.",
            'data' => $pass,
        ]);
    }

    public function studentUpdateBureau(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'bureau' => 'required|array|max:12',
            'bureau.*.role_key' => 'required|string|max:60',
            'bureau.*.role_label' => 'required|string|max:100',
            'bureau.*.name' => 'required|string|max:140',
            'bureau.*.email' => 'required|email|max:140',
            'bureau.*.phone' => 'nullable|string|max:40',
        ]);

        $user = $request->user();
        $institution = Institution::find($user->institution_id ?? 1) ?? Institution::first();
        $access = $this->resolveClubBureauAccess($institution, $user);

        if (! $access || $access['role'] !== 'president') {
            return response()->json(['success' => false, 'message' => 'Seul le Président du Club peut nommer les membres du Bureau Exécutif.'], 403);
        }

        $clubId = $access['club_id'];
        $club = Club::findOrFail($clubId);
        $store = $this->getStore($institution);
        $existing = is_array($store['profiles'][(string) $clubId] ?? null) ? $store['profiles'][(string) $clubId] : [];

        $cleanBureau = array_values(array_map(fn ($m) => [
            'role_key' => trim($m['role_key']),
            'role_label' => trim($m['role_label']),
            'name' => trim($m['name']),
            'email' => mb_strtolower(trim($m['email'])),
            'phone' => trim((string) ($m['phone'] ?? '')),
        ], $validated['bureau']));

        $vp = collect($cleanBureau)->firstWhere('role_key', 'vice_president');
        $store['profiles'][(string) $clubId] = array_merge($existing, [
            'bureau' => $cleanBureau,
            'vice_president_name' => $vp['name'] ?? '',
            'vice_president_email' => $vp['email'] ?? '',
            'updated_at' => now()->toIso8601String(),
        ]);
        $this->saveStore($institution, $store);

        // Notify Agent Communication of Bureau Exécutif update (VP fallback info)
        $this->notifyCommunicationAgentsEvent(
            $club->name,
            'Bureau Exécutif mis à jour 👥',
            "Le Président de « {$club->name} » a mis à jour son Bureau (".count($cleanBureau).' membre(s)'.(! empty($vp['name']) ? ", Vice-Président : {$vp['name']}" : '').').',
            'club_bureau_updated'
        );

        // Notify newly nominated Bureau members in-app
        foreach ($cleanBureau as $member) {
            try {
                $mUser = User::whereRaw('LOWER(email) = ?', [$member['email']])->first();
                if ($mUser) {
                    $mUser->notify(new ClubStudentNotification(
                        title: "Nomination Bureau : {$member['role_label']}",
                        message: "Le Président du club « {$club->name} » vous a nommé(e) {$member['role_label']}. Accédez à votre espace Mon Club (Bureau).",
                        clubName: $club->name,
                        category: 'club_bureau_nomination'
                    ));
                }
            } catch (\Throwable) {
                // Non-blocking
            }
        }

        return response()->json([
            'success' => true,
            'message' => 'Bureau Exécutif mis à jour ! Le Vice-Président dispose désormais de l’accès de suppléance.',
            'data' => $cleanBureau,
        ]);
    }

    private function assertPresidentOwnsActivity(Request $request, string $activityId): ?array
    {
        $user = $request->user();
        $institution = Institution::find($user->institution_id ?? 1) ?? Institution::first();
        $access = $this->resolveClubBureauAccess($institution, $user);
        if (! $access || ! in_array($access['role'], ['president', 'vice_president'], true)) {
            return null;
        }
        $store = $this->getStore($institution);
        $act = collect($store['activities'])->firstWhere('id', $activityId);
        if (! $act || (int) ($act['club_id'] ?? 0) !== $access['club_id']) {
            return null;
        }

        return [$institution, $access, $act];
    }

    public function studentMyClubUpdateActivity(Request $request, string $activityId): JsonResponse
    {
        if (! $this->assertPresidentOwnsActivity($request, $activityId)) {
            return response()->json(['success' => false, 'message' => 'Accès réservé au Président ou Vice-Président de ce club.'], 403);
        }

        // Strict server-side enforcement: President/VP can NEVER self-approve, self-archive, or edit admin_note (even via JSON payload)
        return $this->updateActivity($request, $activityId, false);
    }

    public function studentMyClubAddExpense(Request $request, string $activityId): JsonResponse
    {
        if (! $this->assertPresidentOwnsActivity($request, $activityId)) {
            return response()->json(['success' => false, 'message' => 'Accès refusé pour cette activité.'], 403);
        }

        return $this->addExpense($request, $activityId, true);
    }

    public function studentMyClubDeleteExpense(Request $request, string $activityId, string $expenseId): JsonResponse
    {
        if (! $this->assertPresidentOwnsActivity($request, $activityId)) {
            return response()->json(['success' => false, 'message' => 'Accès refusé pour cette activité.'], 403);
        }

        return $this->deleteExpense($request, $activityId, $expenseId);
    }

    public function studentMyClubUploadPhoto(Request $request, string $activityId): JsonResponse
    {
        if (! $this->assertPresidentOwnsActivity($request, $activityId)) {
            return response()->json(['success' => false, 'message' => 'Accès refusé pour cette activité.'], 403);
        }

        return $this->uploadPhoto($request, $activityId);
    }

    public function studentMyClubDeletePhoto(Request $request, string $activityId, string $photoId): JsonResponse
    {
        if (! $this->assertPresidentOwnsActivity($request, $activityId)) {
            return response()->json(['success' => false, 'message' => 'Accès refusé pour cette activité.'], 403);
        }

        return $this->deletePhoto($request, $activityId, $photoId);
    }

    public function studentMyClubAuthorizationPdf(Request $request, string $activityId)
    {
        abort_if(! $this->assertPresidentOwnsActivity($request, $activityId), 403, 'Accès refusé.');

        return $this->downloadAuthorizationPdf($request, $activityId);
    }

    public function studentMyClubCertificatePdf(Request $request, string $activityId)
    {
        abort_if(! $this->assertPresidentOwnsActivity($request, $activityId), 403, 'Accès refusé.');

        return $this->downloadCertificatePdf($request, $activityId);
    }

    public function studentMyClubCertificatesBatchPdf(Request $request, string $activityId)
    {
        abort_if(! $this->assertPresidentOwnsActivity($request, $activityId), 403, 'Accès refusé.');

        return $this->downloadCertificatesBatchPdf($request, $activityId);
    }

    public function studentMyClubAddManualAttendee(Request $request, string $activityId): JsonResponse
    {
        if (! $this->assertPresidentOwnsActivity($request, $activityId)) {
            return response()->json(['success' => false, 'message' => 'Accès refusé.'], 403);
        }

        return $this->addManualAttendee($request, $activityId);
    }

    public function studentMyClubImportAttendeesCsv(Request $request, string $activityId): JsonResponse
    {
        if (! $this->assertPresidentOwnsActivity($request, $activityId)) {
            return response()->json(['success' => false, 'message' => 'Accès refusé.'], 403);
        }

        return $this->importAttendeesCsv($request, $activityId);
    }

    public function studentMyClubSendCertificatesEmail(Request $request, string $activityId): JsonResponse
    {
        if (! $this->assertPresidentOwnsActivity($request, $activityId)) {
            return response()->json(['success' => false, 'message' => 'Accès refusé.'], 403);
        }

        return $this->sendCertificatesEmail($request, $activityId);
    }

    public function studentMyClubAttendancePdf(Request $request, string $activityId)
    {
        abort_if(! $this->assertPresidentOwnsActivity($request, $activityId), 403, 'Accès refusé.');

        return $this->downloadAttendanceListPdf($request, $activityId);
    }

    public function studentMyClubAttendanceCsv(Request $request, string $activityId)
    {
        abort_if(! $this->assertPresidentOwnsActivity($request, $activityId), 403, 'Accès refusé.');

        return $this->exportAttendanceCsv($request, $activityId);
    }

    public function studentMyClubUploadPoster(Request $request, string $activityId): JsonResponse
    {
        $user = $request->user();
        $institution = Institution::find($user->institution_id ?? 1) ?? Institution::first();
        $access = $this->resolveClubBureauAccess($institution, $user);
        $store = $this->getStore($institution);
        $act = collect($store['activities'])->firstWhere('id', $activityId);

        if (! $access || ! in_array($access['role'], ['president', 'vice_president'], true) || ! $act || (int) ($act['club_id'] ?? 0) !== $access['club_id']) {
            return response()->json(['success' => false, 'message' => 'Accès réservé au Président ou Vice-Président du club.'], 403);
        }

        return $this->uploadPoster($request, $activityId);
    }

    public function uploadClubStamp(Request $request, int $clubId): JsonResponse
    {
        $request->validate([
            'stamp' => 'required|image|mimes:png,jpeg,jpg,webp|max:3072',
        ]);

        Club::findOrFail($clubId);
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);

        $file = $request->file('stamp');
        $ext = strtolower($file->getClientOriginalExtension() ?: 'png');
        $path = "clubs/stamps/{$clubId}/".Str::uuid().'.'.$ext;
        Storage::disk('public')->put($path, file_get_contents($file->getRealPath()));
        $url = '/storage/'.$path;

        $existing = is_array($store['profiles'][(string) $clubId] ?? null) ? $store['profiles'][(string) $clubId] : [];
        if (! empty($existing['stamp_path'])) {
            Storage::disk('public')->delete($existing['stamp_path']);
        }
        $store['profiles'][(string) $clubId] = array_merge($existing, [
            'stamp_path' => $path,
            'stamp_url' => $url,
            'updated_at' => now()->toIso8601String(),
        ]);
        $this->saveStore($institution, $store);

        return response()->json([
            'success' => true,
            'message' => 'Cachet officiel du club enregistré.',
            'data' => ['stamp_url' => $url],
        ], 201);
    }

    public function studentMyClubUploadStamp(Request $request): JsonResponse
    {
        $user = $request->user();
        $institution = Institution::find($user->institution_id ?? 1) ?? Institution::first();
        $access = $this->resolveClubBureauAccess($institution, $user);

        if (! $access || ! in_array($access['role'], ['president', 'vice_president'], true)) {
            return response()->json(['success' => false, 'message' => 'Accès réservé au Président ou Vice-Président du club.'], 403);
        }

        return $this->uploadClubStamp($request, $access['club_id']);
    }

    public function studentMyClubUpdateCertTheme(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'preset' => 'nullable|string|max:40',
            'primary_color' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'accent_color' => ['required', 'regex:/^#[0-9a-fA-F]{6}$/'],
            'border_style' => 'required|in:zellige_royal,zellige_classic,minimal_modern',
            'custom_footer' => 'nullable|string|max:160',
        ]);

        $user = $request->user();
        $institution = Institution::find($user->institution_id ?? 1) ?? Institution::first();
        $access = $this->resolveClubBureauAccess($institution, $user);

        if (! $access || ! in_array($access['role'], ['president', 'vice_president'], true)) {
            return response()->json(['success' => false, 'message' => 'Accès réservé au Président ou Vice-Président du club.'], 403);
        }

        $clubId = $access['club_id'];
        $store = $this->getStore($institution);
        $existing = is_array($store['profiles'][(string) $clubId] ?? null) ? $store['profiles'][(string) $clubId] : [];
        $store['profiles'][(string) $clubId] = array_merge($existing, [
            'cert_theme' => [
                'preset' => trim((string) ($validated['preset'] ?? 'custom')),
                'primary_color' => $validated['primary_color'],
                'accent_color' => $validated['accent_color'],
                'border_style' => $validated['border_style'],
                'custom_footer' => trim((string) ($validated['custom_footer'] ?? '')),
            ],
            'updated_at' => now()->toIso8601String(),
        ]);
        $this->saveStore($institution, $store);

        return response()->json([
            'success' => true,
            'message' => 'Thème des certificats et autorisations mis à jour !',
            'data' => $store['profiles'][(string) $clubId]['cert_theme'],
        ]);
    }

    public function studentMyClubReplyThread(Request $request, string $threadId): JsonResponse
    {
        $user = $request->user();
        $institution = Institution::find($user->institution_id ?? 1) ?? Institution::first();
        $access = $this->resolveClubBureauAccess($institution, $user);
        $store = $this->getStore($institution);
        $thr = collect($store['threads'])->firstWhere('id', $threadId);

        if (! $access || ! in_array($access['role'], ['president', 'vice_president'], true) || ! $thr || (int) ($thr['club_id'] ?? 0) !== $access['club_id']) {
            return response()->json(['success' => false, 'message' => 'Accès réservé au Président ou Vice-Président du club.'], 403);
        }

        $roleSuffix = $access['role'] === 'president' ? 'Président' : 'Vice-Président';
        $request->merge(['sender_name' => $request->input('sender_name') ?: ($user->name." ({$roleSuffix})")]);

        return $this->publicThreadReply($request, (string) $thr['reply_token']);
    }

    /**
     * Rapport Post-Événement Officiel PDF (Cahier des Charges §5.2 — 9 sections, en-tête 3 logos).
     */
    public function downloadPostEventReportPdf(Request $request, string $activityId)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $overview = $this->buildOverviewData($institution);
        $activity = collect($overview['activities'])->firstWhere('id', $activityId);
        abort_if(! $activity, 404, 'Activité introuvable.');
        abort_if(! in_array($activity['status'] ?? '', ['approved', 'completed'], true), 403, 'L’activité doit être approuvée par l’Agent Communication avant de générer une autorisation officielle.');

        $club = collect($overview['clubs'])->firstWhere('id', (int) ($activity['club_id'] ?? 0));
        $ref = 'RAP-EVT-'.date('Y').'-'.strtoupper(substr(md5($activityId), 0, 6));
        $bilan = array_merge($this->defaultPhase3Bilan(), is_array($activity['phase3_bilan'] ?? null) ? $activity['phase3_bilan'] : []);

        $pdf = app(OfficialPdfFactory::class)->make('pdf.club_event_post_report', [
            'activity' => $activity,
            'club' => $club,
            'bilan' => $bilan,
            'ref' => $ref,
            'dateIssued' => now()->format('d/m/Y à H:i'),
        ])->setPaper('a4', 'portrait');

        return $pdf->stream('Rapport_Post_Evenement_'.Str::slug($activity['title'] ?? 'activite').'.pdf');
    }

    public function studentMyClubPostEventReportPdf(Request $request, string $activityId)
    {
        $user = $request->user();
        $institution = Institution::find($user->institution_id ?? 1) ?? Institution::first();
        $access = $this->resolveClubBureauAccess($institution, $user);
        $store = $this->getStore($institution);
        $act = collect($store['activities'])->firstWhere('id', $activityId);
        abort_if(! $access || ! $act || (int) ($act['club_id'] ?? 0) !== $access['club_id'], 403, 'Accès non autorisé.');

        return $this->downloadPostEventReportPdf($request, $activityId);
    }

    /**
     * Formulaire Natif « Programme Annuel des Activités » (remplacement 100% du Google Form ENCGF).
     */
    public function studentMyClubSubmitAnnualProgram(Request $request): JsonResponse
    {
        $user = $request->user();
        $institution = Institution::find($user->institution_id ?? 1) ?? Institution::first();
        $access = $this->resolveClubBureauAccess($institution, $user);
        if (! $access || ! in_array($access['role'], ['president', 'vice_president'], true)) {
            return response()->json(['success' => false, 'message' => 'Accès réservé au Président ou Vice-Président du club.'], 403);
        }

        $validated = $request->validate([
            'academic_year' => 'required|string|max:20',
            'club_founded_date' => 'nullable|string|max:40',
            'club_vocation' => 'nullable|string|max:160',
            'members_summary' => 'required|string|max:3000',
            'president_name' => 'required|string|max:140',
            'president_phone' => 'required|string|max:40',
            'president_email' => 'required|email|max:160',
            'planned_activities' => 'required|array|min:1|max:12',
            'planned_activities.*.title' => 'required|string|max:200',
            'planned_activities.*.theme' => 'required|string|max:250',
            'planned_activities.*.type' => 'required|string|max:60',
            'planned_activities.*.objectives' => 'required|string|max:1500',
            'planned_activities.*.description' => 'required|string|max:2000',
            'planned_activities.*.has_sponsors' => 'required|boolean',
            'planned_activities.*.sponsors' => 'nullable|string|max:500',
            'planned_activities.*.supervisor_name' => 'nullable|string|max:160',
            'planned_activities.*.speakers_text' => 'nullable|string|max:1500',
            'planned_activities.*.event_date' => 'required|date',
            'planned_activities.*.duration_label' => 'required|string|max:80',
            'planned_activities.*.target_audience' => 'required|string|max:200',
            'planned_activities.*.expected_impact' => 'required|string|max:1000',
            'planned_activities.*.location' => 'nullable|string|max:160',
        ]);

        $club = Club::findOrFail($access['club_id']);
        $store = $this->getStore($institution);

        $program = [
            'id' => 'prog-'.bin2hex(random_bytes(6)),
            'club_id' => $club->id,
            'club_name' => $club->name,
            'academic_year' => trim($validated['academic_year']),
            'club_founded_date' => trim((string) ($validated['club_founded_date'] ?? '')),
            'club_vocation' => trim((string) ($validated['club_vocation'] ?? '')),
            'members_summary' => trim($validated['members_summary']),
            'president_name' => trim($validated['president_name']),
            'president_phone' => trim($validated['president_phone']),
            'president_email' => trim($validated['president_email']),
            'planned_activities' => array_values($validated['planned_activities']),
            'status' => 'pending',
            'admin_note' => '',
            'imported_activity_ids' => [],
            'submitted_by_user_id' => $user->id,
            'created_at' => now()->toIso8601String(),
            'reviewed_at' => null,
            'reviewed_by' => null,
        ];

        array_unshift($store['annual_programs'], $program);
        $this->saveStore($institution, $store);

        // Notify communication agents
        $this->notifyCommunicationAgents([
            'id' => $program['id'],
            'title' => 'Programme Annuel '.$program['academic_year'].' ('.count($program['planned_activities']).' activités)',
            'event_date' => $program['planned_activities'][0]['event_date'] ?? now()->format('Y-m-d'),
            'location' => 'ENCG Fès',
        ], $club->name);

        return response()->json([
            'success' => true,
            'message' => 'Programme annuel transmis avec succès au Service Communication ('.count($program['planned_activities']).' activité(s)).',
            'data' => $program,
        ], 201);
    }

    /**
     * Arbitrage par l'Agent Communication d'un Programme Annuel soumis par un Club.
     * L'approbation importe automatiquement toutes les activités planifiées dans le Hub !
     */
    public function reviewAnnualProgram(Request $request, string $programId): JsonResponse
    {
        $validated = $request->validate([
            'decision' => 'required|in:approved,changes_requested,rejected',
            'admin_note' => 'nullable|string|max:1000',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $target = null;
        $importedCount = 0;

        foreach ($store['annual_programs'] as &$prog) {
            if ((string) ($prog['id'] ?? '') !== $programId) {
                continue;
            }
            $prog['status'] = $validated['decision'];
            $prog['admin_note'] = trim((string) ($validated['admin_note'] ?? ''));
            $prog['reviewed_at'] = now()->toIso8601String();
            $prog['reviewed_by'] = $request->user()?->name ?? 'Agent Communication';

            if ($validated['decision'] === 'approved' && empty($prog['imported_activity_ids'])) {
                $importedIds = [];
                foreach ($prog['planned_activities'] ?? [] as $pa) {
                    $speakers = [];
                    if (! empty($pa['speakers_text'])) {
                        $speakers[] = [
                            'name' => trim((string) $pa['speakers_text']),
                            'role' => 'Intervenant(s) déclaré(s)',
                            'organization' => '',
                            'country' => 'Maroc',
                        ];
                    }
                    $newAct = [
                        'id' => 'act-'.bin2hex(random_bytes(6)),
                        'checkin_token' => 'evt-'.bin2hex(random_bytes(8)),
                        'club_id' => (int) $prog['club_id'],
                        'club_name' => (string) $prog['club_name'],
                        'academic_year' => (string) $prog['academic_year'],
                        'title' => trim((string) ($pa['title'] ?? 'Activité Club')),
                        'theme' => trim((string) ($pa['theme'] ?? '')),
                        'type' => trim((string) ($pa['type'] ?? 'Professionnelle')),
                        'objectives' => trim((string) ($pa['objectives'] ?? '')),
                        'description' => trim((string) ($pa['description'] ?? '')),
                        'has_sponsors' => (bool) ($pa['has_sponsors'] ?? false),
                        'sponsors' => trim((string) ($pa['sponsors'] ?? '')),
                        'supervisor_name' => trim((string) ($pa['supervisor_name'] ?? '')),
                        'target_audience' => trim((string) ($pa['target_audience'] ?? '')),
                        'duration_label' => trim((string) ($pa['duration_label'] ?? '')),
                        'expected_impact' => trim((string) ($pa['expected_impact'] ?? '')),
                        'event_date' => (string) ($pa['event_date'] ?? now()->format('Y-m-d')),
                        'start_time' => '14:00',
                        'end_time' => '18:00',
                        'location' => trim((string) ($pa['location'] ?? 'Amphithéâtre A')),
                        'estimated_budget_dh' => 0,
                        'expected_participants' => 100,
                        'participants_count' => 0,
                        'external_guests_count' => 0,
                        'speakers' => $speakers,
                        'program_schedule' => [],
                        'logistics' => $this->defaultLogistics(),
                        'phase2_checklist' => $this->defaultPhase2Checklist(),
                        'phase2_incidents' => '',
                        'phase3_bilan' => $this->defaultPhase3Bilan(),
                        'is_archived' => false,
                        'external_guests' => [],
                        'poster_url' => null,
                        'poster_status' => 'none',
                        'poster_feedback' => '',
                        'attendees' => [],
                        'status' => 'approved',
                        'admin_note' => 'Importé depuis le Programme Annuel '.$prog['academic_year'],
                        'expenses' => [],
                        'photos' => [],
                        'submitted_by' => (string) ($prog['president_name'] ?? 'Président Club'),
                        'created_at' => now()->toIso8601String(),
                        'updated_at' => now()->toIso8601String(),
                    ];
                    array_unshift($store['activities'], $newAct);
                    $importedIds[] = $newAct['id'];
                    $importedCount++;
                }
                $prog['imported_activity_ids'] = $importedIds;
            }
            $target = $prog;
            break;
        }
        unset($prog);

        if (! $target) {
            return response()->json(['success' => false, 'message' => 'Programme annuel introuvable.'], 404);
        }

        $this->saveStore($institution, $store);

        $statusLabel = match ($validated['decision']) {
            'approved' => "Programme Annuel approuvé ✓ ({$importedCount} activité(s) intégrée(s) au calendrier)",
            'changes_requested' => 'Complément demandé sur votre Programme Annuel',
            default => 'Programme Annuel refusé',
        };
        $this->notifyClubPresident(
            $store['profiles'],
            (int) $target['club_id'],
            (string) $target['club_name'],
            $statusLabel,
            $target['admin_note'] ?: $statusLabel,
            'club_annual_program'
        );

        // Email officiel Resend au Président sur la décision du Programme Annuel
        $progEmail = trim((string) ($target['president_email'] ?? ''));
        if ($progEmail !== '') {
            try {
                $frontendUrl = rtrim((string) (config('app.frontend_url') ?: 'https://erp.irsale.fr'), '/');
                Mail::to($progEmail)->send(new ClubActivityDecisionMail(
                    (string) ($target['club_name'] ?? 'Club ENCG Fès'),
                    'Programme Annuel '.$target['academic_year'],
                    (string) $validated['decision'],
                    $statusLabel,
                    (string) ($target['admin_note'] ?? ''),
                    $frontendUrl.'/student/mon-club'
                ));
            } catch (\Throwable) {
                // Non-blocking
            }
        }

        return response()->json([
            'success' => true,
            'message' => $statusLabel,
            'imported_count' => $importedCount,
            'data' => $target,
        ]);
    }

    /**
     * Ajouter un support multimédia (PDF/PPT intervenants ou lien Vidéo YouTube/Drive) — Cahier des Charges §4.4 & §5.3.
     */
    public function addMediaDoc(Request $request, string $activityId): JsonResponse
    {
        $validated = $request->validate([
            'title' => 'required|string|max:180',
            'kind' => 'required|in:document,video_link',
            'video_url' => 'nullable|url|max:500',
            'file' => 'nullable|file|mimes:pdf,ppt,pptx,doc,docx|max:15360',
        ]);

        if ($validated['kind'] === 'video_link' && empty($validated['video_url'])) {
            return response()->json(['success' => false, 'message' => 'Veuillez fournir un lien vidéo valide.'], 422);
        }
        if ($validated['kind'] === 'document' && ! $request->hasFile('file')) {
            return response()->json(['success' => false, 'message' => 'Veuillez sélectionner un fichier PDF, PPT ou Word.'], 422);
        }

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $entry = null;

        foreach ($store['activities'] as &$act) {
            if ((string) ($act['id'] ?? '') !== $activityId) {
                continue;
            }
            $url = (string) ($validated['video_url'] ?? '');
            $fileName = '';
            if ($request->hasFile('file')) {
                $path = $request->file('file')->store('clubs/media-docs', 'public');
                $url = Storage::disk('public')->url($path);
                $fileName = $request->file('file')->getClientOriginalName();
            }
            $entry = [
                'id' => 'doc-'.bin2hex(random_bytes(5)),
                'title' => trim($validated['title']),
                'kind' => $validated['kind'],
                'url' => $url,
                'file_name' => $fileName,
                'uploaded_by' => $request->user()?->name ?? 'Club ENCG',
                'uploaded_at' => now()->toIso8601String(),
            ];
            $docs = is_array($act['media_docs'] ?? null) ? $act['media_docs'] : [];
            $docs[] = $entry;
            $act['media_docs'] = $docs;
            $act['updated_at'] = now()->toIso8601String();
            break;
        }
        unset($act);

        if (! $entry) {
            return response()->json(['success' => false, 'message' => 'Activité introuvable.'], 404);
        }

        $this->saveStore($institution, $store);

        return response()->json(['success' => true, 'message' => 'Support ajouté au dossier.', 'data' => $entry], 201);
    }

    public function deleteMediaDoc(Request $request, string $activityId, string $docId): JsonResponse
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $found = false;

        foreach ($store['activities'] as &$act) {
            if ((string) ($act['id'] ?? '') === $activityId) {
                $docs = is_array($act['media_docs'] ?? null) ? $act['media_docs'] : [];
                $act['media_docs'] = array_values(array_filter($docs, fn ($d) => (string) ($d['id'] ?? '') !== $docId));
                $found = true;
                break;
            }
        }
        unset($act);

        if (! $found) {
            return response()->json(['success' => false, 'message' => 'Activité introuvable.'], 404);
        }

        $this->saveStore($institution, $store);

        return response()->json(['success' => true, 'message' => 'Support supprimé.']);
    }

    public function studentMyClubAddMediaDoc(Request $request, string $activityId): JsonResponse
    {
        $user = $request->user();
        $institution = Institution::find($user->institution_id ?? 1) ?? Institution::first();
        $access = $this->resolveClubBureauAccess($institution, $user);
        $store = $this->getStore($institution);
        $act = collect($store['activities'])->firstWhere('id', $activityId);
        if (! $access || ! in_array($access['role'], ['president', 'vice_president'], true) || ! $act || (int) ($act['club_id'] ?? 0) !== $access['club_id']) {
            return response()->json(['success' => false, 'message' => 'Accès réservé au bureau du club.'], 403);
        }

        return $this->addMediaDoc($request, $activityId);
    }

    public function studentMyClubDeleteMediaDoc(Request $request, string $activityId, string $docId): JsonResponse
    {
        $user = $request->user();
        $institution = Institution::find($user->institution_id ?? 1) ?? Institution::first();
        $access = $this->resolveClubBureauAccess($institution, $user);
        $store = $this->getStore($institution);
        $act = collect($store['activities'])->firstWhere('id', $activityId);
        if (! $access || ! in_array($access['role'], ['president', 'vice_president'], true) || ! $act || (int) ($act['club_id'] ?? 0) !== $access['club_id']) {
            return response()->json(['success' => false, 'message' => 'Accès réservé au bureau du club.'], 403);
        }

        return $this->deleteMediaDoc($request, $activityId, $docId);
    }

    /**
     * Permet au Président / Vice-Président d'initier un nouveau fil de discussion vers l'Agent Communication.
     */
    public function studentMyClubCreateThread(Request $request): JsonResponse
    {
        $user = $request->user();
        $institution = Institution::find($user->institution_id ?? 1) ?? Institution::first();
        $access = $this->resolveClubBureauAccess($institution, $user);
        if (! $access || ! in_array($access['role'], ['president', 'vice_president'], true)) {
            return response()->json(['success' => false, 'message' => 'Accès réservé au Président ou Vice-Président du club.'], 403);
        }

        $validated = $request->validate([
            'subject' => 'required|string|max:180',
            'body' => 'required|string|max:3000',
            'priority' => 'sometimes|in:normal,urgent',
        ]);

        $club = Club::findOrFail($access['club_id']);
        $store = $this->getStore($institution);
        $roleLabel = $access['role'] === 'president' ? 'Président' : 'Vice-Président';

        $thread = [
            'id' => 'thr-'.bin2hex(random_bytes(6)),
            'reply_token' => 'msg-'.bin2hex(random_bytes(8)),
            'club_id' => $club->id,
            'club_name' => $club->name,
            'subject' => trim($validated['subject']),
            'kind' => 'message',
            'priority' => $validated['priority'] ?? 'normal',
            'deadline' => null,
            'form_fields' => [],
            'form_answers' => [],
            'status' => 'replied',
            'messages' => [
                [
                    'id' => 'm-'.bin2hex(random_bytes(5)),
                    'sender_type' => 'club',
                    'sender_name' => ($user->name ?: 'Président')." ({$roleLabel})",
                    'body' => trim($validated['body']),
                    'created_at' => now()->toIso8601String(),
                ],
            ],
            'created_at' => now()->toIso8601String(),
            'updated_at' => now()->toIso8601String(),
        ];

        array_unshift($store['threads'], $thread);
        $this->saveStore($institution, $store);

        // Notifier immédiatement tous les Agents Communication
        $agents = User::whereHas('roles', fn ($q) => $q->whereIn('name', ['communication-clubs', 'admin', 'super-admin', 'director']))->get();
        if ($agents->isNotEmpty()) {
            Notification::send($agents, new ClubCommunicationAgentNotification(
                "Nouveau message de {$club->name}",
                $thread['subject'].' — '.Str::limit($validated['body'], 110),
                $club->name,
                'club_message',
                '/dashboard'
            ));
        }

        return response()->json([
            'success' => true,
            'message' => 'Message envoyé au Service Communication !',
            'data' => $thread,
        ], 201);
    }

    /**
     * Affiche QR Code Porte d'Amphi (A4 PDF) prête à imprimer — avec en-tête officiel 3 logos.
     */
    public function downloadQrPosterPdf(Request $request, string $activityId)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $overview = $this->buildOverviewData($institution);
        $activity = collect($overview['activities'])->firstWhere('id', $activityId);
        abort_if(! $activity, 404, 'Activité introuvable.');
        abort_if(! in_array($activity['status'] ?? '', ['approved', 'completed'], true), 403, 'L’activité doit être approuvée avant d’imprimer l’affiche QR.');

        $club = collect($overview['clubs'])->firstWhere('id', (int) ($activity['club_id'] ?? 0));
        $checkinUrl = $activity['checkin_url'] ?: (rtrim((string) (config('app.frontend_url') ?: 'https://erp.irsale.fr'), '/').'/evenement/presence/'.($activity['checkin_token'] ?? ''));

        $pdf = app(OfficialPdfFactory::class)->make('pdf.club_event_qr_poster', [
            'activity' => $activity,
            'club' => $club,
            'clubLogoBase64' => $this->publicImageToBase64($club['logo_url'] ?? null),
            'posterBase64' => $this->publicImageToBase64($activity['poster_url'] ?? null),
            'checkinUrl' => $checkinUrl,
            'eventQrBase64' => $this->makeQrDataUri($checkinUrl, 280),
        ])->setPaper('a4', 'portrait');

        return $pdf->stream('Affiche_QR_'.Str::slug($activity['title'] ?? 'evenement').'.pdf');
    }

    public function studentMyClubQrPosterPdf(Request $request, string $activityId)
    {
        $user = $request->user();
        $institution = Institution::find($user->institution_id ?? 1) ?? Institution::first();
        $access = $this->resolveClubBureauAccess($institution, $user);
        $store = $this->getStore($institution);
        $act = collect($store['activities'])->firstWhere('id', $activityId);
        abort_if(! $access || ! $act || (int) ($act['club_id'] ?? 0) !== $access['club_id'], 403, 'Accès non autorisé.');

        return $this->downloadQrPosterPdf($request, $activityId);
    }

    /**
     * Dupliquer une activité existante pour préparer une nouvelle édition (Phase 1 pré-remplie).
     */
    public function duplicateActivity(Request $request, string $activityId): JsonResponse
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $source = collect($store['activities'])->firstWhere('id', $activityId);
        if (! $source) {
            return response()->json(['success' => false, 'message' => 'Activité introuvable.'], 404);
        }

        $isManager = $request->user()?->hasAnyRole([
            'communication-clubs', 'super-admin', 'super_admin', 'admin', 'institution-admin', 'institution_admin', 'director',
        ]) ?? false;

        if (! $isManager) {
            $access = $this->resolveClubBureauAccess($institution, $request->user());
            if (! $access || ! in_array($access['role'], ['president', 'vice_president'], true) || (int) $access['club_id'] !== (int) ($source['club_id'] ?? 0)) {
                return response()->json([
                    'success' => false,
                    'message' => 'Accès refusé : seul le Président ou Vice-Président de ce club peut soumettre une activité.',
                ], 403);
            }
        }

        $nextDate = now()->addDays(14)->format('Y-m-d');
        $copy = array_merge($source, [
            'id' => 'act-'.bin2hex(random_bytes(6)),
            'checkin_token' => 'evt-'.bin2hex(random_bytes(8)),
            'title' => trim((string) ($source['title'] ?? 'Activité')).' (Nouvelle Édition)',
            'event_date' => $nextDate,
            'participants_count' => 0,
            'external_guests_count' => 0,
            'attendees' => [],
            'expenses' => [],
            'photos' => [],
            'media_docs' => [],
            'feedbacks' => [],
            'poster_url' => null,
            'poster_status' => 'none',
            'poster_feedback' => '',
            'phase2_checklist' => $this->defaultPhase2Checklist(),
            'phase2_incidents' => '',
            'phase3_bilan' => $this->defaultPhase3Bilan(),
            'is_archived' => false,
            'reminder_j2_sent' => null,
            'reminder_j3_sent' => null,
            'status' => $isManager ? 'approved' : 'pending',
            'admin_note' => 'Dupliquée depuis « '.($source['title'] ?? '').' »',
            'status_history' => [
                [
                    'status' => $isManager ? 'approved' : 'pending',
                    'label' => 'Dupliquée pour nouvelle édition',
                    'by' => $request->user()?->name ?? 'Club ENCG',
                    'at' => now()->toIso8601String(),
                    'note' => '',
                ],
            ],
            'submitted_by' => $request->user()?->name ?? 'Club ENCG',
            'created_at' => now()->toIso8601String(),
            'updated_at' => now()->toIso8601String(),
        ]);

        array_unshift($store['activities'], $copy);
        $this->saveStore($institution, $store);

        return response()->json([
            'success' => true,
            'message' => 'Activité dupliquée pour une nouvelle édition !',
            'data' => $copy,
        ], 201);
    }

    public function studentMyClubDuplicateActivity(Request $request, string $activityId): JsonResponse
    {
        $user = $request->user();
        $institution = Institution::find($user->institution_id ?? 1) ?? Institution::first();
        $access = $this->resolveClubBureauAccess($institution, $user);
        $store = $this->getStore($institution);
        $act = collect($store['activities'])->firstWhere('id', $activityId);
        if (! $access || ! in_array($access['role'], ['president', 'vice_president'], true) || ! $act || (int) ($act['club_id'] ?? 0) !== $access['club_id']) {
            return response()->json(['success' => false, 'message' => 'Accès réservé au bureau du club.'], 403);
        }

        return $this->duplicateActivity($request, $activityId);
    }

    /**
     * Pré-inscription publique avec génération de QR Code individuel de présence & email Resend (Cahier des Charges §4.1 & §4.2).
     */
    public function publicEventRegister(Request $request, string $token): JsonResponse
    {
        $validated = $request->validate([
            'full_name' => 'required|string|max:140',
            'cne_or_cin' => 'nullable|string|max:40',
            'institution_or_org' => 'nullable|string|max:160',
            'participant_status' => 'required|in:student,professor,researcher,professional,partner,other',
            'filiere_or_dept' => 'nullable|string|max:140',
            'email' => 'required|email|max:140',
            'phone' => 'nullable|string|max:30',
            'consent_loi_09_08' => 'accepted',
        ]);

        $found = $this->findActivityByToken($token);
        if (! $found) {
            return response()->json(['success' => false, 'message' => 'Événement introuvable.'], 404);
        }

        [$institution, $store, $idx, $act] = $found;
        if (! in_array($act['status'] ?? '', ['approved', 'completed'], true)) {
            return response()->json(['success' => false, 'message' => 'Les inscriptions ne sont pas encore ouvertes pour cet événement.'], 422);
        }

        $registrations = is_array($act['registrations'] ?? null) ? $act['registrations'] : [];
        $normEmail = mb_strtolower(trim($validated['email']));

        foreach ($registrations as $existing) {
            if (mb_strtolower(trim((string) ($existing['email'] ?? ''))) === $normEmail) {
                $qrUri = $this->makeQrDataUri((string) $existing['ticket_code'], 180);

                return response()->json([
                    'success' => true,
                    'already_registered' => true,
                    'message' => 'Vous êtes déjà pré-inscrit ! Voici votre QR Billet individuel.',
                    'data' => array_merge($existing, ['qr_data_uri' => $qrUri]),
                ]);
            }
        }

        $maxCap = isset($act['max_capacity']) && $act['max_capacity'] !== '' ? (int) $act['max_capacity'] : null;
        if ($maxCap !== null && count($registrations) >= $maxCap) {
            return response()->json(['success' => false, 'message' => "Capacité maximale atteinte ({$maxCap} places)."], 422);
        }

        $deadline = ! empty($act['registration_deadline']) ? (string) $act['registration_deadline'] : null;
        if ($deadline !== null && now()->format('Y-m-d') > $deadline) {
            return response()->json(['success' => false, 'message' => "Les inscriptions sont clôturées depuis le {$deadline}."], 422);
        }

        $ticketCode = 'TKT-'.strtoupper(substr(md5($token.$normEmail.microtime(true)), 0, 8));
        $entry = [
            'ticket_code' => $ticketCode,
            'full_name' => strip_tags(trim($validated['full_name'])),
            'cne_or_cin' => strip_tags(strtoupper(preg_replace('/\s+/', '', trim((string) ($validated['cne_or_cin'] ?? ''))))),
            'institution_or_org' => strip_tags(trim((string) ($validated['institution_or_org'] ?? 'ENCG Fès'))),
            'participant_status' => $validated['participant_status'],
            'filiere_or_dept' => strip_tags(trim((string) ($validated['filiere_or_dept'] ?? ''))),
            'email' => $normEmail,
            'phone' => strip_tags(trim((string) ($validated['phone'] ?? ''))),
            'consent_loi_09_08' => true,
            'checked_in' => false,
            'checked_in_at' => null,
            'registered_at' => now()->toIso8601String(),
        ];

        $registrations[] = $entry;
        $act['registrations'] = $registrations;
        $act['updated_at'] = now()->toIso8601String();
        $store['activities'][$idx] = $act;
        $this->saveStore($institution, $store);

        $qrUri = $this->makeQrDataUri($ticketCode, 180);
        $frontendUrl = rtrim((string) (config('app.frontend_url') ?: 'https://erp.irsale.fr'), '/');
        try {
            Mail::to($normEmail)->send(new ClubEventTicketMail(
                $entry['full_name'],
                (string) ($act['club_name'] ?? 'Club ENCG Fès'),
                (string) ($act['title'] ?? 'Événement ENCG Fès'),
                (string) ($act['event_date'] ?? ''),
                (string) (($act['start_time'] ?? '14:00').' – '.($act['end_time'] ?? '18:00')),
                (string) ($act['location'] ?? 'ENCG Fès'),
                $ticketCode,
                $qrUri,
                $frontendUrl.'/evenement/presence/'.$token
            ));
        } catch (\Throwable) {
            // Non-blocking email delivery
        }

        return response()->json([
            'success' => true,
            'already_registered' => false,
            'message' => 'Pré-inscription confirmée ! Votre QR Code individuel a été envoyé par e-mail.',
            'data' => array_merge($entry, ['qr_data_uri' => $qrUri]),
        ], 201);
    }

    /**
     * Scan / Validation d'un QR Billet individuel à l'entrée avec détection de doublon (§4.2.B).
     */
    public function scanIndividualTicket(Request $request, string $activityId): JsonResponse
    {
        $validated = $request->validate([
            'ticket_code' => 'required|string|max:60',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $code = strtoupper(trim($validated['ticket_code']));

        foreach ($store['activities'] as &$act) {
            if ((string) ($act['id'] ?? '') !== $activityId) {
                continue;
            }
            if (! in_array($act['status'] ?? '', ['approved', 'completed'], true)) {
                return response()->json(['success' => false, 'message' => 'L’activité doit être approuvée avant le pointage.'], 403);
            }

            $regs = is_array($act['registrations'] ?? null) ? $act['registrations'] : [];
            $foundIdx = null;
            foreach ($regs as $i => $r) {
                if (strtoupper(trim((string) ($r['ticket_code'] ?? ''))) === $code) {
                    $foundIdx = $i;
                    break;
                }
            }

            if ($foundIdx === null) {
                return response()->json(['success' => false, 'message' => "Billet « {$code} » introuvable pour cet événement."], 404);
            }

            if (! empty($regs[$foundIdx]['checked_in'])) {
                return response()->json([
                    'success' => true,
                    'duplicate' => true,
                    'message' => "⚠️ Doublon détecté : {$regs[$foundIdx]['full_name']} a déjà été pointé(e) le {$regs[$foundIdx]['checked_in_at']}.",
                    'data' => $regs[$foundIdx],
                ]);
            }

            $nowIso = now()->toIso8601String();
            $regs[$foundIdx]['checked_in'] = true;
            $regs[$foundIdx]['checked_in_at'] = $nowIso;
            $act['registrations'] = $regs;

            $attendees = is_array($act['attendees'] ?? null) ? $act['attendees'] : [];
            $ref = 'ATT-'.strtoupper(substr(md5($activityId.$code.microtime(true)), 0, 8));
            $attEntry = [
                'ref' => $ref,
                'ticket_code' => $code,
                'full_name' => $regs[$foundIdx]['full_name'],
                'cne_or_cin' => $regs[$foundIdx]['cne_or_cin'] ?: $code,
                'email' => $regs[$foundIdx]['email'] ?? '',
                'filiere_or_org' => trim(($regs[$foundIdx]['filiere_or_dept'] ?? '').' '.($regs[$foundIdx]['institution_or_org'] ?? '')),
                'attendee_type' => ($regs[$foundIdx]['participant_status'] ?? 'student') === 'student' ? 'student' : 'external',
                'checked_in_at' => $nowIso,
            ];
            $attendees[] = $attEntry;
            $act['attendees'] = $attendees;
            $act['participants_count'] = max((int) ($act['participants_count'] ?? 0), count($attendees));
            $act['updated_at'] = $nowIso;

            $this->saveStore($institution, $store);

            return response()->json([
                'success' => true,
                'duplicate' => false,
                'message' => "✓ Présence validée pour {$regs[$foundIdx]['full_name']} ({$code}).",
                'data' => $regs[$foundIdx],
            ]);
        }
        unset($act);

        return response()->json(['success' => false, 'message' => 'Activité introuvable.'], 404);
    }

    public function studentMyClubScanTicket(Request $request, string $activityId): JsonResponse
    {
        $access = $this->assertPresidentOwnsActivity($request, $activityId);
        if (! $access) {
            return response()->json(['success' => false, 'message' => 'Accès réservé au bureau du club.'], 403);
        }

        return $this->scanIndividualTicket($request, $activityId);
    }

    /**
     * Rapport Post-Événement format Word (.doc) éditable (Cahier des Charges §5.2).
     */
    public function downloadPostEventReportWord(Request $request, string $activityId)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $overview = $this->buildOverviewData($institution);
        $activity = collect($overview['activities'])->firstWhere('id', $activityId);
        abort_if(! $activity, 404, 'Activité introuvable.');
        abort_if(! in_array($activity['status'] ?? '', ['approved', 'completed'], true), 403, 'L’activité doit être approuvée avant de générer le rapport Word.');

        $club = collect($overview['clubs'])->firstWhere('id', (int) ($activity['club_id'] ?? 0));
        $ref = 'RAP-EVT-'.date('Y').'-'.strtoupper(substr(md5($activityId), 0, 6));
        $bilan = array_merge($this->defaultPhase3Bilan(), is_array($activity['phase3_bilan'] ?? null) ? $activity['phase3_bilan'] : []);

        $html = view('pdf.club_event_post_report_word', [
            'activity' => $activity,
            'club' => $club,
            'bilan' => $bilan,
            'ref' => $ref,
            'dateIssued' => now()->format('d/m/Y à H:i'),
        ])->render();

        $filename = 'Rapport_Post_Evenement_'.Str::slug($activity['title'] ?? 'activite').'.doc';

        return response($html, 200, [
            'Content-Type' => 'application/msword; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="'.$filename.'"',
        ]);
    }

    public function studentMyClubPostEventReportWord(Request $request, string $activityId)
    {
        $user = $request->user();
        $institution = Institution::find($user->institution_id ?? 1) ?? Institution::first();
        $access = $this->resolveClubBureauAccess($institution, $user);
        $store = $this->getStore($institution);
        $act = collect($store['activities'])->firstWhere('id', $activityId);
        abort_if(! $access || ! $act || (int) ($act['club_id'] ?? 0) !== $access['club_id'], 403, 'Accès non autorisé.');

        return $this->downloadPostEventReportWord($request, $activityId);
    }

    /**
     * Fiche Technique, Programme & Besoins Logistiques PDF (Cahier des Charges §3.6).
     */
    public function downloadTechnicalSheetPdf(Request $request, string $activityId)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $overview = $this->buildOverviewData($institution);
        $activity = collect($overview['activities'])->firstWhere('id', $activityId);
        abort_if(! $activity, 404, 'Activité introuvable.');
        abort_if(! in_array($activity['status'] ?? '', ['approved', 'completed'], true), 403, 'L’activité doit être approuvée avant de générer la fiche technique.');

        $club = collect($overview['clubs'])->firstWhere('id', (int) ($activity['club_id'] ?? 0));
        $ref = 'FT-LOG-'.date('Y').'-'.strtoupper(substr(md5($activityId), 0, 6));

        $pdf = app(OfficialPdfFactory::class)->make('pdf.club_event_technical_sheet', [
            'activity' => $activity,
            'club' => $club,
            'ref' => $ref,
            'dateIssued' => now()->format('d/m/Y à H:i'),
        ])->setPaper('a4', 'portrait');

        return $pdf->stream('Fiche_Technique_Logistique_'.Str::slug($activity['title'] ?? 'activite').'.pdf');
    }

    public function studentMyClubTechnicalSheetPdf(Request $request, string $activityId)
    {
        $user = $request->user();
        $institution = Institution::find($user->institution_id ?? 1) ?? Institution::first();
        $access = $this->resolveClubBureauAccess($institution, $user);
        $store = $this->getStore($institution);
        $act = collect($store['activities'])->firstWhere('id', $activityId);
        abort_if(! $access || ! $act || (int) ($act['club_id'] ?? 0) !== $access['club_id'], 403, 'Accès non autorisé.');

        return $this->downloadTechnicalSheetPdf($request, $activityId);
    }

    /**
     * Assistant IA Communication & Synthèse Institutionnelle (Cahier des Charges §7.5).
     */
    public function aiGenerateCommunication(Request $request, string $activityId): JsonResponse
    {
        $validated = $request->validate([
            'mode' => 'required|in:press_release,report_summary,feedback_synthesis,social_post',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $overview = $this->buildOverviewData($institution);
        $act = collect($overview['activities'])->firstWhere('id', $activityId);
        if (! $act) {
            return response()->json(['success' => false, 'message' => 'Activité introuvable.'], 404);
        }

        $mode = $validated['mode'];
        $title = (string) ($act['title'] ?? 'Événement ENCG Fès');
        $clubName = (string) ($act['club_name'] ?? 'Club ENCG Fès');
        $date = (string) ($act['event_date'] ?? date('Y-m-d'));
        $time = (string) (($act['start_time'] ?? '14:00').' – '.($act['end_time'] ?? '18:00'));
        $location = (string) ($act['location'] ?? 'ENCG Fès');
        $theme = (string) ($act['theme'] ?: $title);
        $objectives = (string) ($act['objectives'] ?: 'valoriser le rayonnement académique et associatif de l\'ENCG Fès');
        $speakers = array_map(fn ($s) => ($s['name'] ?? '').(! empty($s['organization']) ? ' ('.$s['organization'].')' : ''), is_array($act['speakers'] ?? null) ? $act['speakers'] : []);
        $speakersList = ! empty($speakers) ? implode(', ', array_filter($speakers)) : 'des intervenants académiques et professionnels de renom';
        $participants = (int) ($act['checked_in_count'] ?: ($act['participants_count'] ?: ($act['expected_participants'] ?? 0)));
        $feedbacks = is_array($act['feedbacks'] ?? null) ? $act['feedbacks'] : [];
        $avgRating = (float) ($act['avg_rating'] ?? 0);
        $bilan = is_array($act['phase3_bilan'] ?? null) ? $act['phase3_bilan'] : [];

        $geminiKey = trim((string) (config('services.gemini.api_key') ?: env('GEMINI_API_KEY', '')));
        $aiText = null;
        $source = 'institutional_engine';

        if ($geminiKey !== '') {
            $modePrompts = [
                'press_release' => 'Rédige un communiqué de presse institutionnel officiel en français (200-250 mots) pour le Service Communication de l\'ENCG Fès (USMBA).',
                'report_summary' => 'Rédige une synthèse structurée de rapport post-événement en français (contexte, déroulé, chiffres clés, impact et perspectives).',
                'feedback_synthesis' => 'Rédige une synthèse analytique des retours de satisfaction des participants en français (points forts, axes d\'amélioration).',
                'social_post' => 'Rédige un post LinkedIn/Instagram dynamique et professionnel en français pour l\'ENCG Fès avec 5 hashtags pertinents.',
            ];
            $context = "Événement: {$title}\nClub: {$clubName}\nThème: {$theme}\nDate: {$date} ({$time})\nLieu: {$location}\nObjectifs: {$objectives}\nIntervenants: {$speakersList}\nParticipants: {$participants}\nNote moyenne: {$avgRating}/5 (".count($feedbacks)." avis)\nRésultats: ".($bilan['results_obtained'] ?? 'N/A');
            try {
                $resp = Http::timeout(10)->post(
                    'https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key='.$geminiKey,
                    [
                        'contents' => [['parts' => [['text' => $modePrompts[$mode]."\n\nDonnées:\n".$context]]]],
                    ]
                );
                if ($resp->successful()) {
                    $candidate = $resp->json('candidates.0.content.parts.0.text');
                    if (is_string($candidate) && trim($candidate) !== '') {
                        $aiText = trim($candidate);
                        $source = 'gemini_ai';
                    }
                }
            } catch (\Throwable) {
                // Fallback to deterministic institutional generator below
            }
        }

        if ($aiText === null) {
            if ($mode === 'press_release') {
                $aiText = "COMMUNIQUÉ DE PRESSE — ENCG FÈS (USMBA)\n"
                    ."Fès, le ".now()->format('d/m/Y')."\n\n"
                    ."L'ENCG FÈS ACCUEILLE « ".mb_strtoupper($title)." » ORGANISÉ PAR {$clubName}\n\n"
                    ."Dans le cadre de sa dynamique d'excellence académique et d'ouverture sur son environnement socio-économique, l'École Nationale de Commerce et de Gestion de Fès (Université Sidi Mohamed Ben Abdellah) accueille le {$date} ({$time}) à {$location} l'événement « {$title} », porté par {$clubName}.\n\n"
                    ."Placé sous le thème « {$theme} », ce rendez-vous a pour ambition de {$objectives}. Il réunira {$speakersList}, devant un public estimé à {$participants} participants.\n\n"
                    ."Contact Presse : Service Communication & Relations Publiques — ENCG Fès (USMBA).";
            } elseif ($mode === 'report_summary') {
                $results = trim((string) ($bilan['results_obtained'] ?? '')) ?: 'Atteinte des objectifs pédagogiques et forte mobilisation estudiantine.';
                $recs = trim((string) ($bilan['recommendations'] ?? '')) ?: 'Reconduire l\'initiative lors de la prochaine année universitaire avec un élargissement des partenaires.';
                $aiText = "SYNTHÈSE EXÉCUTIVE DU RAPPORT POST-ÉVÉNEMENT\n"
                    ."• Intitulé : {$title} ({$clubName})\n"
                    ."• Date & Lieu : {$date} à {$location}\n"
                    ."• Participation : {$participants} participants enregistrés"
                    .($act['registrations_count'] > 0 ? " (Taux de présence : {$act['attendance_rate_pct']}%)" : '')."\n"
                    ."• Intervenants : {$speakersList}\n"
                    ."• Résultats clés : {$results}\n"
                    ."• Perspectives : {$recs}";
            } elseif ($mode === 'feedback_synthesis') {
                $comments = array_values(array_filter(array_map(fn ($f) => trim((string) ($f['comment'] ?? '')), $feedbacks)));
                $sample = ! empty($comments) ? implode(' ; ', array_slice($comments, 0, 5)) : 'Excellente organisation générale et pertinence de la thématique.';
                $aiText = "SYNTHÈSE DES QUESTIONNAIRES DE SATISFACTION\n"
                    ."• Événement : {$title}\n"
                    ."• Nombre de réponses : ".count($feedbacks)." participant(s)\n"
                    ."• Satisfaction globale moyenne : ".($avgRating > 0 ? "{$avgRating} / 5" : 'En cours de collecte')."\n"
                    ."• Points marquants relevés : {$sample}\n"
                    ."• Recommandation : Capitaliser sur la qualité d'accueil et diffuser les supports pédagogiques aux inscrits.";
            } else {
                $aiText = "✨ Retour sur « {$title} » à l'ENCG Fès ! 🎓\n\n"
                    ."Organisé par {$clubName} le {$date} à {$location}, cet événement autour de « {$theme} » a réuni {$participants} participants avec la contribution de {$speakersList}.\n\n"
                    ."Merci à toutes les équipes, intervenants et partenaires pour cette belle réussite institutionnelle ! 👏\n\n"
                    ."#ENCGFes #USMBA #VieAssociative #ExcellenceAcademique #Fes";
            }
        }

        return response()->json([
            'success' => true,
            'data' => [
                'mode' => $mode,
                'source' => $source,
                'content' => $aiText,
            ],
        ]);
    }

    public function studentMyClubAiGenerate(Request $request, string $activityId): JsonResponse
    {
        $access = $this->assertPresidentOwnsActivity($request, $activityId);
        if (! $access) {
            return response()->json(['success' => false, 'message' => 'Accès réservé au bureau du club.'], 403);
        }

        return $this->aiGenerateCommunication($request, $activityId);
    }

    /**
     * Trouver une activité par son host_token sécurisé (Agent d'Accueil — §6).
     */
    private function findActivityByHostToken(string $hostToken): ?array
    {
        $hostToken = trim($hostToken);
        if ($hostToken === '') {
            return null;
        }
        $institutions = Institution::all();
        foreach ($institutions as $inst) {
            $store = $this->getStore($inst);
            foreach ($store['activities'] as $idx => $act) {
                if ((string) ($act['host_token'] ?? '') === $hostToken) {
                    return [$inst, $store, $idx, $act];
                }
            }
        }

        return null;
    }

    /**
     * Mode Agent d'Accueil (sans mot de passe admin/président — scan QR & pointage uniquement §6).
     */
    public function publicHostEventInfo(string $hostToken): JsonResponse
    {
        $found = $this->findActivityByHostToken($hostToken);
        if (! $found) {
            return response()->json(['success' => false, 'message' => 'Lien Agent d’Accueil invalide ou expiré.'], 404);
        }
        [$institution, $store, , $act] = $found;
        $club = Club::find((int) ($act['club_id'] ?? 0));
        $prof = is_array($store['profiles'][(string) ($act['club_id'] ?? 0)] ?? null)
            ? $store['profiles'][(string) ($act['club_id'] ?? 0)]
            : [];
        $regs = is_array($act['registrations'] ?? null) ? $act['registrations'] : [];
        $attendees = is_array($act['attendees'] ?? null) ? $act['attendees'] : [];
        $regCount = count($regs);
        $checkedInReg = count(array_filter($regs, fn ($r) => ! empty($r['checked_in'])));

        return response()->json([
            'success' => true,
            'data' => [
                'id' => $act['id'],
                'title' => $act['title'],
                'club_name' => $club?->name ?? ($act['club_name'] ?? 'Club ENCG Fès'),
                'club_logo_url' => $prof['logo_url'] ?? ($club?->logo_url ?? null),
                'event_date' => $act['event_date'],
                'start_time' => $act['start_time'] ?? '14:00',
                'end_time' => $act['end_time'] ?? '18:00',
                'location' => $act['location'],
                'status' => $act['status'],
                'is_open' => in_array($act['status'] ?? '', ['approved', 'completed'], true),
                'registrations_count' => $regCount,
                'present_count' => count($attendees),
                'absent_count' => max(0, $regCount - $checkedInReg),
                'attendance_rate_pct' => $regCount > 0 ? round(($checkedInReg / $regCount) * 100, 1) : (count($attendees) > 0 ? 100 : 0),
                'recent_attendees' => array_slice(array_reverse($attendees), 0, 25),
            ],
        ]);
    }

    public function publicHostScanTicket(Request $request, string $hostToken): JsonResponse
    {
        $validated = $request->validate([
            'ticket_code' => 'required|string|max:80',
        ]);
        $found = $this->findActivityByHostToken($hostToken);
        if (! $found) {
            return response()->json(['success' => false, 'message' => 'Lien Agent d’Accueil invalide.'], 404);
        }
        [$institution, $store, $idx, $act] = $found;
        if (! in_array($act['status'] ?? '', ['approved', 'completed'], true)) {
            return response()->json(['success' => false, 'message' => 'Cet événement n’est pas ouvert au pointage.'], 403);
        }

        $code = strtoupper(trim($validated['ticket_code']));
        $regs = is_array($act['registrations'] ?? null) ? $act['registrations'] : [];
        $foundRegIdx = null;
        foreach ($regs as $i => $r) {
            if (strtoupper(trim((string) ($r['ticket_code'] ?? ''))) === $code) {
                $foundRegIdx = $i;
                break;
            }
        }
        if ($foundRegIdx === null) {
            return response()->json(['success' => false, 'message' => "Billet « {$code} » introuvable pour cet événement."], 404);
        }
        if (! empty($regs[$foundRegIdx]['checked_in'])) {
            return response()->json([
                'success' => true,
                'duplicate' => true,
                'message' => "⚠️ Doublon : {$regs[$foundRegIdx]['full_name']} est déjà pointé(e) !",
                'data' => $regs[$foundRegIdx],
            ]);
        }

        $nowIso = now()->toIso8601String();
        $regs[$foundRegIdx]['checked_in'] = true;
        $regs[$foundRegIdx]['checked_in_at'] = $nowIso;
        $act['registrations'] = $regs;

        $attendees = is_array($act['attendees'] ?? null) ? $act['attendees'] : [];
        $ref = 'ATT-'.strtoupper(substr(md5($act['id'].$code.microtime(true)), 0, 8));
        $attendees[] = [
            'ref' => $ref,
            'ticket_code' => $code,
            'full_name' => $regs[$foundRegIdx]['full_name'],
            'cne_or_cin' => $regs[$foundRegIdx]['cne_or_cin'] ?: $code,
            'email' => $regs[$foundRegIdx]['email'] ?? '',
            'filiere_or_org' => trim(($regs[$foundRegIdx]['filiere_or_dept'] ?? '').' '.($regs[$foundRegIdx]['institution_or_org'] ?? '')),
            'attendee_type' => ($regs[$foundRegIdx]['participant_status'] ?? 'student') === 'student' ? 'student' : 'external',
            'checked_in_at' => $nowIso,
        ];
        $act['attendees'] = $attendees;
        $act['participants_count'] = max((int) ($act['participants_count'] ?? 0), count($attendees));
        $act['updated_at'] = $nowIso;
        $store['activities'][$idx] = $act;
        $this->saveStore($institution, $store);

        return response()->json([
            'success' => true,
            'duplicate' => false,
            'message' => "✓ Entrée validée : {$regs[$foundRegIdx]['full_name']} ({$code})",
            'data' => $regs[$foundRegIdx],
        ]);
    }

    public function publicHostManualCheckin(Request $request, string $hostToken): JsonResponse
    {
        $validated = $request->validate([
            'full_name' => 'required|string|max:140',
            'cne_or_cin' => 'nullable|string|max:40',
            'filiere_or_org' => 'nullable|string|max:140',
        ]);
        $found = $this->findActivityByHostToken($hostToken);
        if (! $found) {
            return response()->json(['success' => false, 'message' => 'Lien Agent d’Accueil invalide.'], 404);
        }
        [$institution, $store, $idx, $act] = $found;
        if (! in_array($act['status'] ?? '', ['approved', 'completed'], true)) {
            return response()->json(['success' => false, 'message' => 'Cet événement n’est pas ouvert au pointage.'], 403);
        }

        $nowIso = now()->toIso8601String();
        $attendees = is_array($act['attendees'] ?? null) ? $act['attendees'] : [];
        $ref = 'ATT-'.strtoupper(substr(md5($act['id'].$validated['full_name'].microtime(true)), 0, 8));
        $entry = [
            'ref' => $ref,
            'full_name' => strip_tags(trim($validated['full_name'])),
            'cne_or_cin' => strip_tags(strtoupper(trim((string) ($validated['cne_or_cin'] ?? '')))),
            'email' => '',
            'filiere_or_org' => strip_tags(trim((string) ($validated['filiere_or_org'] ?? 'ENCG Fès'))),
            'attendee_type' => 'student',
            'checked_in_at' => $nowIso,
        ];
        $attendees[] = $entry;
        $act['attendees'] = $attendees;
        $act['participants_count'] = max((int) ($act['participants_count'] ?? 0), count($attendees));
        $act['updated_at'] = $nowIso;
        $store['activities'][$idx] = $act;
        $this->saveStore($institution, $store);

        return response()->json([
            'success' => true,
            'message' => "✓ Pointage sur place enregistré pour {$entry['full_name']}.",
            'data' => $entry,
        ], 201);
    }

    /**
     * Portail Public « Agenda des Événements ENCG Fès » (§12 — Évolution 3).
     */
    public function publicEventsAgenda(): JsonResponse
    {
        $institution = Institution::first();
        if (! $institution) {
            return response()->json(['success' => true, 'data' => []]);
        }
        $overview = $this->buildOverviewData($institution);
        $events = [];
        foreach ($overview['activities'] as $act) {
            if (! in_array($act['status'] ?? '', ['approved', 'completed'], true)) {
                continue;
            }
            $maxCap = $act['max_capacity'] ?? null;
            $regCount = (int) ($act['registrations_count'] ?? 0);
            $deadline = $act['registration_deadline'] ?? null;
            $isFull = $maxCap !== null && $regCount >= (int) $maxCap;
            $isPastDeadline = $deadline !== null && now()->format('Y-m-d') > $deadline;

            $events[] = [
                'id' => $act['id'],
                'title' => $act['title'],
                'theme' => $act['theme'] ?? '',
                'type' => $act['type'] ?? 'Événement',
                'description' => $act['description'] ?? '',
                'club_name' => $act['club_name'] ?? 'Club ENCG Fès',
                'club_logo_url' => $act['club_logo_url'] ?? null,
                'event_date' => $act['event_date'],
                'start_time' => $act['start_time'] ?? '14:00',
                'end_time' => $act['end_time'] ?? '18:00',
                'location' => $act['location'] ?? 'ENCG Fès',
                'status' => $act['status'],
                'poster_url' => ($act['poster_status'] ?? '') === 'approved' ? ($act['poster_url'] ?? null) : null,
                'registrations_count' => $regCount,
                'checked_in_count' => (int) ($act['checked_in_count'] ?? 0),
                'max_capacity' => $maxCap,
                'spots_remaining' => $maxCap !== null ? max(0, (int) $maxCap - $regCount) : null,
                'registration_closed' => $isFull || $isPastDeadline,
                'checkin_token' => $act['checkin_token'] ?? '',
                'checkin_url' => $act['checkin_url'] ?? null,
            ];
        }

        return response()->json([
            'success' => true,
            'data' => $events,
        ]);
    }

    /**
     * Envoi en 1 clic du Questionnaire de Satisfaction par Email Resend aux participants (§7.4).
     */
    public function sendSatisfactionSurveyEmail(Request $request, string $activityId): JsonResponse
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $overview = $this->buildOverviewData($institution);
        $act = collect($overview['activities'])->firstWhere('id', $activityId);
        if (! $act) {
            return response()->json(['success' => false, 'message' => 'Activité introuvable.'], 404);
        }
        if (! in_array($act['status'] ?? '', ['approved', 'completed'], true)) {
            return response()->json(['success' => false, 'message' => 'L’activité doit être approuvée pour envoyer le questionnaire.'], 403);
        }

        $frontendUrl = rtrim((string) (config('app.frontend_url') ?: 'https://erp.irsale.fr'), '/');
        $surveyUrl = $frontendUrl.'/evenement/presence/'.($act['checkin_token'] ?? '').'?survey=1';

        $recipients = [];
        foreach (is_array($act['attendees'] ?? null) ? $act['attendees'] : [] as $att) {
            $em = mb_strtolower(trim((string) ($att['email'] ?? '')));
            if ($em !== '' && filter_var($em, FILTER_VALIDATE_EMAIL)) {
                $recipients[$em] = (string) ($att['full_name'] ?? 'Participant(e)');
            }
        }
        foreach (is_array($act['registrations'] ?? null) ? $act['registrations'] : [] as $reg) {
            $em = mb_strtolower(trim((string) ($reg['email'] ?? '')));
            if ($em !== '' && filter_var($em, FILTER_VALIDATE_EMAIL) && ! isset($recipients[$em])) {
                $recipients[$em] = (string) ($reg['full_name'] ?? 'Participant(e)');
            }
        }

        if (empty($recipients)) {
            return response()->json([
                'success' => false,
                'message' => 'Aucun participant avec adresse e-mail renseignée pour cet événement.',
            ], 422);
        }

        $sent = 0;
        foreach ($recipients as $email => $name) {
            try {
                Mail::to($email)->send(new ClubEventSurveyMail(
                    $name,
                    (string) ($act['club_name'] ?? 'Club ENCG Fès'),
                    (string) ($act['title'] ?? 'Événement ENCG Fès'),
                    (string) ($act['event_date'] ?? ''),
                    $surveyUrl
                ));
                $sent++;
            } catch (\Throwable) {
                // Continue sending remaining recipients
            }
        }

        return response()->json([
            'success' => true,
            'message' => "Questionnaire de satisfaction envoyé par e-mail à {$sent} participant(s) !",
            'data' => [
                'sent_count' => $sent,
                'total_with_email' => count($recipients),
            ],
        ]);
    }

    public function studentMyClubSendSurveyEmail(Request $request, string $activityId): JsonResponse
    {
        if (! $this->assertPresidentOwnsActivity($request, $activityId)) {
            return response()->json(['success' => false, 'message' => 'Accès réservé au bureau du club.'], 403);
        }

        return $this->sendSatisfactionSurveyEmail($request, $activityId);
    }

    /**
     * Attestation Officielle d'Agrément / Renouvellement de Club (PDF avec en-tête 3 logos + QR Code).
     */
    public function downloadClubAccreditationPdf(Request $request, int $clubId)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $overview = $this->buildOverviewData($institution);
        $club = collect($overview['clubs'])->firstWhere('id', $clubId);
        abort_if(! $club, 404, 'Club introuvable.');

        $store = $this->getStore($institution);
        $profile = is_array($store['profiles'][(string) $clubId] ?? null) ? $store['profiles'][(string) $clubId] : [];
        $clubMerged = array_merge($club, [
            'domiciled_at_encgf' => $profile['domiciled_at_encgf'] ?? true,
            'president_cin' => $profile['president_cin'] ?? '',
            'renewed_for_year' => $profile['renewed_for_year'] ?? '2026/2027',
        ]);

        $academicYear = (string) ($clubMerged['renewed_for_year'] ?: '2026/2027');
        $accreditationRef = sprintf('AGR-ENCGF-%s-%03d', str_replace('/', '', $academicYear), $clubId);

        $pdf = app(OfficialPdfFactory::class)->make('pdf.club_accreditation_certificate', [
            'club' => $clubMerged,
            'clubLogoBase64' => $this->publicImageToBase64($club['logo_url'] ?? null),
            'academicYear' => $academicYear,
            'accreditationRef' => $accreditationRef,
            'issuedAt' => now()->format('d/m/Y'),
        ])->setPaper('a4', 'portrait');

        return $pdf->stream('Agrement_Club_'.Str::slug($club['name'] ?? 'club').'_'.str_replace('/', '-', $academicYear).'.pdf');
    }

    public function studentMyClubAccreditationPdf(Request $request)
    {
        $user = $request->user();
        $institution = Institution::find($user->institution_id ?? 1) ?? Institution::first();
        $access = $this->resolveClubBureauAccess($institution, $user);
        abort_if(! $access, 403, 'Accès réservé au bureau du club.');

        return $this->downloadClubAccreditationPdf($request, (int) $access['club_id']);
    }

    /**
     * Relancer un Club (Notification temps réel + Email Resend) pour bilan en retard ou complément manquant.
     */
    public function remindClubForActivity(Request $request, string $activityId): JsonResponse
    {
        $validated = $request->validate([
            'note' => 'nullable|string|max:500',
        ]);

        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $store = $this->getStore($institution);
        $act = collect($store['activities'])->firstWhere('id', $activityId);
        if (! $act) {
            return response()->json(['success' => false, 'message' => 'Activité introuvable.'], 404);
        }

        $clubId = (int) ($act['club_id'] ?? 0);
        $club = Club::find($clubId);
        $clubName = $club?->name ?? ($act['club_name'] ?? 'Club ENCG Fès');
        $profile = is_array($store['profiles'][(string) $clubId] ?? null) ? $store['profiles'][(string) $clubId] : [];
        $presEmail = mb_strtolower(trim((string) ($profile['president_email'] ?? '')));
        $presName = trim((string) ($profile['president_name'] ?? 'Président(e) du Club'));

        $status = (string) ($act['status'] ?? 'pending');
        $reasonLabel = $status === 'changes_requested'
            ? 'Compléments demandés en attente sur votre dossier'
            : 'Bilan post-événement, photos & clôture Phase 3 en attente';
        $customNote = trim((string) ($validated['note'] ?? ''));

        $notifiedInApp = false;
        if ($presEmail !== '') {
            $presUser = User::whereRaw('LOWER(email) = ?', [$presEmail])->first();
            if ($presUser) {
                $presUser->notify(new ClubCommunicationAgentNotification(
                    "Relance Service Communication : {$act['title']}",
                    $reasonLabel.($customNote !== '' ? " — {$customNote}" : ''),
                    $clubName,
                    'club_activity_reminder',
                    '/student/mon-club'
                ));
                $notifiedInApp = true;
            }
        }

        $emailSent = false;
        if ($presEmail !== '' && filter_var($presEmail, FILTER_VALIDATE_EMAIL)) {
            $frontendUrl = rtrim((string) (config('app.frontend_url') ?: 'https://erp.irsale.fr'), '/');
            try {
                Mail::to($presEmail)->send(new ClubReminderMail(
                    $clubName,
                    $presName,
                    (string) ($act['title'] ?? 'Activité Club'),
                    (string) ($act['event_date'] ?? ''),
                    $reasonLabel,
                    $customNote,
                    $frontendUrl.'/student/mon-club'
                ));
                $emailSent = true;
            } catch (\Throwable) {
                // Non-blocking if mail transport unavailable
            }
        }

        if (! $notifiedInApp && ! $emailSent) {
            return response()->json([
                'success' => false,
                'message' => 'Aucune adresse e-mail de Président n’est renseignée pour ce club.',
            ], 422);
        }

        return response()->json([
            'success' => true,
            'message' => "Relance envoyée au Président de {$clubName}".($emailSent ? ' (Notification + Email ✓)' : ' (Notification temps réel ✓)').' !',
        ]);
    }

    /**
     * Dossier Complet d'Archivage d'un Événement (ZIP — Cahier des Charges §5.4).
     */
    public function exportActivityArchiveZip(Request $request, string $activityId)
    {
        $institution = Institution::find($request->user()->institution_id ?? 1) ?? Institution::first();
        $overview = $this->buildOverviewData($institution);
        $activity = collect($overview['activities'])->firstWhere('id', $activityId);
        abort_if(! $activity, 404, 'Activité introuvable.');

        $club = collect($overview['clubs'])->firstWhere('id', (int) ($activity['club_id'] ?? 0));
        $tmpPath = storage_path('app/tmp_archive_'.Str::random(10).'.zip');
        $zip = new \ZipArchive();
        abort_if($zip->open($tmpPath, \ZipArchive::CREATE | \ZipArchive::OVERWRITE) !== true, 500, 'Impossible de créer l’archive ZIP.');

        // 1. Fiche descriptive & métadonnées
        $ficheLines = [
            'DOSSIER D’ARCHIVAGE NUMÉRIQUE — ENCG FÈS (USMBA)',
            str_repeat('=', 60),
            'Événement : '.($activity['title'] ?? ''),
            'Club : '.($activity['club_name'] ?? ''),
            'Année Universitaire : '.($activity['academic_year'] ?? '2026/2027'),
            'Type : '.($activity['type'] ?? ''),
            'Thème : '.($activity['theme'] ?? '—'),
            'Date & Horaire : '.($activity['event_date'] ?? '').' ('.($activity['start_time'] ?? '').' - '.($activity['end_time'] ?? '').')',
            'Lieu : '.($activity['location'] ?? ''),
            'Encadrant : '.($activity['supervisor_name'] ?? '—'),
            'Sponsors : '.($activity['sponsors'] ?? 'Aucun'),
            'Statut : '.($activity['status'] ?? ''),
            'Participants : '.($activity['participants_count'] ?? $activity['checked_in_count'] ?? 0),
            'Budget dépensé : '.($activity['total_spent_dh'] ?? 0).' DH',
            '',
            'OBJECTIFS :',
            (string) ($activity['objectives'] ?? '—'),
            '',
            'DESCRIPTION :',
            (string) ($activity['description'] ?? '—'),
        ];
        $zip->addFromString('01_Fiche_Descriptive.txt', implode("\r\n", $ficheLines));

        // 2. Rapport Post-Événement Word (.doc)
        try {
            $wordHtml = view('pdf.club_event_post_report_word', [
                'activity' => $activity,
                'club' => $club,
                'generatedAt' => now()->format('d/m/Y H:i'),
            ])->render();
            $zip->addFromString('02_Rapport_Post_Evenement.doc', "\xEF\xBB\xBF".$wordHtml);
        } catch (\Throwable) {
            // Non-blocking
        }

        // 3. Liste des présences & inscrits CSV
        $csvRows = ["\xEF\xBB\xBFStatut;Nom et Prénom;CNE/CIN;Filière/Organisme;Email;Horodatage"];
        foreach ($activity['attendees'] ?? [] as $att) {
            $csvRows[] = implode(';', [
                'Présent',
                '"'.str_replace('"', '""', (string) ($att['full_name'] ?? '')).'"',
                (string) ($att['cne_or_cin'] ?? ''),
                '"'.str_replace('"', '""', (string) ($att['filiere_or_org'] ?? '')).'"',
                (string) ($att['email'] ?? ''),
                (string) ($att['checked_in_at'] ?? ''),
            ]);
        }
        $zip->addFromString('03_Liste_Participants_Presences.csv', implode("\n", $csvRows));

        // 4. Affiche officielle & Programme si présents sur le disque public
        $addStorageFile = function (?string $url, string $zipPrefix) use ($zip) {
            if (! $url || ! str_starts_with($url, '/storage/')) {
                return;
            }
            $rel = ltrim(substr($url, strlen('/storage/')), '/');
            $full = Storage::disk('public')->path($rel);
            if (is_file($full)) {
                $ext = pathinfo($full, PATHINFO_EXTENSION) ?: 'bin';
                $zip->addFile($full, "{$zipPrefix}.{$ext}");
            }
        };
        $addStorageFile($activity['poster_url'] ?? null, '04_Affiche_Officielle');
        $addStorageFile($activity['program_file_url'] ?? null, '05_Programme_Previsionnel');

        // 5. Photos & documents médias
        $pIdx = 1;
        foreach ($activity['photos'] ?? [] as $ph) {
            $addStorageFile($ph['url'] ?? null, sprintf('06_Photos/photo_%02d', $pIdx++));
        }

        $zip->close();

        $filename = 'Archive_Complete_'.Str::slug($activity['title'] ?? 'evenement').'.zip';

        return response()->download($tmpPath, $filename, [
            'Content-Type' => 'application/zip',
        ])->deleteFileAfterSend(true);
    }
}
