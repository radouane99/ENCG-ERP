<?php

namespace App\Services;

use App\Domain\Deliberation\LmdRules;
use App\Mail\DocumentRequestCreatedMail;
use App\Mail\DocumentRequestStatusMail;
use App\Models\AcademicYear;
use App\Models\DocumentRequest;
use App\Models\DocumentType;
use App\Models\Filiere;
use App\Models\GeneratedDocument;
use App\Models\NotificationLog;
use App\Models\Student;
use App\Models\User;
use App\Notifications\DocumentRequestCreatedNotification;
use App\Notifications\DocumentRequestStatusUpdatedNotification;
use App\Notifications\NewDocumentRequestAdminNotification;
use App\Services\Academic\DeliberationService;
use App\Services\Core\DynamicGuichetService;
use App\Services\Core\OfficialTextTemplateService;
use App\Services\Core\PdfEngineService;
use App\Services\Core\SignatureDelegationService;
use App\Services\Core\WorkflowPolicyService;
use App\Support\Utf8Text;
use Carbon\Carbon;
use Exception;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\View;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use SimpleSoftwareIO\QrCode\Facades\QrCode;

class DocumentRequestService
{
    public function __construct(
        private PdfEngineService $pdfEngine
    ) {}

    /**
     * Vérifier l'éligibilité.
     */
    public function checkEligibility(Student $student, DocumentType $type): bool
    {
        if (! $type->is_active) {
            return false;
        }

        $hasPending = DocumentRequest::where('student_id', $student->id)
            ->where('document_type_id', $type->id)
            ->whereIn('status', ['pending', 'processing'])
            ->exists();

        if ($hasPending) {
            throw ValidationException::withMessages([
                'document_type_id' => 'Vous avez déjà une demande en cours pour ce type de document.',
            ]);
        }

        $policy = app(WorkflowPolicyService::class)->getSection('guichet_documents', (int) $student->institution_id);
        $maxPending = (int) ($policy['max_pending_requests_per_student'] ?? 5);
        $pendingCount = DocumentRequest::where('student_id', $student->id)
            ->whereIn('status', ['pending', 'processing'])
            ->count();

        if ($pendingCount >= $maxPending) {
            throw ValidationException::withMessages([
                'document_type_id' => "Vous avez atteint la limite maximale de {$maxPending} demande(s) en cours simultanément.",
            ]);
        }

        return true;
    }

    /**
     * Créer une demande de document.
     */
    public function createRequest(Student $student, array $data): DocumentRequest
    {
        $type = DocumentType::findOrFail($data['document_type_id']);
        $this->checkEligibility($student, $type);

        $adminNotes = [];
        if (! empty($data['motif'])) {
            $adminNotes['motif'] = $data['motif'];
        }

        $docRequest = DocumentRequest::create([
            'student_id' => $student->id,
            'document_type_id' => $type->id,
            'status' => 'pending',
            'requested_at' => now(),
            'admin_notes' => $adminNotes,
        ]);

        $studentUser = $student->user;

        try {
            // Notification étudiant
            if ($studentUser) {
                $studentUser->notify(new DocumentRequestCreatedNotification($docRequest));
            }

            // Notification admins
            $guichetPolicy = app(WorkflowPolicyService::class)->getSection('guichet_documents', (int) $student->institution_id);
            if ($guichetPolicy['auto_notify_admins_on_request'] ?? true) {
                User::role(['super-admin', 'institution-admin', 'director', 'admin'])
                    ->where('institution_id', $student->institution_id)
                    ->get()
                    ->each(fn ($admin) => $admin->notify(new NewDocumentRequestAdminNotification($docRequest, $studentUser)));
            }
        } catch (\Throwable $e) {
            Log::error('Échec notification création demande: '.$e->getMessage());
        }

        // Email admin
        try {
            Mail::to(config('mail.from.address', 'admin@encg-fes.ma'))
                ->send(new DocumentRequestCreatedMail([
                    'student_name' => $studentUser?->name ?? 'Étudiant',
                    'student_cne' => $student->cne ?? 'N/A',
                    'document_type' => $type->name,
                    'request_id' => $docRequest->id,
                ]));
        } catch (\Throwable $e) {
            Log::error('Échec email admin: '.$e->getMessage());
        }

        return $docRequest;
    }

    /**
     * Traiter une demande.
     */
    public function processRequest(DocumentRequest $request, string $status, ?array $adminNotes = null): DocumentRequest
    {
        return DB::transaction(function () use ($request, $status, $adminNotes) {
            $request->update([
                'status' => $status,
                'admin_notes' => $adminNotes,
                'processed_at' => in_array($status, ['ready', 'approved'], true) ? now() : null,
            ]);

            if (in_array($status, ['ready', 'approved'], true)) {
                $this->generateDocumentPdf($request);
            }

            $fresh = $request->fresh(['student.user', 'documentType']);
            $studentUser = $fresh->student?->user;

            try {
                if ($studentUser) {
                    $studentUser->notify(new DocumentRequestStatusUpdatedNotification($fresh));

                    if (! empty($studentUser->email)) {
                        Mail::to($studentUser->email)->send(new DocumentRequestStatusMail([
                            'student_name' => $studentUser->name,
                            'document_type' => $fresh->documentType?->name ?? 'Document',
                            'request_id' => $fresh->id,
                            'status' => $status,
                            'rejection_reason' => $adminNotes['reason'] ?? null,
                        ]));

                        NotificationLog::create([
                            'user_id' => $studentUser->id,
                            'type' => 'email',
                            'recipient' => $studentUser->email,
                            'message' => "Email statut [{$fresh->documentType?->name}] envoyé.",
                            'status' => 'sent',
                        ]);
                    }
                }
            } catch (\Throwable $e) {
                Log::error('Échec notification/email statut: '.$e->getMessage());
            }

            return $fresh;
        });
    }

    /**
     * Récupérer le document généré.
     */
    public function getGeneratedDocument(DocumentRequest $request): ?GeneratedDocument
    {
        return GeneratedDocument::where('document_request_id', $request->id)->latest('id')->first();
    }

    /**
     * Retourner le PDF déjà généré s'il existe sur disque et est à jour, sinon le générer.
     */
    public function getOrGenerateDocumentPdf(DocumentRequest $request, bool $forceRefresh = false): GeneratedDocument
    {
        if (! $forceRefresh) {
            $existing = $this->getGeneratedDocument($request);
            if (
                $existing
                && $existing->file_path
                && Storage::disk('private')->exists($existing->file_path)
                && $existing->updated_at
                && ($request->updated_at === null || $existing->updated_at->gte($request->updated_at))
            ) {
                return $existing;
            }
        }

        return $this->generateDocumentPdf($request);
    }

    /**
     * Générer le PDF du document.
     */
    public function generateDocumentPdf(DocumentRequest $request): GeneratedDocument
    {
        $request->loadMissing(['student.user', 'documentType']);

        $student = $request->student;
        $type = $request->documentType;
        $viewName = $this->resolveViewName($type);

        if (! View::exists($viewName)) {
            throw new Exception("Vue [{$viewName}] introuvable.");
        }

        $academicYear = AcademicYear::where('is_current', true)->first();
        $year = $academicYear?->displayLabel() ?? (now()->year.'-'.(now()->year + 1));

        $trackingCode = Str::upper($type->code.'-'.Str::random(12));
        $verifyUrl = route('document.verify', ['documentId' => $trackingCode]);
        $qrBase64 = 'data:image/svg+xml;base64,'.base64_encode(QrCode::size(100)->generate($verifyUrl));

        $logoPath = public_path('logo-encg.png');
        $logoBase64 = file_exists($logoPath)
            ? 'data:image/png;base64,'.base64_encode(file_get_contents($logoPath))
            : '';

        // Resolve student photo
        $photoPath = null;
        $photoBase64 = null;
        $photoRelPath = null;

        $targetCne = $student?->cne ?? $request->student?->cne;

        if ($student) {
            $photoDoc = DB::table('student_documents')
                ->where('student_id', $student->id)
                ->whereIn('type', ['photo', 'PHOTO', 'photo_identite'])
                ->latest('id')
                ->first();

            $photoRelPath = $photoDoc?->file_path ?? $student->photo_path;

            if (! $photoRelPath && ! empty($targetCne)) {
                $appDoc = DB::table('applications')->where('cne', $targetCne)->first();
                $photoRelPath = $appDoc?->photo_path;
            }
        }

        if ($photoRelPath) {
            $cleanRel = ltrim(preg_replace('/^\/?storage\//', '', $photoRelPath), '/');
            $candidates = [
                $photoRelPath,
                storage_path('app/public/'.$cleanRel),
                storage_path('app/private/'.$cleanRel),
                storage_path('app/'.$cleanRel),
                public_path($photoRelPath),
                public_path('storage/'.$cleanRel),
                public_path($cleanRel),
            ];

            foreach ($candidates as $cand) {
                if ($cand && file_exists($cand) && ! is_dir($cand)) {
                    $photoPath = $cand;
                    $mime = mime_content_type($cand) ?: 'image/jpeg';
                    $photoBase64 = 'data:'.$mime.';base64,'.base64_encode(file_get_contents($cand));
                    break;
                }
            }
        }

        // Glob fallback for candidate_documents
        if (! $photoBase64 && $targetCne) {
            $globPattern = storage_path('app/public/candidate_documents/PHOTO_'.$targetCne.'*');
            $files = glob($globPattern);
            if (! empty($files) && file_exists($files[0])) {
                $photoPath = $files[0];
                $mime = mime_content_type($files[0]) ?: 'image/jpeg';
                $photoBase64 = 'data:'.$mime.';base64,'.base64_encode(file_get_contents($files[0]));
            }
        }

        if (! $photoBase64) {
            $avatarSvg = '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="260" viewBox="0 0 200 260" fill="none"><rect width="200" height="260" rx="8" fill="#F1F5F9"/><circle cx="100" cy="95" r="42" fill="#CBD5E1"/><path d="M30 220C30 175 60 160 100 160C140 160 170 175 170 220V240H30V220Z" fill="#94A3B8"/><circle cx="100" cy="92" r="34" fill="#E2E8F0"/><path d="M45 220C45 185 70 172 100 172C130 172 155 185 155 220V235H45V220Z" fill="#0F2863"/></svg>';
            $photoBase64 = 'data:image/svg+xml;base64,'.base64_encode($avatarSvg);
        }

        $appRecord = $targetCne ? DB::table('applications')->where('cne', $targetCne)->first() : null;

        $studentName = ($student?->user?->name)
            ? strtoupper($student->user->name)
            : (strtoupper(trim(($student?->last_name ?? $appRecord?->last_name ?? '').' '.($student?->first_name ?? $appRecord?->first_name ?? ''))) ?: '—');

        $birthDate = $student?->birth_date
            ? Carbon::parse($student->birth_date)->format('d/m/Y')
            : ($appRecord?->birth_date ? Carbon::parse($appRecord->birth_date)->format('d/m/Y') : 'Non renseignée');

        $birthCity = strtoupper(trim((string) ($student?->birth_place ?? $student?->birth_city ?? $appRecord?->birth_city ?? $appRecord?->birth_place ?? '')));
        if (empty($birthCity) || $birthCity === 'N/A') {
            $birthCity = 'Non renseigné';
        }

        $cinVal = $student?->cin ?? $student?->cnie ?? $student?->user?->cin ?? $appRecord?->cin ?? 'Non renseigné';
        $cneVal = $student?->cne ?? $targetCne ?? 'Non renseigné';

        $bacNationalNote = $student?->bac_national_note ?? $appRecord?->bac_national_note ?? '—';
        $bacRegionalNote = $student?->bac_regional_note ?? $appRecord?->bac_regional_note ?? '—';
        $bacGeneralNote = $student?->bac_general_note ?? $student?->bac_average ?? $appRecord?->bac_note ?? '—';
        $selectionList = $student?->selection_list ?? $appRecord?->selection_list ?? $appRecord?->admission_status ?? '—';

        $physBac = request()->query('phys_bac', '1') !== '0';
        $physReleve = request()->query('phys_releve', '1') !== '0';
        $physCnie = request()->query('phys_cnie', '1') !== '0';
        $physPhoto = request()->query('phys_photo', '1') !== '0';
        $physNaissance = request()->query('phys_naissance', request()->query('phys_fiche', '1')) !== '0';

        $resolvedPathway = $student ? ($student->pathways()->with(['filiere', 'group.filiere'])->latest()->first() ?? $student->latestPathway) : null;
        $resolvedGroup = $resolvedPathway?->group ?? null;
        $resolvedFiliereName = $resolvedGroup?->filiere?->name
            ?? $resolvedPathway?->filiere?->name
            ?? $student?->filiere?->name
            ?? $student?->filiere_name
            ?? 'Non renseignée';
        $resolvedSemesterCode = $resolvedPathway?->current_semester ? ('S'.$resolvedPathway->current_semester) : null;
        if ($resolvedSemesterCode && ! str_contains(mb_strtoupper($resolvedFiliereName), mb_strtoupper($resolvedSemesterCode))) {
            $resolvedFiliereName = "{$resolvedSemesterCode} — {$resolvedFiliereName}";
        }
        $resolvedGroupName = $resolvedGroup?->name ?? $student?->group_name ?? '—';

        $data = [
            'student' => $student,
            'professor' => $student?->user?->professor ?? $student->user ?? $student,
            'studentName' => $studentName,
            'cne' => $cneVal,
            'cin' => $cinVal,
            'birthDate' => $birthDate,
            'birthCity' => $birthCity,
            'nationality' => $student?->nationality ?? 'Marocaine',
            'bacSerie' => $student?->bac_serie ?? $student?->bac_type ?? $appRecord?->bac_serie ?? '—',
            'bacMention' => $student?->bac_mention ?? $appRecord?->bac_mention ?? '—',
            'bacNationalNote' => $bacNationalNote,
            'bacRegionalNote' => $bacRegionalNote,
            'bacGeneralNote' => $bacGeneralNote,
            'selectionList' => $selectionList,
            'physBac' => $physBac,
            'physReleve' => $physReleve,
            'physCnie' => $physCnie,
            'physPhoto' => $physPhoto,
            'physNaissance' => $physNaissance,
            'highSchool' => $student?->high_school ?? $appRecord?->high_school ?? '—',
            'academy' => $student?->academy ?? $student?->region ?? $appRecord?->academy ?? '—',
            'filiereName' => $resolvedFiliereName,
            'groupName' => $resolvedGroupName,
            'photoPath' => $photoPath,
            'photoBase64' => $photoBase64,
            'documentRequest' => $request,
            'date' => now()->format('d/m/Y'),
            'year' => $year,
            'academicYear' => $year,
            'qrBase64' => $qrBase64,
            'qrCodeBase64' => $qrBase64,
            'logoBase64' => $logoBase64,
            'signatoryTitle' => $request->admin_notes['signatory_title'] ?? null,
        ];

        if ($viewName === 'pdf.releve_notes' || $viewName === 'pdf.transcript') {
            $studentUser = $student->user;
            $studentName = $studentUser ? strtoupper($studentUser->name) : strtoupper(($student->last_name ?? '').' '.($student->first_name ?? ''));
            $data['studentName'] = $studentName;

            $pathway = $student->pathways()->with('filiere')->latest()->first() ?? $student->latestPathway;
            $filiere = $pathway?->filiere ?? Filiere::first();
            $filiereId = $filiere?->id ?? 1;
            $filiereName = $filiere?->name ?? 'Tronc Commun ENCG Fès';
            $data['filiereName'] = $filiereName;
            $yearLevel = (int) ($pathway?->year_level ?? 0);
            $currentSemNum = (int) ($pathway?->current_semester ?? 0);
            if ($yearLevel <= 0 && $currentSemNum > 0) {
                $yearLevel = (int) ceil($currentSemNum / 2);
            }
            if ($yearLevel <= 0) {
                $yearLevel = 1;
            }
            $defaultOddNum = ($yearLevel * 2) - 1;
            $defaultEvenNum = $yearLevel * 2;

            $oddMods = [];
            $evenMods = [];
            $oddAvg = 0.00;
            $evenAvg = 0.00;
            $annualAvg = 0.00;
            $annualDecision = 'V';
            $oddSemesterLabel = 'S'.$defaultOddNum;
            $evenSemesterLabel = 'S'.$defaultEvenNum;
            $defaultYearLabel = AcademicYear::currentShortLabel();
            if ($defaultYearLabel === '—') {
                $defaultYearLabel = AcademicYear::toShortLabel($data['year'] ?? '2026-2027');
            }

            try {
                $currentYearId = AcademicYear::where('is_current', true)->value('id') ?? 1;
                $annualData = app(DeliberationService::class)->calculateAnnualCompensation($filiereId, (int) $currentYearId, $yearLevel);
                $studentRow = collect($annualData['students'] ?? [])->firstWhere('student_id', $student->id);
                if (! empty($annualData['odd_semester_label'])) {
                    $oddSemesterLabel = $annualData['odd_semester_label'];
                }
                if (! empty($annualData['even_semester_label'])) {
                    $evenSemesterLabel = $annualData['even_semester_label'];
                }

                if ($studentRow && ! empty($studentRow['modules_detail'])) {
                    $annualAvg = round(floatval($studentRow['annual_average'] ?? 0), 2);
                    $oddAvg = round(floatval($studentRow['odd_semester_avg'] ?? 0), 2);
                    $evenAvg = round(floatval($studentRow['even_semester_avg'] ?? 0), 2);
                    $annualDecision = $studentRow['decision'] ?? ($annualAvg >= LmdRules::VALIDATION_THRESHOLD ? 'V' : 'AJ');
                    if (! empty($studentRow['odd_semester_label'])) {
                        $oddSemesterLabel = $studentRow['odd_semester_label'];
                    }
                    if (! empty($studentRow['even_semester_label'])) {
                        $evenSemesterLabel = $studentRow['even_semester_label'];
                    }

                    foreach ($studentRow['modules_detail'] as $m) {
                        $score = floatval($m['final_grade']);
                        $rawDec = $m['decision'] ?? ($score >= LmdRules::VALIDATION_THRESHOLD ? 'V' : ($annualAvg >= LmdRules::VALIDATION_THRESHOLD && $score >= LmdRules::ELIMINATORY_THRESHOLD ? 'V.Comp' : 'NV'));

                        $isCompensated = ($rawDec === 'V.Comp' || $rawDec === 'VPC' || ($annualAvg >= LmdRules::VALIDATION_THRESHOLD && $score >= LmdRules::ELIMINATORY_THRESHOLD && $score < LmdRules::VALIDATION_THRESHOLD));
                        $decCode = $isCompensated ? 'V.COMP' : ($score >= LmdRules::VALIDATION_THRESHOLD ? 'VALIDÉ' : 'NON VALIDÉ');

                        $semNum = (int) ($m['semester_number'] ?? 0);
                        if ($semNum <= 0 && preg_match('/-S(\d+)-/i', (string) ($m['code'] ?? ''), $matches)) {
                            $semNum = (int) $matches[1];
                        }
                        if ($semNum <= 0) {
                            $semNum = $defaultOddNum;
                        }

                        $yearShort = AcademicYear::toShortLabel($m['validation_year'] ?? null);
                        $modItem = [
                            'code' => $m['code'] ?? 'MOD',
                            'name' => Utf8Text::repair($m['name'] ?? 'Module') ?? 'Module',
                            'score' => $score,
                            'is_validated' => $score >= LmdRules::VALIDATION_THRESHOLD || $isCompensated,
                            'is_comp' => $isCompensated,
                            'decision' => $decCode,
                            'semester' => $semNum,
                            'session' => ($m['is_historical'] ?? false) ? 'Antérieur' : 'Session Normale',
                            'academic_year' => $yearShort !== '—' ? $yearShort : $defaultYearLabel,
                        ];

                        if ($semNum % 2 !== 0) {
                            $oddMods[] = $modItem;
                        } else {
                            $evenMods[] = $modItem;
                        }
                    }
                }
            } catch (\Throwable $e) {
                Log::warning('Relevé calculation fallback: '.$e->getMessage());
            }

            // Derive exact semester labels from real loaded modules (never mislabel S5 as S1)
            if (! empty($oddMods)) {
                $detectedOddSem = (int) ($oddMods[0]['semester'] ?? 0);
                if ($detectedOddSem > 0) {
                    $oddSemesterLabel = 'S'.$detectedOddSem;
                    $evenSemesterLabel = 'S'.($detectedOddSem + 1);
                }
            } elseif (! empty($evenMods)) {
                $detectedEvenSem = (int) ($evenMods[0]['semester'] ?? 0);
                if ($detectedEvenSem > 1) {
                    $evenSemesterLabel = 'S'.$detectedEvenSem;
                    $oddSemesterLabel = 'S'.($detectedEvenSem - 1);
                }
            }

            // Compute exact averages purely from real grades (ZERO fabricated fallback modules)
            if ($oddAvg <= 0 && ! empty($oddMods)) {
                $oddAvg = round((float) collect($oddMods)->avg('score'), 2);
            }
            if ($evenAvg <= 0 && ! empty($evenMods)) {
                $evenAvg = round((float) collect($evenMods)->avg('score'), 2);
            }

            if (! empty($oddMods) && ! empty($evenMods)) {
                $annualAvg = $annualAvg > 0 ? $annualAvg : round(($oddAvg + $evenAvg) / 2, 2);
            } elseif (! empty($oddMods)) {
                $annualAvg = $oddAvg;
            } elseif (! empty($evenMods)) {
                $annualAvg = $evenAvg;
            } else {
                $annualAvg = 0.00;
            }

            $mention = 'Ajourné';
            if ($annualAvg >= 16.0) {
                $mention = 'Très Bien';
            } elseif ($annualAvg >= 14.0) {
                $mention = 'Bien';
            } elseif ($annualAvg >= 12.0) {
                $mention = 'Assez Bien';
            } elseif ($annualAvg >= 10.0) {
                $mention = 'Passable';
            }

            $data['filiereName'] = Utf8Text::repair($filiereName) ?? $filiereName;
            $data['studentName'] = Utf8Text::repair($studentName) ?? $studentName;
            $data['oddModules'] = $oddMods;
            $data['evenModules'] = $evenMods;
            $data['oddAvg'] = $oddAvg;
            $data['evenAvg'] = $evenAvg;
            $data['avgGrade'] = $annualAvg;
            $data['annualDecision'] = $annualDecision;
            $data['mention'] = $mention;
            $data['oddSemesterLabel'] = $oddSemesterLabel;
            $data['evenSemesterLabel'] = $evenSemesterLabel;
        }

        if ($viewName === 'pdf.attestation_reussite') {
            $pathway = $student->pathways()->with('filiere')->latest()->first() ?? $student->latestPathway;
            $filiere = $pathway?->filiere ?? Filiere::first();
            $filiereId = $filiere?->id ?? 1;
            $yearLevel = (int) ($pathway?->year_level ?? 0);
            if ($yearLevel <= 0 && (int) ($pathway?->current_semester ?? 0) > 0) {
                $yearLevel = (int) ceil(((int) $pathway->current_semester) / 2);
            }
            if ($yearLevel <= 0) {
                $yearLevel = 1;
            }

            $annualAvg = 0.00;
            $annualDecision = 'AJ';

            try {
                $currentYearId = (int) (AcademicYear::where('is_current', true)->value('id') ?? 1);
                $annualData = app(DeliberationService::class)->calculateAnnualCompensation($filiereId, $currentYearId, $yearLevel);
                $studentRow = collect($annualData['students'] ?? [])->firstWhere('student_id', $student->id);

                if ($studentRow) {
                    $annualAvg = round(floatval($studentRow['annual_average'] ?? 0), 2);
                    $annualDecision = $studentRow['decision'] ?? ($annualAvg >= LmdRules::VALIDATION_THRESHOLD ? 'V' : 'AJ');
                }
            } catch (\Throwable $e) {
                Log::warning('Attestation de réussite check fallback: '.$e->getMessage());
            }

            $decisionUpper = strtoupper(trim($annualDecision));
            $isFraud = str_contains($decisionUpper, 'FRAUDE') || str_contains($decisionUpper, 'DISCIPLINAIRE');
            $isRedoublement = str_contains($decisionUpper, 'REDOUBLEMENT') || str_contains($decisionUpper, 'AJOURNÉ') || $decisionUpper === 'AJ';
            $isValidatedDecision = in_array($decisionUpper, ['V', 'V.COMP', 'VPC', 'VALIDÉ P. COMP (S1+S2)', 'VALIDÉ P. COMP', 'PASS_DETTES', 'VALIDE', 'ADMIS'], true);
            $isValidated = $isValidatedDecision && ! $isFraud && ! $isRedoublement && $annualAvg >= LmdRules::VALIDATION_THRESHOLD;

            if (! $isValidated) {
                $reason = $isFraud ? 'Sanction Disciplinaire pour Fraude' : ($isRedoublement ? 'Redoublement / Ajourné' : 'Moyenne Insuffisante < 10/20');
                throw new \DomainException("Attestation de Réussite non disponible : L'étudiant(e) ".($student->user?->name ?? $student->last_name)." n'a pas validé l'année académique (Décision PV Jury : {$reason} | Moyenne : {$annualAvg}/20).");
            }

            $mention = 'Passable';
            if ($annualAvg >= 16.0) {
                $mention = 'Très Bien';
            } elseif ($annualAvg >= 14.0) {
                $mention = 'Bien';
            } elseif ($annualAvg >= 12.0) {
                $mention = 'Assez Bien';
            }
            $data['mention'] = $mention;
            $data['annualAvg'] = $annualAvg;
        }

        if ($viewName === 'pdf.convention_stage') {
            $internship = $student?->internships()->latest()->first();
            if (! $internship) {
                throw new \DomainException("Convention de stage indisponible : aucune demande de stage déclarée en base pour l'étudiant(e) ".($student->user?->name ?? $student->cne ?? '').'.');
            }
            $data['internship'] = $internship;
            $data['conventionRef'] = $internship->reference_number ?? ('CONV-ENCG-'.date('Y').'-'.str_pad((string) ($request->id ?? $internship->id), 4, '0', STR_PAD_LEFT));
            $data['startDateStr'] = $internship->start_date ? Carbon::parse($internship->start_date)->format('d/m/Y') : '—';
            $data['endDateStr'] = $internship->end_date ? Carbon::parse($internship->end_date)->format('d/m/Y') : '—';
        }

        // Inject active signature delegation & official customizable PDF texts
        $institutionId = (int) ($student?->institution_id ?? 1);
        $signatory = app(SignatureDelegationService::class)->resolveActiveSignatory($institutionId, 'documents_guichet');
        $data['signatoryTitle'] = $signatory['signatory_title'];
        $data['signatoryName'] = $signatory['signatory_name'];
        $data['delegationNote'] = $signatory['delegation_note'];
        $data['isDelegated'] = $signatory['is_delegated'];

        $tplService = app(OfficialTextTemplateService::class);
        $footerVars = [
            'etablissement' => $student?->institution?->name ?? 'École Nationale de Commerce et de Gestion de Fès',
            'adresse' => $student?->institution?->address ?? "Route d'Imouzzer, B.P. 1255, Fès - Maroc",
            'telephone' => $student?->institution?->phone ?? '+212 5 35 64 49 20',
            'site_web' => $student?->institution?->website ?? 'https://encg-fes.ac.ma',
        ];
        $data['pdfFooterLine'] = $tplService->render('pdf_official_footer', $footerVars, $institutionId)['body'];

        if ($viewName === 'pdf.attestation_scolarite') {
            $data['purposeBoxText'] = $tplService->render('pdf_attestation_purpose', [
                'etudiant' => $studentName,
                'cne' => $targetCne ?? '—',
                'annee' => $year,
                'date' => now()->format('d/m/Y'),
            ], $institutionId)['body'];
        }

        if ($viewName === 'pdf.custom_guichet_document') {
            $meta = app(DynamicGuichetService::class)->getMeta((int) $type->id, $institutionId);
            $motif = is_array($request->admin_notes) ? ($request->admin_notes['motif'] ?? 'Demande administrative') : 'Demande administrative';
            $bodyTemplate = (string) ($meta['custom_body_template'] ?? "Il est attesté que l'étudiant(e) {{etudiant}} (CNE : {{cne}}), inscrit(e) en {{filiere}} au titre de l'année universitaire {{annee}}, bénéficie du présent document administratif.");
            $data['documentTitle'] = $type->name;
            $data['customBodyText'] = OfficialTextTemplateService::interpolate($bodyTemplate, [
                'etudiant' => $studentName,
                'cne' => $targetCne ?? '—',
                'filiere' => $data['filiere'] ?? '—',
                'annee' => $year,
                'date' => now()->format('d/m/Y'),
                'motif' => $motif,
            ]);
            $data['trackingCode'] = $trackingCode;
        }

        $existing = $this->getGeneratedDocument($request);
        $filename = sprintf('%s_%s_%s_%s.pdf', $type->code, $student->id, now()->format('YmdHis'), Str::random(8));
        $pdfPath = $this->pdfEngine->generateFromView($viewName, $data, 'documents/generated/'.now()->format('Y/m'), $filename, 'private');

        // Supprimer l'ancien document s'il est différent
        if ($existing && $existing->file_path && $existing->file_path !== $pdfPath && Storage::disk('private')->exists($existing->file_path)) {
            Storage::disk('private')->delete($existing->file_path);
        }

        return GeneratedDocument::updateOrCreate(
            ['document_request_id' => $request->id],
            [
                'student_id' => $student->id,
                'document_type' => $type->code,
                'file_path' => $pdfPath,
                'verification_token' => $trackingCode,
                'verification_url' => $verifyUrl,
                'expires_at' => now()->addYear(),
            ]
        );
    }

    /**
     * Résoudre le nom de la vue Blade.
     */
    private function resolveViewName(DocumentType $type): string
    {
        $code = strtolower($type->code ?? '');
        $name = strtolower($type->name ?? '');
        $view = strtolower($type->view_name ?? '');

        if ($view === 'pdf.custom_guichet_document') {
            return 'pdf.custom_guichet_document';
        }

        if (str_contains($code, 'reu') || str_contains($name, 'réuss') || str_contains($name, 'reuss') || str_contains($view, 'reussite')) {
            return 'pdf.attestation_reussite';
        }

        if (str_contains($code, 'scol') || str_contains($name, 'scolarit') || str_contains($view, 'scolarite')) {
            return 'pdf.attestation_scolarite';
        }

        if (str_contains($code, 'insc') || str_contains($name, 'inscr') || str_contains($view, 'inscription')) {
            return 'pdf.attestation_inscription';
        }

        if (str_contains($code, 'rel') || str_contains($name, 'relev') || str_contains($view, 'relev') || str_contains($view, 'transcript')) {
            return 'pdf.releve_notes';
        }

        if (str_contains($code, 'trav') || str_contains($name, 'travail') || str_contains($view, 'travail')) {
            return 'pdf.attestation_travail';
        }

        if (str_contains($code, 'stage') || str_contains($name, 'convention') || str_contains($view, 'stage')) {
            return 'pdf.convention_stage';
        }

        if (str_contains($code, 'miss') || str_contains($name, 'mission') || str_contains($view, 'mission')) {
            return 'pdf.ordre_mission';
        }

        $viewMap = [
            'documents.attestation_scolarite' => 'pdf.attestation_scolarite',
            'documents.attestation_inscription' => 'pdf.attestation_inscription',
            'documents.convention_stage' => 'pdf.convention_stage',
            'documents.releve_notes' => 'pdf.releve_notes',
            'documents.attestation_travail' => 'pdf.attestation_travail',
            'documents.ordre_mission' => 'pdf.ordre_mission',
            'documents.attestation_reussite' => 'pdf.attestation_reussite',
        ];

        return $viewMap[$type->view_name]
            ?? (str_starts_with($type->view_name, 'documents.') ? str_replace('documents.', 'pdf.', $type->view_name) : 'pdf.attestation_scolarite');
    }
}
