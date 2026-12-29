<?php

namespace App\Services\Core;

use App\Models\Institution;
use Illuminate\Support\Facades\Schema;

/**
 * Zero-code editor for official Email & PDF texts with safe `{{variable}}` interpolation.
 * Stored inside `institutions.settings['official_text_templates']` (zero migration).
 * Never uses Blade::compile or eval() — strictly strtr() token replacement.
 */
class OfficialTextTemplateService
{
    /**
     * @return array<string, array{key: string, category: string, label: string, description: string, subject: ?string, body: string, variables: list<string>, sample_data: array<string, string>}>
     */
    public static function catalog(): array
    {
        return [
            'email_exam_convocation' => [
                'key' => 'email_exam_convocation',
                'category' => 'email',
                'label' => 'Email — Convocation d’Examen',
                'description' => 'Texte officiel envoyé aux étudiants avec leurs horaires, salle et numéro de place.',
                'subject' => 'Convocation officielle — Examen {{module}} ({{date}})',
                'body' => "Bonjour {{etudiant}} ({{cne}}),\n\nVous êtes convoqué(e) à l'épreuve de « {{module}} » prévue le {{date}} à {{heure}} en salle {{salle}} (Place N° {{place}}).\n\nMerci de vous présenter 20 minutes avant le début muni(e) de votre carte d'étudiant.",
                'variables' => ['etudiant', 'cne', 'module', 'date', 'heure', 'salle', 'place'],
                'sample_data' => [
                    'etudiant' => 'Salma BENJELLOUN',
                    'cne' => 'N138045912',
                    'module' => 'Audit Financier & Contrôle',
                    'date' => '18/01/2027',
                    'heure' => '08:30 - 10:30',
                    'salle' => 'Amphi 1',
                    'place' => '42',
                ],
            ],
            'email_absence_warning' => [
                'key' => 'email_absence_warning',
                'category' => 'email',
                'label' => 'Email — Relance / Alerte Absence',
                'description' => 'Avertissement envoyé lorsqu’un étudiant approche le seuil d’absences non justifiées.',
                'subject' => 'Avertissement assiduité — Module {{module}}',
                'body' => "Bonjour {{etudiant}} ({{cne}}),\n\nNous constatons {{nb_absences}} absence(s) non justifiée(s) dans le module « {{module}} » (seuil d'alerte : {{seuil}}).\n\nVeuillez régulariser votre situation auprès du service Scolarité dans les plus brefs délais.",
                'variables' => ['etudiant', 'cne', 'module', 'nb_absences', 'seuil'],
                'sample_data' => [
                    'etudiant' => 'Yassine EL ALAMI',
                    'cne' => 'N142098761',
                    'module' => 'Fiscalité Approfondie',
                    'nb_absences' => '3',
                    'seuil' => '3',
                ],
            ],
            'email_grade_appeal_decision' => [
                'key' => 'email_grade_appeal_decision',
                'category' => 'email',
                'label' => 'Email — Décision de Recours de Note',
                'description' => 'Notification transmise à l’étudiant suite au traitement d’une réclamation de note.',
                'subject' => 'Décision relative à votre recours — {{module}}',
                'body' => "Bonjour {{etudiant}},\n\nVotre recours concernant le module « {{module}} » a reçu la décision suivante : {{decision}}.\nNote retenue : {{note}}/20.\n\nObservation : {{commentaire}}",
                'variables' => ['etudiant', 'module', 'decision', 'note', 'commentaire'],
                'sample_data' => [
                    'etudiant' => 'Meryem TAZI',
                    'module' => 'Mathématiques Financières',
                    'decision' => 'Rectifiée',
                    'note' => '13.50',
                    'commentaire' => 'Erreur matérielle corrigée après double vérification de la copie.',
                ],
            ],
            'email_reinscription_reminder' => [
                'key' => 'email_reinscription_reminder',
                'category' => 'email',
                'label' => 'Email — Rappel de Réinscription Annuelle',
                'description' => 'Message envoyé aux étudiants anciens n’ayant pas encore confirmé leur réinscription.',
                'subject' => 'Rappel : réinscription administrative {{annee}}',
                'body' => "Bonjour {{etudiant}} ({{cne}}),\n\nLa campagne de réinscription pour l'année universitaire {{annee}} se clôture le {{date_limite}}.\n\nConnectez-vous dès maintenant à votre portail ENCG Fès pour confirmer votre dossier.",
                'variables' => ['etudiant', 'cne', 'annee', 'date_limite'],
                'sample_data' => [
                    'etudiant' => 'Amine IDRISSI',
                    'cne' => 'N135012349',
                    'annee' => '2026/2027',
                    'date_limite' => '30/09/2026',
                ],
            ],
            'pdf_official_header' => [
                'key' => 'pdf_official_header',
                'category' => 'pdf',
                'label' => 'PDF — Entête Institutionnel',
                'description' => 'Ligne d’identification officielle affichée en haut des documents générés.',
                'subject' => null,
                'body' => '{{universite}} — {{etablissement}} | Année universitaire {{annee}}',
                'variables' => ['etablissement', 'universite', 'annee'],
                'sample_data' => [
                    'etablissement' => 'ENCG Fès',
                    'universite' => 'Université Sidi Mohamed Ben Abdellah',
                    'annee' => '2026/2027',
                ],
            ],
            'pdf_official_footer' => [
                'key' => 'pdf_official_footer',
                'category' => 'pdf',
                'label' => 'PDF — Pied de Page Légal',
                'description' => 'Adresse, téléphone et site web affichés en bas de tous les PDF utilisant le modèle maître.',
                'subject' => null,
                'body' => '{{etablissement}} — {{adresse}} | Tél : {{telephone}} | {{site_web}}',
                'variables' => ['etablissement', 'adresse', 'telephone', 'site_web'],
                'sample_data' => [
                    'etablissement' => 'École Nationale de Commerce et de Gestion de Fès',
                    'adresse' => "Route d'Imouzzer, B.P. 1255, Fès - Maroc",
                    'telephone' => '+212 5 35 64 49 20',
                    'site_web' => 'https://encg-fes.ac.ma',
                ],
            ],
            'pdf_attestation_purpose' => [
                'key' => 'pdf_attestation_purpose',
                'category' => 'pdf',
                'label' => 'PDF — Mention Finale Attestation de Scolarité',
                'description' => 'Paragraphe réglementaire en bas de l’attestation de scolarité.',
                'subject' => null,
                'body' => "La présente attestation officielle est délivrée à {{etudiant}} ({{cne}}) au titre de l'année universitaire {{annee}}, sur sa demande, pour servir et valoir ce que de droit, notamment pour les démarches administratives, de stage, de couverture médicale, de bourse ou d'assurance.",
                'variables' => ['etudiant', 'cne', 'annee', 'date'],
                'sample_data' => [
                    'etudiant' => 'SALMA BENJELLOUN',
                    'cne' => 'N138045912',
                    'annee' => '2026/2027',
                    'date' => '29/12/2026',
                ],
            ],
        ];
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function list(?int $institutionId = null): array
    {
        $overrides = $this->loadOverrides($institutionId);
        $items = [];

        foreach (self::catalog() as $key => $default) {
            $custom = $overrides[$key] ?? null;
            $isCustomized = is_array($custom);

            $items[] = [
                'key' => $key,
                'category' => $default['category'],
                'label' => $default['label'],
                'description' => $default['description'],
                'subject' => $isCustomized && array_key_exists('subject', $custom)
                    ? $custom['subject']
                    : $default['subject'],
                'body' => $isCustomized && ! empty($custom['body'])
                    ? (string) $custom['body']
                    : $default['body'],
                'default_subject' => $default['subject'],
                'default_body' => $default['body'],
                'variables' => $default['variables'],
                'sample_data' => $default['sample_data'],
                'is_customized' => $isCustomized,
                'updated_at' => $isCustomized ? ($custom['updated_at'] ?? null) : null,
            ];
        }

        return $items;
    }

    /**
     * @return array<string, mixed>
     */
    public function get(string $key, ?int $institutionId = null): array
    {
        $all = collect($this->list($institutionId))->keyBy('key');
        abort_unless($all->has($key), 404, "Modèle de texte inconnu : {$key}.");

        return $all->get($key);
    }

    /**
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    public function update(int $institutionId, string $key, array $input): array
    {
        $catalog = self::catalog();
        abort_unless(isset($catalog[$key]), 404, "Modèle de texte inconnu : {$key}.");

        $institution = Institution::findOrFail($institutionId);
        $settings = is_array($institution->settings) ? $institution->settings : [];
        $overrides = is_array($settings['official_text_templates'] ?? null)
            ? $settings['official_text_templates']
            : [];

        $overrides[$key] = [
            'subject' => $catalog[$key]['category'] === 'email'
                ? trim((string) ($input['subject'] ?? $catalog[$key]['subject']))
                : null,
            'body' => trim((string) ($input['body'] ?? '')),
            'updated_at' => now()->toIso8601String(),
        ];

        $settings['official_text_templates'] = $overrides;
        $institution->settings = $settings;
        $institution->save();

        return $this->get($key, $institutionId);
    }

    /**
     * @return list<array<string, mixed>>
     */
    public function reset(int $institutionId, ?string $key = null): array
    {
        $institution = Institution::findOrFail($institutionId);
        $settings = is_array($institution->settings) ? $institution->settings : [];

        if ($key !== null) {
            abort_unless(isset(self::catalog()[$key]), 404, "Modèle de texte inconnu : {$key}.");
            $overrides = is_array($settings['official_text_templates'] ?? null)
                ? $settings['official_text_templates']
                : [];
            unset($overrides[$key]);
            $settings['official_text_templates'] = $overrides;
        } else {
            unset($settings['official_text_templates']);
        }

        $institution->settings = $settings;
        $institution->save();

        return $this->list($institutionId);
    }

    /**
     * @param  array<string, scalar|null>  $vars
     * @return array{subject: ?string, body: string}
     */
    public function render(string $key, array $vars, ?int $institutionId = null): array
    {
        $tpl = $this->get($key, $institutionId);

        return [
            'subject' => $tpl['subject'] !== null ? self::interpolate((string) $tpl['subject'], $vars) : null,
            'body' => self::interpolate((string) $tpl['body'], $vars),
        ];
    }

    /**
     * @return array{subject: ?string, body: string}
     */
    public function preview(string $key, ?string $subject, ?string $body, ?int $institutionId = null): array
    {
        $tpl = $this->get($key, $institutionId);
        $sample = $tpl['sample_data'];

        return [
            'subject' => $tpl['category'] === 'email'
                ? self::interpolate($subject ?? (string) $tpl['subject'], $sample)
                : null,
            'body' => self::interpolate($body ?? (string) $tpl['body'], $sample),
        ];
    }

    /**
     * Safe literal placeholder interpolation — never executes PHP/Blade.
     *
     * @param  array<string, scalar|null>  $vars
     */
    public static function interpolate(string $template, array $vars): string
    {
        $replacements = [];
        foreach ($vars as $k => $v) {
            $replacements['{{'.$k.'}}'] = (string) ($v ?? '');
            $replacements['{{ '.$k.' }}'] = (string) ($v ?? '');
        }

        return strtr($template, $replacements);
    }

    /**
     * @return array<string, mixed>
     */
    private function loadOverrides(?int $institutionId): array
    {
        if (! Schema::hasTable('institutions')) {
            return [];
        }

        $institution = $institutionId ? Institution::find($institutionId) : Institution::first();
        $raw = $institution?->settings['official_text_templates'] ?? null;

        return is_array($raw) ? $raw : [];
    }
}
