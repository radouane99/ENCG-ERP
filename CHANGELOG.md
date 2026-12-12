# Changelog — ENCG Fès ERP

Toutes les évolutions notables de la plateforme **ENCG Fès ERP (USMBA)** sont documentées dans ce fichier.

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
