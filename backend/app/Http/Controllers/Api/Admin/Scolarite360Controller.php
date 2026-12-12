<?php

namespace App\Http\Controllers\Api\Admin;

use App\Http\Controllers\Controller;
use App\Models\AuditLog;
use App\Models\DossierWithdrawal;
use App\Models\Institution;
use App\Models\Student;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class Scolarite360Controller extends Controller
{
    private function authorizeScolarite(Request $request): void
    {
        abort_unless(
            $request->user() && $request->user()->hasAnyRole([
                'admin',
                'super-admin',
                'super_admin',
                'institution-admin',
                'institution_admin',
                'director',
                'scolarite',
            ]),
            403,
            'Accès réservé à la scolarité et à l’administration.'
        );
    }

    private function authorizeDirectorConfig(Request $request): void
    {
        abort_unless(
            $request->user() && $request->user()->hasAnyRole([
                'admin',
                'super-admin',
                'super_admin',
                'institution-admin',
                'institution_admin',
                'director',
            ]),
            403,
            'Accès réservé à la Direction et aux Administrateurs.'
        );
    }

    /* ── 1. Cachet & Signature du Directeur ────────────────────────────── */

    public function getDirectorStamp(Request $request): JsonResponse
    {
        $this->authorizeScolarite($request);
        $institution = Institution::findOrFail($request->user()->institution_id ?? 1);
        $stamp = $institution->settings['director_stamp'] ?? [];

        return response()->json([
            'success' => true,
            'data' => [
                'director_name' => $stamp['director_name'] ?? ($institution->director_name ?: 'Pr. EDDAKIR ABDELLATIF'),
                'director_title' => $stamp['director_title'] ?? 'Le Directeur',
                'stamp_url' => ! empty($stamp['stamp_path']) ? Storage::disk('public')->url($stamp['stamp_path']) : null,
                'signature_url' => ! empty($stamp['signature_path']) ? Storage::disk('public')->url($stamp['signature_path']) : null,
                'updated_at' => $stamp['updated_at'] ?? null,
            ],
        ]);
    }

    public function saveDirectorStamp(Request $request): JsonResponse
    {
        $this->authorizeDirectorConfig($request);

        $validated = $request->validate([
            'director_name' => 'required|string|max:160',
            'director_title' => 'nullable|string|max:120',
            'stamp_image' => 'nullable|file|mimes:png,jpg,jpeg,webp|max:4096',
            'signature_image' => 'nullable|file|mimes:png,jpg,jpeg,webp|max:4096',
            'remove_stamp' => 'sometimes|boolean',
            'remove_signature' => 'sometimes|boolean',
        ]);

        $institution = DB::transaction(function () use ($request, $validated) {
            $inst = Institution::whereKey($request->user()->institution_id ?? 1)->lockForUpdate()->firstOrFail();
            $settings = $inst->settings ?? [];
            $stamp = $settings['director_stamp'] ?? [];

            if (! empty($validated['remove_stamp']) && ! empty($stamp['stamp_path'])) {
                Storage::disk('public')->delete($stamp['stamp_path']);
                $stamp['stamp_path'] = null;
            }
            if (! empty($validated['remove_signature']) && ! empty($stamp['signature_path'])) {
                Storage::disk('public')->delete($stamp['signature_path']);
                $stamp['signature_path'] = null;
            }

            if ($request->hasFile('stamp_image')) {
                if (! empty($stamp['stamp_path'])) {
                    Storage::disk('public')->delete($stamp['stamp_path']);
                }
                $stamp['stamp_path'] = $request->file('stamp_image')->store("stamps/{$inst->id}", 'public');
            }

            if ($request->hasFile('signature_image')) {
                if (! empty($stamp['signature_path'])) {
                    Storage::disk('public')->delete($stamp['signature_path']);
                }
                $stamp['signature_path'] = $request->file('signature_image')->store("stamps/{$inst->id}", 'public');
            }

            $stamp['director_name'] = trim($validated['director_name']);
            $stamp['director_title'] = trim($validated['director_title'] ?? 'Le Directeur') ?: 'Le Directeur';
            $stamp['updated_at'] = now()->toIso8601String();

            $settings['director_stamp'] = $stamp;
            $inst->director_name = $stamp['director_name'];
            $inst->settings = $settings;
            $inst->save();

            AuditLog::record([
                'user_id' => $request->user()->id,
                'institution_id' => $inst->id,
                'user_name' => $request->user()->name,
                'user_email' => $request->user()->email,
                'user_role' => $request->user()->getRoleNames()->first() ?? 'admin',
                'auditable_type' => Institution::class,
                'auditable_id' => $inst->id,
                'action' => 'Mise à jour du cachet et de la signature du Directeur',
                'action_type' => 'PUBLIC_PORTAL',
                'event' => 'director_stamp_updated',
                'description' => "Signataire officiel : {$stamp['director_title']} — {$stamp['director_name']}.",
                'method' => $request->method(),
                'url' => $request->path(),
                'ip_address' => $request->ip() ?? '127.0.0.1',
                'new_values' => [
                    'director_name' => $stamp['director_name'],
                    'director_title' => $stamp['director_title'],
                    'has_stamp' => ! empty($stamp['stamp_path']),
                    'has_signature' => ! empty($stamp['signature_path']),
                ],
                'severity' => 'warning',
            ]);

            return $inst;
        });

        $stamp = $institution->settings['director_stamp'] ?? [];

        return response()->json([
            'success' => true,
            'message' => 'Cachet et signature du Directeur enregistrés.',
            'data' => [
                'director_name' => $stamp['director_name'],
                'director_title' => $stamp['director_title'],
                'stamp_url' => ! empty($stamp['stamp_path']) ? Storage::disk('public')->url($stamp['stamp_path']) : null,
                'signature_url' => ! empty($stamp['signature_path']) ? Storage::disk('public')->url($stamp['signature_path']) : null,
                'updated_at' => $stamp['updated_at'] ?? null,
            ],
        ]);
    }

    /* ── 2. Retrait de Dossiers Étudiants / Baccalauréat ───────────────── */

    private function formatWithdrawal(DossierWithdrawal $item): array
    {
        $student = $item->student;

        return [
            'id' => $item->id,
            'type' => $item->type,
            'document_type' => $item->document_type,
            'reason' => $item->reason,
            'cnie_number' => $item->cnie_number,
            'receipt_reference' => $item->receipt_reference,
            'withdrawn_at' => optional($item->withdrawn_at)->toDateString(),
            'expected_return_at' => optional($item->expected_return_at)->toDateString(),
            'returned_at' => optional($item->returned_at)->toDateString(),
            'status' => $item->status,
            'notes' => $item->notes,
            'student' => $student ? [
                'id' => $student->id,
                'cne' => $student->cne,
                'cin' => $student->cin,
                'first_name' => $student->first_name,
                'last_name' => $student->last_name,
            ] : null,
            'processor' => $item->processor ? [
                'id' => $item->processor->id,
                'name' => $item->processor->name,
            ] : null,
        ];
    }

    public function listWithdrawals(Request $request): JsonResponse
    {
        $this->authorizeScolarite($request);
        $institutionId = $request->user()->institution_id ?? 1;

        $query = DossierWithdrawal::with(['student.user', 'processor:id,name'])
            ->where('institution_id', $institutionId)
            ->latest('id');

        if ($status = $request->query('status')) {
            if ($status !== 'all') {
                $query->where('status', $status);
            }
        }

        if ($type = $request->query('type')) {
            if ($type !== 'all') {
                $query->where('type', $type);
            }
        }

        if ($search = strtolower(trim((string) $request->query('search', '')))) {
            $pattern = "%{$search}%";
            $query->where(function ($q) use ($pattern) {
                $q->whereRaw('LOWER(receipt_reference) LIKE ?', [$pattern])
                    ->orWhereRaw('LOWER(reason) LIKE ?', [$pattern])
                    ->orWhereHas('student', function ($sq) use ($pattern) {
                        $sq->whereRaw('LOWER(cne) LIKE ?', [$pattern])
                            ->orWhereHas('user', function ($uq) use ($pattern) {
                                $uq->whereRaw('LOWER(first_name) LIKE ?', [$pattern])
                                    ->orWhereRaw('LOWER(last_name) LIKE ?', [$pattern])
                                    ->orWhereRaw('LOWER(cin) LIKE ?', [$pattern]);
                            });
                    });
            });
        }

        $items = $query->limit(200)->get()->map(fn ($w) => $this->formatWithdrawal($w));

        $allForStats = DossierWithdrawal::where('institution_id', $institutionId);
        $stats = [
            'total' => (clone $allForStats)->count(),
            'out' => (clone $allForStats)->where('status', 'out')->count(),
            'returned' => (clone $allForStats)->where('status', 'returned')->count(),
            'definitive' => (clone $allForStats)->where('status', 'definitive')->count(),
        ];

        return response()->json([
            'success' => true,
            'data' => $items,
            'stats' => $stats,
        ]);
    }

    public function storeWithdrawal(Request $request): JsonResponse
    {
        $this->authorizeScolarite($request);
        $institutionId = $request->user()->institution_id ?? 1;

        $validated = $request->validate([
            'student_cne' => 'required|string|max:50',
            'type' => 'required|in:provisional,definitive',
            'document_type' => 'required|in:bac_original,full_dossier,diploma,transcript',
            'reason' => 'required|string|max:255',
            'cnie_number' => 'nullable|string|max:50',
            'withdrawn_at' => 'nullable|date',
            'expected_return_at' => 'nullable|date|after_or_equal:withdrawn_at',
            'notes' => 'nullable|string|max:2000',
        ]);

        $lookup = trim($validated['student_cne']);
        $student = Student::with('user')
            ->where('institution_id', $institutionId)
            ->where(function ($q) use ($lookup) {
                $q->where('cne', $lookup)
                    ->orWhere('student_number', $lookup)
                    ->orWhereHas('user', fn ($uq) => $uq->where('cin', $lookup));
            })
            ->first();

        abort_unless($student, 422, 'Aucun étudiant trouvé avec ce CNE / CIN / Numéro Apogée.');

        $status = $validated['type'] === 'definitive' ? 'definitive' : 'out';
        $ref = 'RET-'.now()->format('Ymd').'-'.strtoupper(Str::random(5));

        $withdrawal = DossierWithdrawal::create([
            'institution_id' => $institutionId,
            'student_id' => $student->id,
            'type' => $validated['type'],
            'document_type' => $validated['document_type'],
            'reason' => trim($validated['reason']),
            'cnie_number' => ($validated['cnie_number'] ?? null) ?: $student->cin,
            'receipt_reference' => $ref,
            'withdrawn_at' => $validated['withdrawn_at'] ?? now()->toDateString(),
            'expected_return_at' => $validated['type'] === 'provisional' ? ($validated['expected_return_at'] ?? null) : null,
            'status' => $status,
            'notes' => $validated['notes'] ?? null,
            'processed_by' => $request->user()->id,
        ]);

        AuditLog::record([
            'user_id' => $request->user()->id,
            'institution_id' => $institutionId,
            'user_name' => $request->user()->name,
            'user_email' => $request->user()->email,
            'user_role' => $request->user()->getRoleNames()->first() ?? 'scolarite',
            'auditable_type' => DossierWithdrawal::class,
            'auditable_id' => $withdrawal->id,
            'action' => $validated['type'] === 'definitive'
                ? "Retrait définitif de dossier ({$student->cne})"
                : "Retrait provisoire de dossier ({$student->cne})",
            'action_type' => 'DOCUMENT_REQUEST',
            'event' => 'dossier_withdrawal_created',
            'description' => "Réf {$ref} · {$student->first_name} {$student->last_name} · {$validated['document_type']} · {$validated['reason']}",
            'method' => $request->method(),
            'url' => $request->path(),
            'ip_address' => $request->ip() ?? '127.0.0.1',
            'new_values' => ['receipt_reference' => $ref, 'type' => $validated['type'], 'status' => $status],
            'severity' => $validated['type'] === 'definitive' ? 'warning' : 'info',
        ]);

        return response()->json([
            'success' => true,
            'message' => "Retrait enregistré avec succès (Réf. {$ref}).",
            'data' => $this->formatWithdrawal($withdrawal->load(['student.user', 'processor:id,name'])),
        ], 201);
    }

    public function markWithdrawalReturned(Request $request, int $id): JsonResponse
    {
        $this->authorizeScolarite($request);
        $institutionId = $request->user()->institution_id ?? 1;

        $withdrawal = DossierWithdrawal::where('institution_id', $institutionId)->findOrFail($id);
        abort_if($withdrawal->status === 'returned', 422, 'Ce dossier a déjà été restitué.');

        $withdrawal->status = 'returned';
        $withdrawal->returned_at = now()->toDateString();
        $withdrawal->version = ($withdrawal->version ?? 1) + 1;
        $withdrawal->save();

        return response()->json([
            'success' => true,
            'message' => 'Restitution du dossier enregistrée.',
            'data' => $this->formatWithdrawal($withdrawal->load(['student.user', 'processor:id,name'])),
        ]);
    }

    public function withdrawalReceiptPdf(Request $request, int $id)
    {
        $this->authorizeScolarite($request);
        $institutionId = $request->user()->institution_id ?? 1;

        $withdrawal = DossierWithdrawal::with(['student', 'processor'])
            ->where('institution_id', $institutionId)
            ->findOrFail($id);

        $institution = Institution::findOrFail($institutionId);
        $stamp = $institution->settings['director_stamp'] ?? [];

        $pdf = Pdf::loadView('pdf.dossier-withdrawal-receipt', [
            'withdrawal' => $withdrawal,
            'student' => $withdrawal->student,
            'institution' => $institution,
            'directorName' => $stamp['director_name'] ?? ($institution->director_name ?: 'Pr. EDDAKIR ABDELLATIF'),
            'directorTitle' => $stamp['director_title'] ?? 'Le Directeur',
        ])->setPaper('a4', 'portrait');

        return $pdf->stream("decharge-retrait-{$withdrawal->receipt_reference}.pdf");
    }

    /* ── 3. Import Atomique E-mails Académiques (@usmba.ac.ma) ─────────── */

    public function downloadAcademicEmailTemplate(Request $request)
    {
        $this->authorizeScolarite($request);
        $csv = "CNE,EMAIL_ACADEMIQUE\nN136171198,prenom.nom@usmba.ac.ma\nS132319775,autre.etudiant@usmba.ac.ma\n";

        return response($csv, 200, [
            'Content-Type' => 'text/csv; charset=UTF-8',
            'Content-Disposition' => 'attachment; filename="canevas_emails_academiques_usmba.csv"',
        ]);
    }

    public function importAcademicEmails(Request $request): JsonResponse
    {
        $this->authorizeScolarite($request);
        $institutionId = $request->user()->institution_id ?? 1;

        $request->validate([
            'file' => 'required|file|mimes:csv,txt|max:10240',
        ]);

        $lines = file($request->file('file')->getRealPath(), FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        abort_if(! $lines || count($lines) < 2, 422, 'Le fichier CSV est vide ou ne contient aucune ligne de données.');
        abort_if(count($lines) > 5001, 422, 'Maximum 5 000 lignes autorisées par import.');

        $delimiter = str_contains($lines[0], ';') ? ';' : ',';
        $header = array_map(fn ($h) => strtoupper(trim(preg_replace('/^\xEF\xBB\xBF/', '', $h))), str_getcsv($lines[0], $delimiter));
        $cneIdx = array_search('CNE', $header, true);
        $emailIdx = array_search('EMAIL_ACADEMIQUE', $header, true);

        abort_if($cneIdx === false || $emailIdx === false, 422, 'Colonnes requises manquantes : CNE et EMAIL_ACADEMIQUE.');

        $rows = [];
        $errors = [];

        foreach (array_slice($lines, 1) as $i => $rawLine) {
            $lineNumber = $i + 2;
            $cols = str_getcsv($rawLine, $delimiter);
            $cne = strtoupper(trim((string) ($cols[$cneIdx] ?? '')));
            $email = strtolower(trim((string) ($cols[$emailIdx] ?? '')));

            if ($cne === '' || $email === '') {
                $errors[] = "Ligne {$lineNumber} : CNE ou EMAIL_ACADEMIQUE manquant.";
                continue;
            }
            if (! filter_var($email, FILTER_VALIDATE_EMAIL)) {
                $errors[] = "Ligne {$lineNumber} ({$cne}) : adresse e-mail invalide ({$email}).";
                continue;
            }
            if (! str_ends_with($email, '@usmba.ac.ma') && ! str_ends_with($email, '@encg-fes.ac.ma')) {
                $errors[] = "Ligne {$lineNumber} ({$cne}) : domaine académique requis (@usmba.ac.ma ou @encg-fes.ac.ma).";
                continue;
            }
            $rows[$cne] = ['line' => $lineNumber, 'email' => $email];
        }

        if ($errors === []) {
            $studentsByCne = Student::where('institution_id', $institutionId)
                ->whereIn(DB::raw('UPPER(cne)'), array_keys($rows))
                ->get()
                ->keyBy(fn ($s) => strtoupper((string) $s->cne));

            foreach ($rows as $cne => $info) {
                if (! $studentsByCne->has($cne)) {
                    $errors[] = "Ligne {$info['line']} : étudiant actif introuvable pour le CNE {$cne}.";
                }
            }
        }

        if ($errors !== []) {
            return response()->json([
                'success' => false,
                'message' => 'Import annulé (validation atomique) : corrigez les erreurs puis réessayez.',
                'errors' => array_slice($errors, 0, 50),
                'error_count' => count($errors),
            ], 422);
        }

        $updated = 0;
        DB::transaction(function () use ($rows, $institutionId, &$updated) {
            foreach ($rows as $cne => $info) {
                $affected = Student::where('institution_id', $institutionId)
                    ->whereRaw('UPPER(cne) = ?', [$cne])
                    ->update(['academic_email' => $info['email']]);
                $updated += $affected;
            }
        });

        AuditLog::record([
            'user_id' => $request->user()->id,
            'institution_id' => $institutionId,
            'user_name' => $request->user()->name,
            'user_email' => $request->user()->email,
            'user_role' => $request->user()->getRoleNames()->first() ?? 'scolarite',
            'action' => "Import atomique de {$updated} e-mails académiques @usmba.ac.ma",
            'action_type' => 'DOCUMENT_REQUEST',
            'event' => 'academic_emails_imported',
            'description' => "Mise à jour atomique de {$updated} comptes étudiants (e-mails personnels conservés).",
            'method' => $request->method(),
            'url' => $request->path(),
            'ip_address' => $request->ip() ?? '127.0.0.1',
            'new_values' => ['updated_count' => $updated],
            'severity' => 'success',
        ]);

        return response()->json([
            'success' => true,
            'message' => "{$updated} adresse(s) e-mail académique(s) mise(s) à jour avec succès (e-mails personnels conservés).",
            'updated' => $updated,
        ]);
    }

    /* ── 4. Import / Synchronisation Décisions eNote ───────────────────── */

    public function importEnoteDecisions(Request $request): JsonResponse
    {
        $this->authorizeScolarite($request);
        $institutionId = $request->user()->institution_id ?? 1;

        $request->validate([
            'file' => 'required|file|mimes:csv,txt|max:10240',
        ]);

        $lines = file($request->file('file')->getRealPath(), FILE_IGNORE_NEW_LINES | FILE_SKIP_EMPTY_LINES);
        abort_if(! $lines || count($lines) < 2, 422, 'Le fichier eNote CSV est vide.');

        $delimiter = str_contains($lines[0], ';') ? ';' : ',';
        $header = array_map(fn ($h) => strtoupper(trim(preg_replace('/^\xEF\xBB\xBF/', '', $h))), str_getcsv($lines[0], $delimiter));
        $cneIdx = array_search('CNE', $header, true);
        $decisionIdx = array_search('DECISION', $header, true);
        if ($decisionIdx === false) {
            $decisionIdx = array_search('DECISION_ENOTE', $header, true);
        }

        abort_if($cneIdx === false || $decisionIdx === false, 422, 'Colonnes requises : CNE et DECISION (ou DECISION_ENOTE).');

        $updated = 0;
        $notFound = [];

        DB::transaction(function () use ($lines, $delimiter, $cneIdx, $decisionIdx, $institutionId, &$updated, &$notFound) {
            foreach (array_slice($lines, 1) as $rawLine) {
                $cols = str_getcsv($rawLine, $delimiter);
                $cne = strtoupper(trim((string) ($cols[$cneIdx] ?? '')));
                $decision = trim((string) ($cols[$decisionIdx] ?? ''));
                if ($cne === '' || $decision === '') {
                    continue;
                }
                $count = Student::where('institution_id', $institutionId)
                    ->whereRaw('UPPER(cne) = ?', [$cne])
                    ->update(['enote_decision' => Str::limit($decision, 75, '')]);
                if ($count > 0) {
                    $updated += $count;
                } else {
                    $notFound[] = $cne;
                }
            }
        });

        return response()->json([
            'success' => true,
            'message' => "Synchronisation eNote terminée : {$updated} étudiant(s) mis à jour.",
            'updated' => $updated,
            'not_found_count' => count($notFound),
            'not_found_sample' => array_slice($notFound, 0, 10),
        ]);
    }
}
