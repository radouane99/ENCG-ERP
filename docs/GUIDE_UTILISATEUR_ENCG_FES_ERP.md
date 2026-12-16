# 📘 Guide d'Utilisation Rapide — ENCG Fès ERP (Web & Android)

- **Portail Web Officiel** : `https://erp.irsale.fr`
- **Application Android (.APK)** : `https://github.com/radouane99/ENCG-ERP/releases/download/mobile-latest/ENCG-Fes-ERP.apk`
- **Affichage Hall (Campus TV)** : `https://erp.irsale.fr/campus-tv`

---

## 1. 🏛️ Guide Administration, Direction & Scolarité

### ⚡ Démarrer rapidement au quotidien (`/admin/today`)
1. Connectez-vous sur `https://erp.irsale.fr/login` (Mot de passe + code **2FA Google Authenticator** si activé).
2. Ouvrez **`Bureau du Jour (Mode Rapide)`** dans le menu ou via le bouton doré **`Bureau Rapide`** en haut du tableau de bord.
3. Traitez en **1 clic** les demandes en attente du guichet (**`Valider`** / **`Refuser`**) et accédez aux 6 modules clés :
   - **Guichet Unique** (`/admin/guichet`) : attestations, relevés et suivi SLA.
   - **Inscriptions TAFEM / CNAEM** (`/academic/enrollments`) : validation des nouveaux dossiers.
   - **Notes & PV Apogée** (`/admin/grades/pv`) : délibérations et signatures officielles.
   - **Emplois du Temps** (`/admin/ai-timetable-scheduler`) : génération, salles et exports PDF A4 1-page.
   - **Contrôle Global** (`/admin/global-control`) : visiteurs en direct, pare-feu IP, santé DB/Redis, sauvegardes `.json.gz`, politique 2FA et **Rapport Audit CNDP (PDF)**.
   - **Gestion Campus TV** (`/admin/campus-tv`) : gestion des affiches, slides et bandeau `FLASH ENCG`.

### 🛡️ Sécurité des comptes administratifs
- **Activer la 2FA** : Profil (`/profile`) ➔ onglet **`Double Authentification (2FA)`** ➔ scanner le QR Code avec *Google Authenticator* ➔ saisir le code à 6 chiffres et sauvegarder les codes de récupération.
- **Inactivité** : Par conformité CNDP 09-08, toute session Web inactive **30 minutes** affiche un compte à rebours de 60 secondes puis se déconnecte automatiquement.

---

## 2. 👨‍🏫 Guide Corps Enseignant (Permanents & Vacataires)

### ⚡ Faire l'appel en 2 clics (`/professor/quick-attendance`)
1. Sur mobile (APK) : touchez le bouton central **`Émarger`** en bas de l'écran. Sur PC : cliquez sur **`Appel du Jour (Émargement)`** en haut du menu.
2. Vos séances du jour apparaissent automatiquement (la séance active affiche le badge **`EN COURS`**).
3. Cliquez sur **`Faire l'Appel (Liste / QR)`** :
   - Tous les étudiants sont **`Présent`** par défaut — 1 clic suffit pour marquer un **`Absent`**.
   - Les alertes d'assiduité (**Art. 14**) s'affichent automatiquement.
   - Cochez **`Synchroniser avec le Cahier de Texte (+2h)`** puis **`Enregistrer & Clôturer l'Appel`**.

### 📄 Emploi du Temps, Notes & Documents RH
- **Emploi du Temps** (`/professor/schedules`) : export officiel en **PDF** (fonctionne directement dans l'APK) ou calendrier **ICS**.
- **Saisie des Notes** (`/professor/grades`) : notes ordinaires, rattrapages et traitement des recours 48h.
- **Guichet RH** (`/professor/documents`) :
  - *Permanents* : Attestation de Travail, Attestation de Salaire, Ordre de Mission.
  - *Vacataires* : Attestation d'Heures de Vacation, Bordereau de Paiement, Attestation Fiscale IGR (17% — Art. 73-II-F CGI) et Contrat de Vacation PDF.

---

## 3. 🎓 Guide Étudiants & Clubs

### ⚡ Votre journée en un coup d'œil (`/student/today`)
1. Connectez-vous sur le Web ou sur l'application Android (**Email académique / Google SSO**).
2. Ouvrez **`Ma Journée (Vue Rapide)`** pour voir immédiatement :
   - Votre **Section d'Amphi** (ex. `Section 1`) et votre **Sous-Groupe TD** (ex. `TD G1.1`).
   - Vos cours du jour (avec mode **hors-ligne** intégré pour les amphithéâtres) et le compte à rebours du prochain examen.
   - Vos **4 actions 1-clic** :
     - **`Scanner Présence`** (`/attendance/scan`) : scanner le QR projeté par l'enseignant.
     - **`Ma Carte QR`** (`/student/card`) : carte étudiant officielle disponible même sans réseau.
     - **`Attestation PDF`** (`/student/documents`) : demander une attestation de scolarité ou un relevé de notes.
     - **`Mes Notes`** (`/student/grades`) : consulter vos résultats LMD et absences (`/student/absences`).

### 🏆 Vie Associative & Clubs
- **Explorer / Rejoindre un Club** : `/student/clubs`.
- **Présidents & Bureau de Club** : `/student/mon-club` (demandes de salles, événements avec check-in QR, budgets/factures et génération de certificats PDF par lots).
- **Droits CNDP (Loi 09-08)** : `/profile` ➔ onglet **`Droits CNDP`** pour télécharger votre bordereau officiel de données personnelles.
