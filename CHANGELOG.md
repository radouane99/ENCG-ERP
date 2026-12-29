# Changelog — ENCG Fès ERP

Toutes les évolutions notables de la plateforme **ENCG Fès ERP (USMBA)** sont documentées dans ce fichier.

---

## [1.6.0] — 2026-12-29 · Suite Opérationnelle Zéro-Code (5 Modules Pratiques Admin-Only)

- **Délégation & Intérim de Signature (`SignatureDelegationService` / `/admin/delegations`)** : délégation temporaire *Du … au …* avec périmètre ciblé, expiration automatique, révocation 1-clic et mention automatique *« P/Le Directeur et par délégation »* imprimée sur les PDF (`pdf_master.blade.php`, `attestation_scolarite.blade.php`).
- **Éditeur Zéro-Code des Textes Officiels (`OfficialTextTemplateService` / `/admin/official-templates`)** : personnalisation directe des textes Emails & PDF avec variables sécurisées `{{etudiant}}`, `{{cne}}`, `{{date}}`, `{{salle}}` (substitution littérale `strtr()`, zéro `eval`/compilation Blade), aperçu instantané et réinitialisation par modèle.
- **Annonces Officielles Ciblées avec Accusé de Lecture Obligatoire (`TargetedAnnouncementService` / `/admin/announcements`)** : ciblage par tous les étudiants, filière, groupe, semestre ou rôle, modale bloquante `TargetedAnnouncementModal.tsx` (*« J'ai pris connaissance »*), suivi lu/non-lu en direct et **export CSV UTF-8 (Excel)** des non-lecteurs.
- **Création Dynamique de Services au Guichet Unique (`DynamicGuichetService` / `/admin/guichet-services`)** : création zéro-code de nouveaux types de documents (`document_types`) avec pièces jointes exigées, délai SLA, service valideur, motif obligatoire et gabarit PDF dynamique `custom_guichet_document.blade.php`, immédiatement exposés dans `GET /api/document-types`.
- **Assistant Guidé de Rentrée Universitaire (`RentreeChecklistService` / `/admin/rentree-wizard`)** : checklist Septembre en 6 étapes avec indicateurs temps réel, dispatch 1-clic des sous-groupes TD (`G1.1`/`G1.2` via `StudentSubGroupDispatcherService`), ouverture/fermeture 1-clic des réinscriptions (`RenewalCampaign`) et édition des dates officielles Cours & TD/TP (`TimetableDatesService`).
- **Sécurité Admin-Only** : les 5 groupes d'endpoints d'administration sont strictement verrouillés (`HTTP 403` pour tout rôle non-admin) et tracés dans `activity_log`.

---

## [1.5.0] — 2026-12-28 · Centre de Gouvernance Zéro-Code — Tous les Workflows ERP (Admin-Only)

- **Moteur Unifié de Politiques (`WorkflowPolicyService`)** : centralise les règles métier configurables de **7 domaines ERP** dans `institutions.settings['workflow_policies']` (**zéro migration**) tout en synchronisant directement la section `exams` avec `ExamPolicyService` :
  1. `exams` (capacité, surveillants, rappels J-2/J-1, motif écart copies).
  2. `deliberation_grades` (seuils validation/éliminatoire/rachat, plafond rattrapage VAR, fenêtre recours par défaut).
  3. `absences_risk` (alertes/élimination absences, délai justificatif cours + blocage activable, seuils score IA modéré/élevé).
  4. `guichet_documents` (SLA d'alerte, max demandes simultanées, intervalle relance, signataire officiel, notification auto admins).
  5. `library` (quota emprunts simultanés, durée par défaut, délai de grâce, renouvellement).
  6. `internships_pfe` (durées min/max semaines, assurance & visa école obligatoires, quota étudiants/encadrant).
  7. `hr_vacataires_clubs` (taux horaire défaut MAD, plafond annuel, préavis clubs, rappels J-X / bilan J+X + **taux légal IGR 17 % verrouillé** conformément à l'Article 73-II-F du CGI marocain).
- **Contrôleur Strictement Admin-Only (`WorkflowPolicyController`)** : endpoints `GET/PUT /api/admin/workflow-policies`, `PUT /api/admin/workflow-policies/{section}` et `POST /api/admin/workflow-policies/reset`, protégés par middleware Spatie + garde contrôleur (**HTTP 403** pour tout rôle non-admin) et audit forensique `activity_log`.
- **Branchement Réel dans les Services Métier** : `GradeAppealController::publish`, `GradeService::determineFinalRattrapageResult`, `DeliberationService`, `AiService::getPredictiveAnalytics`, `EarlyWarningService`, `AbsenceManagementService`, `DocumentRequestService`, `RemindDocumentFollowupsCommand`, `LibraryController::storeBorrowing`, `InternshipService::validateInternship` et `SendClubEventRemindersCommand`.
- **Interface Unifiée `/admin/workflow-policies` (`AdminWorkflowPoliciesPage.tsx`)** : design Royal Fassi Zellige à 7 onglets avec sauvegarde/réinitialisation par section, indicateurs de modifications non enregistrées, verrou légal IGR 17 % et raccourcis depuis `Sidebar.tsx` et `AdminSettingsPage.tsx`.

---

## [1.4.0] — 2026-12-28 · Paramétrage Général Zéro-Code & Studio de Répartition Multi-Salles

- **Moteur de Politique Examens Configurable (`ExamPolicyService`)** : stockage JSON par établissement (`institutions.settings['exam_policy']`, **zéro migration**), endpoints `GET/PUT /exam-planning/policy` et `POST /exam-planning/policy/reset`.
- **Branchement Dynamique Global** : créneaux horaires (`ExamSlotCatalog`), taux de capacité des salles (`Room::effectiveExamCapacity`), plafonds de surveillance/équité (`ProctorAssignmentService`), surcharge/battement (`ExamSchedulingGuardService`), délai de justificatif d'absence (`StudentConvocationController`), exigence du motif d'écart copies (`ExamIncidentController`) et jours de rappel (`SendExamRemindersCommand`).
- **Interface « Règles & Paramètres des Examens » (`/admin/exams/settings`)** : `AdminExamPolicyPage.tsx` permettant de modifier créneaux, pauses, ratio capacité (`50%`/`60%`/`75%`/`100%`), ordre de placement, stratégie de répartition, surveillants/salle, délais et rappels sans toucher au code, avec barre de sauvegarde sticky et réinitialisation 1-clic.
- **Studio Interactif de Répartition Multi-Salles (`/admin/exams/:id/repartition`)** : `AdminExamRepartitionPage.tsx` + endpoints `GET /repartition`, `POST /repartition/move-student`, `POST /repartition/bulk-move` et `POST /split-rooms` enrichi (`order_mode`: `alphabetical`/`cne`/`anti_cheat_mixed`, `strategy`: `balanced`/`fill_first`, `min:1` salle, renumérotation automatique sans doublons).

---

## [1.3.0] — 2026-12-28 · Suite Opérationnelle Examens « Jour J » (9 Fonctionnalités Pro)

- **Kit Salle « 1-Clic » (ZIP)** : `ExamKitZipService` + `GET /exam-planning/{examId}/room-kit-zip` (Affiche de porte + Feuille d'émargement + PV officiel + Fiche Surveillants `exam_proctor_brief.blade.php`), accessible depuis le Hub de Surveillance, les Archives PV et après un split multi-salles `A–K` / `L–Z`.
- **Circuit Complet d'Absence Justifiée 48h** : contrôle du délai légal 48h post-épreuve (`StudentConvocationController`), file de validation Scolarité (`GET /exam-absences/justifications`, certificat privé, `POST /decide`) dans `AdminRetakePage.tsx` avec création automatique de `ResitEligibility` et notification étudiant.
- **Contrôle Cohérence « Présents vs Copies Ramassées »** : garde-fou bloquant dans `lockPv` et le Hub de Surveillance en cas d'écart sans motif explicite (`>= 10` car.), scellé dans le hash SHA-256 et imprimé sur le PV officiel (`pv_examen.blade.php`).
- **Cron Intelligent J-2 / J-1** : commande `php artisan exams:send-reminders` planifiée dans `routes/console.php` (09h00 rappel étudiants J-2, 16h00 alerte surveillants non confirmés J-1 + synthèse admin dédupliquée).
- **Chaîne de Garde des Copies** : suivi horodaté `En salle → Scolarité → Correcteur → Corrigées / Retour` (`POST /exams/{exam}/custody-transition` + modale timeline dans `AdminExamPvArchivePage.tsx`).
- **Attestation Automatique de Présence aux Examens (PDF + QR local)** : `GET /v1/student-portal/convocations/{id}/attendance-certificate` avec cache disque et bouton dédié côté étudiant (`StudentConvocationsPage.tsx`).
- **Tableau d'Équité & Charge de Surveillance** : onglet dédié dans `AdminConvocationsPage.tsx` (`GET /exam-planning/session/{id}/proctor-equity`, seuils surcharge, barres de charge et Export CSV).
- **Mode Pré-Vol Hors-Ligne Amphi** : mise en cache locale instantanée des candidats et tokens QR dans `AdminExamSurveillanceHubPage.tsx` (en complément du Plan de Salle interactif existant).

---

## [1.2.0] — 2026-12-28 · Examens & Convocations Pro, QR 100 % Local CNDP & Diffusion Horizon

### Conformité CNDP & Zéro Dépendance QR Externe
- Suppression complète de **`api.qrserver.com`** sur l'ensemble de l'ERP (examens, relevés de notes, agréments clubs, affiches de porte et kiosques live) : génération SVG/PNG **100 % locale** via `SimpleSoftwareIO\QrCode` côté Laravel (`transcript.blade.php`, `attestation_agrement_club.blade.php`, `convocations_batch.blade.php`, `door_sign.blade.php`, `exam_pv_official.blade.php`) et `qrcode.react` (`frontend/src/shared/lib/localQr.ts`, `ClubActivityDetailModal.tsx`, `clubDocumentGenerator.ts`, `roomDocumentGenerator.ts`).

### Diffusion Asynchrone Horizon & Fiabilité Jour J
- **Emails de convocations en file d'attente Horizon** (`SendConvocationEmailsBatchJob`) : nouveaux endpoints `POST /exam-planning/session/{id}/queue-batch-emails`, `GET /exam-planning/session/{id}/email-batch-status` et `POST /exam-planning/session/{id}/retry-failed-emails` avec barre de progression en direct et bouton **« Relancer uniquement les échecs »** dans `AdminConvocationsPage.tsx`.
- **Remplacement d'urgence d'un surveillant en 1 clic (Jour J)** : endpoints `GET /exam-planning/{id}/available-replacements` et `POST /exam-planning/{id}/replace-proctor` filtrant les enseignants libres (disponibilités, conflits horaires, charge 6h/jour), rotation atomique du `qr_token`, notification immédiate et traçabilité `activity_log` dans `AdminExamSurveillanceHubPage.tsx`.
- **Auto-split multi-salles (règle capacité examen 50 %)** : endpoint `POST /exam-planning/{exam}/split-rooms` répartissant les étudiants par ordre alphabétique officiel (`A–K` / `L–Z`) avec numéros de places séquentiels par salle, affiches de porte filtrées par salle (`?room_id=`) et assistant intégré dans `AdminExamEditPage.tsx`.

### Sécurité & Nettoyage
- Durcissement IDOR du cache disque PDF (`PdfExportController` vérifie les droits **avant** `PdfDiskCacheService::remember`) et empreinte de cache multi-épreuves sur toute la session.
- Suppression du doublon de notifications lors de la reprogrammation d'une épreuve publiée (`ReschedulePublishedExamAction` + `ExamPlanningController::reschedule`).
- Remplacement des anciennes pages mock de convocation par des viewers PDF authentifiés (`StudentConvocationPdf.tsx`, `ProfessorConvocationPdf.tsx`) et suppression du stub MVP mort (`features/exams/ui/pages/AdminConvocationsPage.tsx`, `ConvocationStatusBadge.tsx`, `useConvocationsAdmin.ts`).

---

## [1.1.0] — 2026-12-23 · Performance PDF, Exports Asynchrones, Durcissement Sécurité & Ops

### Performance PDF & Exports Massifs en Arrière-Plan
- **Optimisation DomPDF** (`backend/config/dompdf.php`) : cache de polices local au conteneur (`/tmp/encg_dompdf_fonts`), police Core-14 Helvetica par défaut et mise en cache mémoire du logo ENCG (génération fraîche **6× à 8× plus rapide**).
- **Cache disque intelligent (`PdfDiskCacheService`)** : aperçus et téléchargements répétés servis en **`< 25 ms`** sur le Guichet Admin, le Portail Étudiant, le Portail Enseignant/Vacataire et les Emplois du temps (avec `?refresh=1` pour forcer le recalcul), complété par un cache Blob mémoire (60 s) côté frontend (`documentAccess.ts`).
- **Exports ZIP Asynchrones sur Redis/Horizon** : nouvelle table `export_jobs` (purge auto 24 h), `RunExportJob`, `BulkDocumentZipExporter`, `ExportJobController`, diffusion WebSocket Reverb (`ExportJobUpdated`) et tiroir **« Mes Exports (24h) »** dans la barre supérieure (`ExportsDrawerButton.tsx`).
- **Validation en masse sur le Guichet Unique** : nouvel endpoint `POST /api/admin/document-requests/bulk-approve` (`202 Accepted`) + job `BulkApproveDocumentRequestsJob` pour valider, signer et notifier jusqu'à 200 demandes étudiantes/enseignantes sans bloquer le navigateur.

### Données 100 % Réelles & Intégrité PDF
- Suppression complète des données simulées/hardcodées sur les tableaux de bord (`AdminDashboardController`), l'Analytique Prédictive IA (`AiService` + `AdminPredictiveAnalytics.tsx`), la page Diplômes (`DiplomasPage.tsx`) et les 19 templates Blade PDF officiels (vérifié par `DocumentDataIntegrityAuditTest`).
- Ajout du rapport PDF **Synthèse Exécutive Direction** en 1 clic et du déclencheur de sauvegarde instantané.

### Durcissement Sécurité Pré-Lancement & Ops
- **Authentification** : verrouillage de compte **15 minutes après 5 tentatives échouées** indépendant de l'IP (`429` + `Retry-After` + alerte log `security.account_lockout`), liens de réinitialisation ramenés à **15 minutes à usage unique**, et `enforce_2fa_strict` activé automatiquement en production avec la commande `php artisan security:check-admin-2fa [--strict]`.
- **Web & Exceptions** : CORS/Origin stricts HTTPS en production (suppression `http://erp.irsale.fr`), assainissement de toutes les réponses HTTP `500` pour ne jamais exposer `$e->getMessage()` hors debug + garde-fou automatisé (`PreLaunchSecurityAttackerTest`), et localisation arabe complète des toasts HTTP `429`.
- **Hygiène & Dépendances** : planification nocturne de `ExportJob::pruneExpired()` et `cndp:enforce-retention` ; mise à jour `league/commonmark 2.11.1`, `phpseclib 4.0.5`, `axios`, `es-toolkit` et override `parse5 ^8.1.1` → **`composer audit` et `npm audit` à 0 vulnérabilité**.
- **Supervision Docker (`profiles: [ops]`)** : ajout de **Dockge** (`127.0.0.1:5001`, socket `:ro`) et **Uptime Kuma** (`127.0.0.1:3001`) + runbook complet `docs/PRODUCTION_SECURITY_CHECKLIST.md`.

---

## [1.0.0] — 2026-12-12 · Release Institutionnelle Complète

### Identité Visuelle & Portail Public
- Refonte complète aux couleurs officielles de l’**ENCG Fès — USMBA** : Bleu de Fès (`#0B1F3F` / `#133A72`), Zellige Fassi (`#2A7B76`), Or Impérial (`#C88A1B` / `#DFA642`) et Gebs Ivory (`#FCFBF8`), compatible Light Mode, Dark Mode, Français, Anglais et Arabe (RTL).
- Pilotage dynamique de la visibilité des inscriptions publiques (`admissions_public_visible`) depuis l’espace Administration, avec écran institutionnel de clôture sur `/inscription` tout en conservant `/admissions/mon-dossier` accessible.
- Barre **Flash Info** et grille **Avis Officiels** reliées aux annonces administratives publiées, plus vérification publique de diplômes, attestations et cartes étudiantes sur `/verify`.

### Scolarité 360° & Studio Cartes PVC Zellige (ISO CR80)
- **Studio Cartes Étudiantes CR80** (`85,6 × 54 mm`) : rendu vectoriel Fassi Zellige, arabe natif reshapé (`ArabicGlyphReshaper`), verso dynamique 7 cases (3 AP + 4 DENCG), contrôle qualité pré-impression (`batchQc`), double mode d’impression (CR80 Recto/Verso direct PVC & Planche A4 massicot) avec parité navigateur Chrome (`createPortal`) et export serveur DomPDF (`/api/student-cards/export-pdf`).
- **Retraits de Dossiers Baccalauréat** : cycle complet provisoire/définitif avec reçus PDF et retours tracés.
- **Import Atomique Emails Académiques (`@usmba.ac.ma`)** et **Import Décisions eNote CSV**.
- **Cachet & Signature du Directeur** configurables de manière sécurisée (Admin / Directeur uniquement).
- **Emplois du Temps & Sous-Groupes TD** : CM par Section Amphi (`G1`–`G4`), TD/TP par sous-groupes alphabétiques équilibrés (`G1.1`/`G1.2`), export PDF garanti **1 seule page A4 Paysage** et dates officielles de démarrage configurables.

### Espaces Étudiant, Enseignant & Administration
- **Espace Étudiant** : affichage transparent de la Section Amphi et du Sous-Groupe TD/TP, Pass QR **100 % local** (`QRCodeSVG`, zéro fuite CNE vers des tiers), compte à rebours examens/convocations, accès direct Carte Étudiant CR80 et Stages/Carrières.
- **Espace Enseignant** : ségrégation stricte Permanent vs Vacataire (`HTTP 403`) conforme au **CGI Art. 73-II-F (IGR 17 %)**, bandeau statutaire dédié, émargement Ordre de Service scopé par utilisateur (`user.id`), actualisation temps réel (`?refresh=1`).
- **Espace Administration** : Cockpit exécutif 8 accès rapides (incluant Cartes PVC Zellige et Retraits Bac), année universitaire dynamique, journal d’activité visuel CNDP 09-08 et filtrage filière par code ou identifiant.

### Sécurité & Conformité (OWASP & CNDP 09-08)
- Isolation RBAC stricte de `/api/dashboard/pilotage/metrics` et `/api/dashboard/professor/stats`.
- Limitation anti-brute-force dédiée `throttle:30,1` sur tous les endpoints publics de vérification (`/verify/*`, `/documents/universal-verify`, `/blockchain/public-verify`).
- En-têtes HTTP durcis dans `SecurityHeadersMiddleware` (`COOP`, `CSP frame-ancestors 'none'`, `HSTS` conditionnel, `Permissions-Policy` `microphone=(self)`, `Cache-Control: no-store, private` sur les réponses API authentifiées).
- Résolution de **52 avis de sécurité Composer** (`laravel/framework v12.77.0`, `symfony/* v7.4.26`, `guzzlehttp/guzzle 7.18.0`, etc.) — `composer audit` et `npm audit` à **0 vulnérabilité**.
- Transport email 100 % **Resend** via Mailables Blade HTML (zéro `Mail::raw()`).

### Performances, Qualité & Documentation
- Élimination des requêtes N+1 (`DashboardAnalyticsService`, `PilotageController`), agrégations SQL conditionnelles en un seul passage et cache Redis scopé par établissement (`?refresh=1`).
- Correction de 2 bugs PostgreSQL 16 en production (`budgets`/`vacation_payments.gross_amount` dans `getGlobalMetrics()` et `vacation_contracts.agreed_hours` dans `computeProfessorStats()`).
- Refactoring modulaire de `AdminGradesPVPage.tsx` (`pvExports.ts`) et `ProfessorStudentRosterPage.tsx` (`rosterTypes.ts`, `RosterHelperWidgets.tsx`).
- **CI/CD GitHub Actions 7/7 au vert** : 654 tests Backend PostgreSQL 16, 81 tests Vitest, 11 tests sécurité dépendances, Playwright E2E, Security Regression P0, Audit & Postgres Restore Drill.
- Suite documentaire complète : **Hub Archify 3D + Atlas 174 tables + 9 workflows** et **Présentation Exécutive HTML** (`docs/ENCG-Fes-ERP-Presentation.html`).
