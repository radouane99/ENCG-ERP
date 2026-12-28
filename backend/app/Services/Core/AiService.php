<?php

namespace App\Services\Core;

use App\Models\AiChatMessage;
use App\Models\Assessment;
use App\Models\Grade;
use App\Models\Student;
use App\Services\AI\GeminiApiService;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

class AiService
{
    protected GeminiApiService $geminiApi;

    public function __construct(GeminiApiService $geminiApi)
    {
        $this->geminiApi = $geminiApi;
    }

    /**
     * Generate a QCM using the Gemini AI (real API call).
     */
    public function generateQuiz(string $topic, string $difficulty, int $questionsCount = 5): array
    {
        $difficultyMap = [
            'beginner' => 'facile (niveau débutant, concepts de base)',
            'intermediate' => 'intermédiaire (niveau licence, applications pratiques)',
            'advanced' => 'avancé (niveau Master ENCG, cas complexes)',
        ];

        $levelDesc = $difficultyMap[$difficulty] ?? $difficultyMap['intermediate'];

        $prompt = "Génère exactement {$questionsCount} questions QCM à choix unique sur le sujet : '{$topic}'.
Niveau de difficulté : {$levelDesc}.

Format obligatoire pour CHAQUE question (en JSON STRICT, sans texte d'introduction ni de conclusion) :
[
  {
    \"id\": 1,
    \"question\": \"Intitulé de la question\",
    \"options\": [\"Option A\", \"Option B\", \"Option C\", \"Option D\"],
    \"correct_answer\": 0,
    \"explanation\": \"Explication détaillée de la bonne réponse\"
  }
]";

        $systemPrompt = [
            "Vous êtes un professeur expert à l'ENCG (École Nationale de Commerce et de Gestion).",
            'Vous devez générer un QCM académique rigoureux et précis.',
            'Répondez UNIQUEMENT avec un tableau JSON valide. Aucun markdown triple-backticks autour du JSON.',
        ];

        $rawResponse = $this->geminiApi->generateContent($prompt, $systemPrompt);

        if (! $rawResponse) {
            return ['error' => 'Échec de la génération par l\'IA. Veuillez réessayer.'];
        }

        // Clean potential JSON markdown wrapping
        $cleanJson = trim($rawResponse);
        $cleanJson = preg_replace('/^```json\s*/i', '', $cleanJson);
        $cleanJson = preg_replace('/^```\s*/i', '', $cleanJson);
        $cleanJson = preg_replace('/```$/i', '', $cleanJson);

        $quiz = json_decode($cleanJson, true);

        if (! is_array($quiz)) {
            Log::warning("Gemini QCM returned invalid JSON: {$rawResponse}");

            return ['error' => 'Format de réponse IA invalide.'];
        }

        return ['quiz' => $quiz];
    }

    /**
     * Transcribe an audio file using Groq Whisper API (fast audio AI model).
     */
    public function transcribeAudio(UploadedFile $file): array
    {
        $apiKey = config('services.groq.api_key') ?? env('GROQ_API_KEY');

        if (! $apiKey) {
            return ['success' => false, 'text' => 'Clé API Groq non configurée.'];
        }

        try {
            $response = Http::withToken($apiKey)
                ->attach('file', file_get_contents($file->getRealPath()), $file->getClientOriginalName())
                ->post('https://api.groq.com/openai/v1/audio/transcriptions', [
                    'model' => 'whisper-large-v3',
                    'language' => 'fr',
                ]);

            if ($response->successful()) {
                return ['success' => true, 'text' => $response->json('text')];
            }

            Log::error('Groq Whisper API Error: '.$response->body());

            return ['success' => false, 'text' => 'Erreur de transcription audio.'];
        } catch (\Exception $e) {
            Log::error('Groq Whisper Exception: '.$e->getMessage());

            return ['success' => false, 'text' => 'Une erreur est survenue lors de la transcription.'];
        }
    }

    /**
     * Compute predictive analytics using real DB data + Gemini narrative.
     */
    public function getPredictiveAnalytics(): array
    {
        try {
            $students = Student::with(['user', 'filiere', 'registrations.filiere'])
                ->where('status', 'active')
                ->get();

            if ($students->isEmpty()) {
                $students = Student::with(['user', 'filiere', 'registrations.filiere'])->get();
            }

            $totalStudents = $students->count();

            // Average grade per student (across all valid assessments)
            $studentGrades = DB::table('grades')
                ->whereIn('grades.assessment_id', Assessment::query()->select('id'))
                ->select('student_id', DB::raw('AVG(value) as avg_grade'), DB::raw('COUNT(*) as grade_count'))
                ->whereNotNull('value')
                ->groupBy('student_id')
                ->get()
                ->keyBy('student_id');

            // Real absence count per student (PostgreSQL-safe, zero non-existent columns)
            $studentAbsences = Schema::hasTable('attendances')
                ? DB::table('attendances')
                    ->select(
                        'student_id',
                        DB::raw("SUM(CASE WHEN status = 'absent' THEN 1 ELSE 0 END) as absences"),
                        DB::raw("SUM(CASE WHEN status = 'absent' AND (is_justified IS FALSE OR is_justified IS NULL) THEN 1 ELSE 0 END) as unjustified_absences")
                    )
                    ->groupBy('student_id')
                    ->get()
                    ->keyBy('student_id')
                : collect();

            $filiereStats = [];
            $gradedCount = 0;
            $passingCount = 0;

            $policyService = app(WorkflowPolicyService::class);
            $riskPolicy = $policyService->getSection('absences_risk');
            $gradePolicy = $policyService->getSection('deliberation_grades');
            $highThreshold = (int) ($riskPolicy['ai_risk_high_threshold'] ?? 60);
            $moderateThreshold = (int) ($riskPolicy['ai_risk_moderate_threshold'] ?? 30);
            $validationThreshold = (float) ($gradePolicy['validation_threshold'] ?? 10.0);

            $evaluatedStudents = $students->map(function ($student) use ($studentGrades, $studentAbsences, &$filiereStats, &$gradedCount, &$passingCount, $highThreshold, $moderateThreshold, $validationThreshold) {
                $gradeData = $studentGrades->get($student->id);
                $absData = $studentAbsences->get($student->id);

                $avgGrade = $gradeData ? round((float) $gradeData->avg_grade, 2) : null;
                $gradeCount = $gradeData ? (int) $gradeData->grade_count : 0;
                $absences = $absData ? (int) $absData->absences : 0;
                $unjustified = $absData ? (int) $absData->unjustified_absences : 0;

                if ($avgGrade !== null) {
                    $gradedCount++;
                    if ($avgGrade >= $validationThreshold) {
                        $passingCount++;
                    }
                }

                // Risk score 0–100: based strictly on real grades & real absences
                $gradeScore = $avgGrade !== null ? max(0, ($validationThreshold - $avgGrade) * 8) : 0;
                $absenceScore = min(45, ($unjustified * 5) + (max(0, $absences - $unjustified) * 2));
                $riskScore = min(100, (int) round($gradeScore + $absenceScore));
                $riskLevel = $riskScore >= $highThreshold ? 'high' : ($riskScore >= $moderateThreshold ? 'medium' : 'low');

                $filiereCode = $student->filiere?->code
                    ?? $student->registrations?->first()?->filiere?->code
                    ?? 'ENCG';

                if (! isset($filiereStats[$filiereCode])) {
                    $filiereStats[$filiereCode] = [
                        'filiere' => $filiereCode,
                        'total' => 0,
                        'high' => 0,
                        'medium' => 0,
                        'grade_sum' => 0.0,
                        'grade_n' => 0,
                    ];
                }
                $filiereStats[$filiereCode]['total']++;
                if ($riskLevel === 'high') {
                    $filiereStats[$filiereCode]['high']++;
                } elseif ($riskLevel === 'medium') {
                    $filiereStats[$filiereCode]['medium']++;
                }
                if ($avgGrade !== null) {
                    $filiereStats[$filiereCode]['grade_sum'] += $avgGrade;
                    $filiereStats[$filiereCode]['grade_n']++;
                }

                $reasons = [];
                if ($avgGrade !== null && $avgGrade < 10.0) {
                    $reasons[] = "Moyenne sous le seuil ({$avgGrade}/20 sur {$gradeCount} note(s))";
                }
                if ($unjustified >= 3) {
                    $reasons[] = "{$unjustified} absence(s) non justifiée(s)";
                } elseif ($absences >= 3) {
                    $reasons[] = "{$absences} absence(s) cumulée(s)";
                }

                $fullName = $student->user?->name
                    ?? trim(($student->first_name ?? '').' '.($student->last_name ?? ''));

                return [
                    'id' => (string) $student->id,
                    'student_id' => $student->id,
                    'cne' => $student->cne ?? '',
                    'name' => $fullName !== '' ? $fullName : "Étudiant #{$student->id}",
                    'avg_grade' => $avgGrade,
                    'grade_count' => $gradeCount,
                    'absences' => $absences,
                    'unjustified_absences' => $unjustified,
                    'risk_score' => $riskScore,
                    'risk_level' => $riskLevel,
                    'filiere' => $filiereCode,
                    'reason' => implode(' · ', $reasons) ?: 'Vigilance pédagogique recommandée',
                ];
            });

            $atRiskStudents = $evaluatedStudents
                ->filter(fn ($s) => $s['risk_score'] >= $moderateThreshold)
                ->sortByDesc('risk_score')
                ->take(50)
                ->values();

            $highRiskCount = $evaluatedStudents->where('risk_level', 'high')->count();
            $mediumRiskCount = $evaluatedStudents->where('risk_level', 'medium')->count();

            $overallAvgRaw = DB::table('grades')
                ->whereIn('grades.assessment_id', Assessment::query()->select('id'))
                ->whereNotNull('value')
                ->avg('value');
            $overallAvg = $overallAvgRaw !== null ? round((float) $overallAvgRaw, 2) : null;
            $estimatedPassRate = $gradedCount > 0 ? round(($passingCount / $gradedCount) * 100, 1) : null;

            $filiereBreakdown = collect($filiereStats)->map(fn ($row) => [
                'filiere' => $row['filiere'],
                'total' => $row['total'],
                'high' => $row['high'],
                'medium' => $row['medium'],
                'at_risk' => $row['high'] + $row['medium'],
                'avg_grade' => $row['grade_n'] > 0 ? round($row['grade_sum'] / $row['grade_n'], 2) : null,
            ])->sortByDesc('at_risk')->values()->all();

            $predictions = [
                [
                    'label' => 'Effectif Analysé',
                    'value' => (string) $totalStudents,
                    'subtext' => "{$gradedCount} étudiant(s) avec notes enregistrées",
                    'tone' => 'navy',
                ],
                [
                    'label' => 'Taux de Réussite Actuel',
                    'value' => $estimatedPassRate !== null ? "{$estimatedPassRate}%" : 'N/A',
                    'subtext' => $overallAvg !== null
                        ? "Moyenne générale : {$overallAvg}/20 ({$passingCount}/{$gradedCount} ≥ 10)"
                        : 'Aucune note saisie pour le moment',
                    'tone' => $estimatedPassRate !== null && $estimatedPassRate >= 70 ? 'emerald' : 'amber',
                ],
                [
                    'label' => 'Étudiants à Risque',
                    'value' => (string) ($highRiskCount + $mediumRiskCount),
                    'subtext' => "{$highRiskCount} risque élevé · {$mediumRiskCount} risque modéré",
                    'tone' => $highRiskCount > 0 ? 'rose' : ($mediumRiskCount > 0 ? 'amber' : 'emerald'),
                ],
            ];

            $aiSummary = $this->generatePredictiveNarrative($atRiskStudents->toArray(), $predictions, $totalStudents);

            return [
                'dropoutRisks' => $atRiskStudents,
                'predictions' => $predictions,
                'filiere_breakdown' => $filiereBreakdown,
                'ai_summary' => $aiSummary,
                'total_students' => $totalStudents,
                'high_risk_count' => $highRiskCount,
                'medium_risk_count' => $mediumRiskCount,
                'overall_avg' => $overallAvg,
                'pass_rate' => $estimatedPassRate,
                'thresholds' => [
                    'high' => $highThreshold,
                    'moderate' => $moderateThreshold,
                    'validation' => $validationThreshold,
                ],
                'generated_at' => now()->toISOString(),
            ];
        } catch (\Throwable $e) {
            Log::error('PredictiveAnalytics error: '.$e->getMessage(), ['exception' => $e]);

            return [
                'dropoutRisks' => [],
                'predictions' => [
                    ['label' => 'Effectif Analysé', 'value' => '0', 'subtext' => 'Calcul temporairement indisponible', 'tone' => 'navy'],
                    ['label' => 'Taux de Réussite Actuel', 'value' => 'N/A', 'subtext' => 'Vérifiez la connexion base de données', 'tone' => 'amber'],
                    ['label' => 'Étudiants à Risque', 'value' => '0', 'subtext' => 'Réessayez dans un instant', 'tone' => 'emerald'],
                ],
                'filiere_breakdown' => [],
                'ai_summary' => 'Le moteur analytique n’a pas pu finaliser le calcul sur cette tentative. Cliquez sur « Recalculer l’analyse ».',
                'total_students' => 0,
                'high_risk_count' => 0,
                'medium_risk_count' => 0,
                'overall_avg' => null,
                'pass_rate' => null,
                'generated_at' => now()->toISOString(),
            ];
        }
    }

    /**
     * Generate a textual narrative summary using Gemini / Groq.
     */
    private function generatePredictiveNarrative(array $atRisk, array $predictions, int $total): string
    {
        $highRisk = count(array_filter($atRisk, fn ($s) => $s['risk_level'] === 'high'));
        $mediumRisk = count(array_filter($atRisk, fn ($s) => $s['risk_level'] === 'medium'));

        $prompt = "Tu es l'IA analytique de l'ENCG Fès. Génère un résumé exécutif concis (3-4 phrases maximum) en français pour le directeur, basé sur ces données réelles :
- Total étudiants : {$total}
- Étudiants à risque élevé de décrochage : {$highRisk}
- Étudiants à risque modéré : {$mediumRisk}
- Indicateur inscriptions : {$predictions[0]['value']} ({$predictions[0]['subtext']})
- Taux de réussite estimé : {$predictions[1]['value']}
Formule des recommandations actionnables. Sois direct, factuel et professionnel.";

        $system = ["Tu es l'analyste académique principal de l'ENCG Fès."];

        return $this->geminiApi->generateContent($prompt, $system)
            ?? "L'analyse prédictive a identifié {$highRisk} étudiant(s) à risque élevé parmi {$total} inscrits. Une intervention pédagogique ciblée est recommandée.";
    }

    public function chatWithAssistant(string $prompt, string $role = 'Étudiant', string $name = 'Utilisateur', ?int $userId = null): array
    {
        if ($userId) {
            AiChatMessage::create([
                'user_id' => $userId,
                'role' => 'user',
                'content' => $prompt,
            ]);
        }

        $systemPrompt = [
            "Vous êtes l'Assistant IA officiel de l'ENCG Fès (École Nationale de Commerce et de Gestion).",
            'Vous parlez français et arabe.',
            "Vous êtes le conseiller personnel de {$name} (Rôle: {$role}).",
            'Soyez concis, professionnel et extrêmement serviable.',
            "Ne proposez que des informations relatives à la vie étudiante, aux cours, aux plannings, aux notes, ou aux documents de l'ENCG.",
        ];

        $reply = $this->geminiApi->generateContent($prompt, $systemPrompt);

        if (! $reply) {
            $reply = $this->resolveLocalEncgAssistantResponse($prompt, $name, $role);
        }

        if ($userId) {
            AiChatMessage::create([
                'user_id' => $userId,
                'role' => 'assistant',
                'content' => $reply,
            ]);
        }

        return ['success' => true, 'reply' => $reply, 'context' => 'assistant'];
    }

    /**
     * Moteur de connaissances académiques officiel de l'ENCG Fès (Fallback local intelligent).
     */
    private function resolveLocalEncgAssistantResponse(string $prompt, string $name, string $role): string
    {
        $p = mb_strtolower(trim($prompt));

        // 1. Attestation de scolarité & Documents administratifs
        if (str_contains($p, 'attestation') || str_contains($p, 'scolarit') || str_contains($p, 'document') || str_contains($p, 'relev') || str_contains($p, 'certificat') || str_contains($p, 'chahada') || str_contains($p, 'guichet')) {
            return "📄 **Attestation de Scolarité & Documents Administratifs (ENCG Fès) :**\n\n"
                ."Bonjour {$name} ! Vous pouvez demander vos documents officiels directement depuis votre portail :\n\n"
                ."1. Rendez-vous dans le menu **Guichet Électronique** (`/student/documents`).\n"
                ."2. Cliquez sur **\"Nouvelle Demande\"** et sélectionnez **Attestation de Scolarité** ou **Relevé de Notes**.\n"
                ."3. Votre document est signé numériquement avec QR-code de certification sécurisé et est téléchargeable sous **24h à 48h ouvrables**.\n\n"
                ."💡 *En cas de besoin physique urgent (visa, concours), vous pouvez également vous présenter au Guichet Scolarité muni de votre carte d'étudiant.*";
        }

        // 2. Stages, PFE & Conventions
        if (str_contains($p, 'stage') || str_contains($p, 'pfe') || str_contains($p, 'convention') || str_contains($p, 'tadrib') || str_contains($p, 'entreprise') || str_contains($p, 'soutenance')) {
            return "💼 **Stages & Conventions de Stage Tripartites (ENCG Fès) :**\n\n"
                ."1. Accédez à la rubrique **Mes Stages & PFE** (`/student/internships`).\n"
                ."2. Vous pouvez générer votre **Convention de Stage Tripartite** officielle avec couverture d'assurance responsabilité civile.\n"
                ."3. Faites signer votre entreprise d'accueil, puis téléversez l'exemplaire scanné pour validation définitive par la direction des stages.\n"
                ."4. Le rapport de PFE et le dépôt du mémoire s'effectuent également sur cette même interface avec vérification anti-plagiat.";
        }

        // 3. Absences & Justifications (Délai 48h)
        if (str_contains($p, 'absence') || str_contains($p, 'justifi') || str_contains($p, 'malad') || str_contains($p, 'ghiyab') || str_contains($p, 'retard') || str_contains($p, 'certificat m')) {
            return "🚨 **Justification des Absences (Règlement Intérieur ENCG Fès) :**\n\n"
                ."1. Rendez-vous dans **Mes Absences & Justificatifs** (`/student/absences`).\n"
                ."2. Conformément au règlement officiel, vous disposez d'un délai strict de **48 heures** après la reprise pour déposer votre justificatif (certificat médical, convocation officielle).\n"
                ."3. Téléversez le document scanné. Dès validation par l'administration, le statut passera à *\"Justifié\"*, préservant ainsi votre assiduité pour les examens.";
        }

        // 4. Notes, Rattrapages & Règles LMD
        if (str_contains($p, 'note') || str_contains($p, 'rattrapage') || str_contains($p, 'examen') || str_contains($p, 'lmd') || str_contains($p, 'moyenne') || str_contains($p, 'validation') || str_contains($p, 'no9at') || str_contains($p, 'controle') || str_contains($p, 'recours')) {
            return "📊 **Notes, Examens & Normes LMD (ENCG Fès) :**\n\n"
                ."• **Pondération officielle d'un module** : **25% CC 1 + 25% CC 2 + 50% Examen Final**.\n"
                ."• **Validation de module (V)** : Moyenne générale finale **≥ 10.00 / 20**.\n"
                ."• **Rattrapage (RAT)** : Obligatoire si la moyenne est comprise entre **6.00 et 9.99 / 20**.\n"
                ."• **Note éliminatoire** : Toute note **< 6.00 / 20** est éliminatoire et empêche la compensation semestrielle.\n"
                .'• **Recours 48h** : Vous pouvez déposer une réclamation de note sur **Mes Notes & Résultats** (`/student/grades`) sous 48h après affichage.';
        }

        // 5. Emploi du temps & Groupes TD
        if (str_contains($p, 'emploi') || str_contains($p, 'temps') || str_contains($p, 'planning') || str_contains($p, 'salle') || str_contains($p, 'amphi') || str_contains($p, 'groupe') || str_contains($p, 'cours')) {
            return "📅 **Emplois du Temps & Groupes Pédagogiques :**\n\n"
                ."• Consultez **Mon Emploi du Temps** (`/student/schedule`) pour voir en temps réel vos cours et vos salles.\n"
                ."• **Cours Magistraux (CM)** : Toute la section réunie en Amphithéâtre (G1, G2, etc.).\n"
                ."• **Travaux Dirigés (TD / TP)** : Séances par sous-groupes alphabétiques (G1.1, G1.2, etc.).\n"
                ."• L'export PDF officiel au format A4 Paysage est téléchargeable directement depuis votre planning.";
        }

        // 6. Bibliothèque & Livres
        if (str_contains($p, 'biblioth') || str_contains($p, 'livre') || str_contains($p, 'book') || str_contains($p, 'emprunt') || str_contains($p, 'maktaba')) {
            return "📚 **Bibliothèque Numérique & Médiathèque ENCG :**\n\n"
                ."• Rendez-vous sur **Bibliothèque Numérique** (`/student/library`).\n"
                ."• Vous pouvez consulter des e-books académiques en ligne ou réserver un ouvrage physique en rayon pour une durée de **14 jours**.\n"
                .'• Suivez vos prêts actifs et prolongez-les de 7 jours directement depuis votre tableau de bord.';
        }

        // 7. Carte d'étudiant / Pass
        if (str_contains($p, 'carte') || str_contains($p, 'pass') || str_contains($p, 'badge') || str_contains($p, 'biometrique') || str_contains($p, 'cr80')) {
            return "🪪 **Carte Numérique d'Étudiant (Pass Campus) :**\n\n"
                ."Votre carte d'étudiant dématérialisée avec QR-code d'accès aux infrastructures de l'ENCG (Bibliothèque, Amphis, Examens) est accessible sur **Carte Numérique** (`/student/card`).";
        }

        // 8. Réponse générale d'accueil
        return "👋 **Bonjour {$name} !** Je suis le Copilot IA officiel de l'ENCG Fès.\n\n"
            ."Je suis à votre disposition pour vous orienter sur votre scolarité :\n"
            ."• 📄 **Attestation de scolarité & Relevés de notes** (`/student/documents`)\n"
            ."• 💼 **Conventions de stages & PFE** (`/student/internships`)\n"
            ."• 🚨 **Justification des absences sous 48h** (`/student/absences`)\n"
            ."• 📊 **Calcul des notes et délibérations LMD** (`/student/grades`)\n"
            ."• 📅 **Emplois du temps & Salles** (`/student/schedule`)\n"
            ."• 📚 **Prêts de livres & Bibliothèque numérique** (`/student/library`)\n\n"
            ."Comment puis-je vous aider aujourd'hui ?";
    }
}
