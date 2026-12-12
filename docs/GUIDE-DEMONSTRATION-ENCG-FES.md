# Guide de Démonstration & Soutenance — ENCG Fès ERP (v1.0.0)

Ce guide structure une **démonstration fluide de 7 à 10 minutes** devant la Direction de l’ENCG Fès, les services de la Scolarité ou un jury de soutenance PFE.

---

## 1. Vérification Pré-Démo (30 secondes avant la présentation)

1. Vérifier que Docker tourne (`15 conteneurs actifs`) :
   ```powershell
   docker ps --format "table {{.Names}}\t{{.Status}}"
   ```
2. Ouvrir 3 onglets prêts à l’avance dans le navigateur :
   - **Onglet 1** : Présentation Exécutive — [ENCG-Fes-ERP-Presentation.html](file:///d:/Desktop/ENCG-ERP-V1/docs/ENCG-Fes-ERP-Presentation.html) *(touche `F` pour plein écran, `←` / `→` pour naviguer)*.
   - **Onglet 2** : Hub Architecture, BDD & Workflows — [ENCG-ERP-Architecture-Hub.html](file:///d:/Desktop/ENCG-ERP-V1/.archify/ENCG-ERP-Architecture-Hub.html).
   - **Onglet 3** : Application Live — `http://localhost:5173` (ou `https://erp.irsale.fr`).

---

## 2. Scénario de Démonstration Live (5 Actes · 7 Minutes)

### Acte 1 — Portail Public Institutionnel & Pilotage des Inscriptions (1 min)
- **URL** : `/`
- **Points à montrer** :
  - Identité visuelle **ENCG Fès — USMBA** (Bleu de Fès, Zellige Fassi, Or Impérial), bascule **FR / AR (RTL)** et **Light / Dark Mode**.
  - Barre **Flash Info** et **Avis Officiels** pilotés dynamiquement depuis l’Administration.
  - Démontrer que les blocs d’inscription sont masqués hors campagne (page légère et professionnelle) et que l’Admin peut les ouvrir/fermer en 1 clic.

### Acte 2 — Studio Cartes PVC Zellige (ISO CR80) & Vérification QR Publique (2 min)
- **URL** : `/admin/student-cards` puis `/verify`
- **Points à montrer** :
  - Contrôle qualité pré-impression (`batchQc` : détection automatique des photos/CNE/noms arabes manquants).
  - Aperçu interactif **Recto** (frise Zellige, photo 35×45, nom bilingue FR/AR, cachet du Directeur, QR code) et **Verso** (7 cases dynamiques : 3 AP + 4 DENCG).
  - Export **PDF CR80 Recto/Verso calibré** (Page 1 Recto, Page 2 Verso — `85,6 × 54 mm`) prêt pour imprimante PVC.
  - Scanner ou coller le code QR dans **`/verify`** pour prouver l’authenticité en temps réel (et montrer le rejet immédiat d’une carte révoquée ou falsifiée).

### Acte 3 — Espace Étudiant & Transparence Pédagogique (1 min 30)
- **URL** : `/student/dashboard`, `/student/card`, `/student/schedule`
- **Points à montrer** :
  - Affichage en clair de la **Section Amphi (`G1`–`G4`)** et du **Sous-Groupe TD/TP (`G1.1` / `G1.2`)** affectés par ordre alphabétique.
  - **Pass QR 100 % local** (zéro fuite du CNE vers un service externe — conformité **CNDP Loi 09-08**) et accès direct à la carte digitale.
  - Compte à rebours des examens/convocations, notes LMD et Guichet Numérique 1-clic.

### Acte 4 — Espace Enseignant : Ségrégation Permanent vs Vacataire (1 min 30)
- **URL** : `/professor/dashboard`, `/professor/documents`, `/professor/workload`
- **Points à montrer** :
  - **Enseignant Vacataire** : accès exclusif au Contrat PDF, Attestation d’Heures de Vacation, Bordereau de paiement et **Attestation IGR 17 % (CGI Art. 73-II-F)** — interdiction stricte (HTTP 403) de demander une Attestation de Travail ou de Salaire.
  - **Professeur Permanent** : Attestation de Travail, Salaire, Ordre de Mission, suivi charge statutaire 240h/an et émargement électronique de l’Ordre de Service.
  - Outils pédagogiques : Appel QR hors-ligne, Cahier de Texte Vocal IA, Générateur QCM.

### Acte 5 — Cockpit Direction, Scolarité 360°, PV APOGÉE & Architecture 3D (1 min)
- **URL** : `/admin/dashboard`, `/admin/dossier-withdrawals`, `/admin/grades/pv`, `/admin/activity-logs`
- **Points à montrer** :
  - Filtrage temps réel par filière (`?refresh=1`), Retraits Dossiers Baccalauréat, Procès-Verbaux APOGÉE (PDF scellé, Excel/CSV, Word) et Journal d’Audit CNDP 09-08.
  - Clore sur le **Hub Archify** (Modèle 3D + Atlas interactif des **174 tables PostgreSQL 16** + 9 workflows métier) et la **CI GitHub Actions 7/7 au vert (654 tests backend + 81 tests frontend + Playwright E2E)**.

---

## 3. Chiffres Clés à Retenir pour les Questions du Jury

| Indicateur | Valeur Vérifiée |
| :--- | :--- |
| **Base de données** | PostgreSQL 16 — **174 tables**, **2 vues SQL**, **2 107 colonnes**, **416 clés étrangères** |
| **Infrastructure** | **15 conteneurs Docker** (Laravel 12 / PHP 8.4, React 19 / Vite 8 PWA, Redis 7, Reverb, Horizon, Nginx, Prometheus, Grafana, Cloudflare Tunnel) |
| **Qualité & Tests CI** | **7/7 jobs GitHub Actions verts** — **654 tests Pest/PHPUnit**, **81 tests Vitest**, **Playwright E2E**, **0 erreur TypeScript**, **0 warning Oxlint** |
| **Sécurité & Conformité** | **0 vulnérabilité** (`composer audit` & `npm audit`), CNDP 09-08, CGI Art. 73-II-F (IGR 17 %), SHA-256 + QR Universel, Throttle public `30 req/min` |
| **Performance Frontend** | Bundle initial **613,7 kB** (**190,2 kB gzip**, sous le budget CI de 750 kB), build production en **5,7 s** |
