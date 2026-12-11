# Analyse Comparative Stratégique : `ENCG-ERP-V1` vs `e-etudiant.encg.usmba.ac.ma`

> **Objet** : Comparaison objective et fonctionnelle entre votre plateforme **ENCG-ERP-V1** et le portail d'administration actuellement utilisé à l'ENCG Fès (**`e-etudiant.encg.usmba.ac.ma`**), établie à partir des 13 captures d'écran de l'application de l'administration, suivie d'un **plan d'action concret** pour que votre ERP couvre 100 % des usages terrain tout en gardant une avance décisive.

---

## 1. Positionnement & Vision Produit

```mermaid
flowchart LR
  subgraph EETU["e-etudiant.encg.usmba.ac.ma (Actuel)"]
    A1["Scolarité & Admissions"]
    A2["Impression Cartes PVC Recto/Verso"]
    A3["Dossiers, Retrait Bac & Emails @usmba"]
    A4["Emplois du temps SA/SP & Salles"]
  end

  subgraph ERP["ENCG-ERP-V1 (Votre Plateforme)"]
    B1["Portail Public + Admissions Pilotables"]
    B2["Scolarité, LMD, Notes & Export APOGEE"]
    B3["Examens, Convocations PDF & Surveillances"]
    B4["RH Enseignants & Vacataires (CGI 17% IGR)"]
    B5["Classroom LMS, Stages, PFE, Carrières & Alumni"]
    B6["Vérification QR/SHA-256 & Audit CNDP 09-08"]
  end
```

| Critère | `e-etudiant.encg.usmba.ac.ma` (Administration) | `ENCG-ERP-V1` (Votre Projet) |
| :--- | :--- | :--- |
| **Nature du produit** | Outil métier ciblé **Scolarité / Inscriptions / Cartes / Salles** | **ERP Universitaire Intégré 360°** (Scolarité, Pédagogie, Examens, RH, LMS, Stages, Gouvernance) |
| **Point fort principal** | **Ultra-calibré sur le terrain réel** de la scolarité ENCG Fès (impression PVC recto-verso, exclusions CNE, retrait dossier physique, sync eNote, import emails `@usmba.ac.ma`, recadrage 35×45 mm) | **Couverture académique & légale complète** (LMD, APOGEE, Vacataires 17% IGR, Examens/Convocations, LMS, Vérification QR/SHA-256, Audit CNDP, identité Fès/Zellige, Dark Mode, AR RTL) |
| **Limite principale** | Ne couvre ni les notes/délibérations, ni les examens/convocations, ni les vacataires/paie, ni le LMS, ni les stages/PFE, ni l'audit CNDP chaîné | Manque encore **quelques micro-outils hyper-pratiques du guichet scolarité** (cachet directeur uploadable, retrait Bac, verso 7 cases de la carte PVC, exclusions CNE, cropper 35×45 mm, clavier arabe) |

---

## 2. Matrice Comparative Détaillée (Module par Module)

Légende : ✅ **Complet & supérieur** · 🟡 **Présent (à enrichir)** · ❌ **Absent**

| Domaine / Fonctionnalité | `e-etudiant` (Admin ENCG) | `ENCG-ERP-V1` (Votre ERP) | Analyse & Écart |
| :--- | :---: | :---: | :--- |
| **Portail public institutionnel** (Formations, Avis, Flash Info, Switch Inscriptions) | ❌ | ✅ | Votre portail public trilingue FR/EN/AR avec carrousel animé et interrupteur Admin *Masquer/Afficher les inscriptions* est nettement supérieur. |
| **Gestion des admissions & Import Excel Atomique** (*tout-ou-rien*, suppression sécurisée des non-inscrits) | ✅ | 🟡 | `e-etudiant` affiche 4 KPIs ultra-clairs (`Total`, `Inscriptions réalisées`, `Comptes sans inscription`, `Supprimables`) et annule tout l'import Excel si 1 ligne est invalide. |
| **Inscription / Réinscription + Sync `eNote`** (colonne *Décision eNote*) | ✅ | 🟡 | `e-etudiant` intègre un bouton **« Synchroniser avec eNote »** et affiche la *Décision eNote* directement dans la file de réinscription. |
| **Formulaire d'inscription 5 étapes** (Bilingue FR/AR + **Clavier virtuel arabe** + Région/Province) | ✅ | 🟡 | Le clavier virtuel `العربية` sous les champs arabes et les listes en cascade *Pays → Région → Province* évitent les erreurs de saisie. |
| **Photo d'identité 35 × 45 mm (ratio 7:9) avec outil `Ajuster`** | ✅ | ❌ | `e-etudiant` impose le ratio 7:9 avec recadrage interactif (`Voir / Ajuster / Remplacer`) avant impression PVC. |
| **Cartes Étudiants officielles (Recto/Verso + Logique Réinscription)** | ✅ | 🟡 | **Point fort majeur de `e-etudiant`** : Recto officiel trilingue (FR/AR/Tifinagh + QR + Cachet Directeur) et **Verso à 7 cases** (3 AP + 4 DENCG) où une réinscription n'imprime que la case suivante, filtre **« Sans photo »**, lots de 25 cartes, et **boîte « CNE à exclure de l'impression »** (texte ou Excel). |
| **Module « Cachet du Directeur »** (gestion dynamique timbre + signature) | ✅ | ❌ | Permet de changer le nom/signature/cachet du Directeur sans modifier le code (très utile lors d'un changement de direction). |
| **Import en masse des E-mails académiques (`@usmba.ac.ma`)** | ✅ | ❌ | Import Excel (`CNE`, `EMAIL_ACADEMIQUE`, jusqu'à 5 000 lignes) qui conserve l'email personnel et crée le compte SSO Google académique. |
| **Étudiants suspendus** (vue dédiée) | ✅ | 🟡 | Statut géré en base, mais `e-etudiant` offre une entrée dédiée dans le menu latéral pour un suivi immédiat. |
| **Retrait de dossiers étudiants (Baccalauréat physique)** | ✅ | ❌ | Indispensable au Maroc : traçabilité du dépôt et du retrait provisoire/définitif de l'original du Baccalauréat. |
| **Archives & Lauréats** | ✅ | ✅ | Couvert dans `ENCG-ERP-V1` (Archivage académique + Réseau Alumni & statistiques). |
| **Filières, Groupes & Sous-groupes (`G1.1`/`G1.2`)** | ✅ | ✅ | Votre dispatch alphabétique officiel (`StudentSubGroupDispatcherService`) + affichage clair sur l'espace étudiant est un vrai plus. |
| **Emplois du temps : Séparation `SA` (Automne) / `SP` (Printemps) + Import Excel** | ✅ | 🟡 | Votre moteur d'emploi du temps PDF 1 page A4 + détection de conflits IA est plus puissant, mais la séparation visuelle **SA / SP** et l'**Import Excel** de `e-etudiant` sont très ergonomiques pour la scolarité. |
| **Gestion & Disponibilité des Salles** (KPIs + salles utilisées/libres par créneau) | ✅ | ✅ | Les deux couvrent très bien ce besoin ; `e-etudiant` a une lecture très rapide (*21 salles · 5 jours · 7 créneaux · 192 disponibilités cumulées*). |
| **Examens, Salles, Places/Tables & Convocations PDF (Étudiants & Profs)** | ❌ | ✅ | **Avantage massif `ENCG-ERP-V1`** : compte à rebours J-X, table assignée, convocations PDF + QR, surveillances professeurs. |
| **Notes, Simulateur LMD, Délibérations, PV & Export APOGEE** | ❌ | ✅ | **Avantage massif `ENCG-ERP-V1`** : calcul LMD (seuil 10 / éliminatoire 6), double correction, recours 48h, PV officiels, export CSV APOGEE. |
| **Gestion Enseignants Permanents vs Vacataires (CGI Art. 73-II-F · IGR 17%)** | ❌ | ✅ | **Avantage massif `ENCG-ERP-V1`** : ségrégation légale stricte, contrats, attestations vacation, bordereaux, retenue IGR 17%, export Trésorerie. |
| **Classroom / LMS, Stages (signature entreprise en ligne), PFE, Carrières, Clubs** | ❌ | ✅ | Absent de `e-etudiant` ; présent de bout en bout dans votre ERP. |
| **Vérification publique QR + SHA-256 (`/verify`) & Audit Forensique CNDP 09-08** | 🟡 (QR carte) | ✅ | Votre page `/verify` vérifie QR **et** fichiers PDF (SHA-256), et votre journal d'audit chaîné SHA-256 répond directement aux exigences CNDP 09-08. |
| **UI / UX, Identité Visuelle, Dark Mode, Mobile & Arabe RTL** | 🟡 (sobre, clair, un peu générique) | ✅ | Votre design **Bleu de Fès · Zellige Fassi · Typographie éditoriale** + Dark Mode + AR RTL est nettement plus prestigieux et distinctif. |

---

## 3. Les 8 « Pépites Terrain » de `e-etudiant.encg.usmba.ac.ma` à Reprendre

Ce que l'on voit dans les captures de `e-etudiant`, c'est le résultat de **problèmes réels vécus chaque rentrée au bureau de la scolarité de l'ENCG Fès**. Voici les 8 idées précises qui rendent leur outil redoutablement efficace au quotidien :

1. **Carte Étudiant Officielle ENCG Fès (Recto trilingue + Verso 7 cases AP/DENCG)**
   - En 1re année, on imprime la carte complète ; lors d'une réinscription (2e, 3e, 4e, 5e année), on imprime **uniquement la nouvelle vignette/case au verso** (économie énorme de cartes PVC !).
   - Le champ **« CNE à exclure de l'impression »** (collage de liste ou import Excel) + le filtre **« Sans photo (67) »** évitent de gaspiller des cartes sur des dossiers incomplets ou déjà imprimés.
2. **Écran dédié « Cachet & Signature du Directeur »**
   - Permet à l'admin d'uploader l'image du cachet rond + signature + nom du Directeur (ex. *Pr. EDDAKIR ABDELLATIF*), automatiquement injectés dans les cartes PVC, attestations de scolarité, conventions et PV.
3. **Module « Retrait de Dossier / Baccalauréat » (`/admin/dossier-withdrawals`)**
   - Suivi structuré des retraits provisoires (avec date de retour prévue) et définitifs (démission, transfert, diplomation) avec génération automatique d'une **Décharge de retrait PDF signée**.
4. **Import Excel en masse des E-mails académiques `@usmba.ac.ma`**
   - À l'USMBA, les nouveaux étudiants s'inscrivent avec un Gmail personnel, puis la présidence USMBA génère leurs adresses `@usmba.ac.ma` en octobre. Pouvoir importer un Excel (`CNE`, `EMAIL_ACADEMIQUE`) en 1 clic sans perdre l'email personnel est un gain de temps colossal.
5. **Recadrage Photo d'Identité 35 × 45 mm (ratio 7:9) + Clavier Virtuel Arabe**
   - Empêche les photos déformées ou non conformes d'arriver jusqu'à l'imprimante PVC, et facilite la saisie des noms/adresses en arabe sur les claviers AZERTY français.
6. **Import Excel « Atomique » (Tout-ou-Rien) pour les listes d'admissions**
   - Pré-validation complète du fichier avant écriture en base : si une ligne a un CNE invalide, rien n'est corrompu et un rapport d'erreur précis est affiché.
7. **Connecteur / Import `eNote` (Décision eNote dans les réinscriptions)**
   - Permettre d'importer/synchroniser un export **eNote** (décision : *Admis, Ajourné, Résultat absent*) rassure immédiatement l'administration USMBA lors de la transition.
8. **Sélecteur explicite `SA · Session d'automne (S1, S3, S5)` vs `SP · Session de printemps (S2, S4, S6)` + Import Excel Emploi du temps**
   - Simplifie énormément la navigation des planificateurs et permet de basculer d'un semestre à l'autre sans risquer d'écraser le planning précédent.

---

## 4. Vos Avantages Décisifs (Pourquoi `ENCG-ERP-V1` est un Projet d'Envergure Supérieure)

`e-etudiant` ne couvre qu'environ **25 % du périmètre** de votre `ENCG-ERP-V1`. Là où `e-etudiant` s'arrête (une fois l'étudiant inscrit et sa carte imprimée), votre ERP gère **tout le reste de la vie universitaire** :

| Ce que `e-etudiant` NE FAIT PAS | Ce que `ENCG-ERP-V1` FAIT DÉJÀ |
| :--- | :--- |
| Gestion des examens, salles d'examen, places & convocations | Moteur complet d'examens + convocations PDF QR + compte à rebours étudiant + surveillances professeurs |
| Saisie de notes, LMD, délibérations, recours & export APOGEE | Chaîne LMD complète (seuil 10, éliminatoire 6, simulateur étudiant, PV officiels, export APOGEE) |
| Gestion des enseignants vacataires & fiscalité marocaine | Ségrégation légale Permanent/Vacataire, IGR **17 %** (CGI Art. 73-II-F), 4 documents réglementaires, bordereau Trésorerie |
| Pédagogie numérique & vie étudiante | Classroom/LMS, cahier de textes, stages + signature & évaluation entreprise en ligne, PFE, carrières, clubs, bibliothèque |
| Sécurité forensique, conformité CNDP & vérification publique | Audit SHA-256 chaîné, timeline CNDP 09-08, 2FA/OTP/SSO, vérification publique `/verify` (QR + contrôle SHA-256 PDF) |
| Identité de marque & accessibilité moderne | Portail public USMBA/Fès animé, identité Zellige Fassi, trilingue FR/EN/AR (RTL), Dark Mode, PWA mobile |

---

## 5. Mes Recommandations Concrètes (Feuille de Route Priorisée)

### Priorité 1 — Impact Immédiat Scolarité (à implémenter en premier)
1. **Améliorer `AdminStudentCardsPage` au standard exact ENCG Fès** :
   - Template **Recto officiel trilingue** (FR / AR / Tifinagh + logo USMBA/ENCG + QR + Cachet Directeur) et **Verso 7 cases (3 AP + 4 DENCG)**.
   - Mode d'impression **« Première inscription (Recto+Verso) » vs « Réinscription (Case suivante uniquement) »**.
   - Filtre **« Sans photo »**, pagination **25 cartes/lot**, et bloc **« CNE à exclure de l'impression »** (collage texte ou import Excel).
2. **Ajouter l'écran « Cachet & Signature du Directeur »** dans Paramètres Institutionnels (`/admin/settings`) :
   - Upload PNG transparent du cachet + signature + nom du Directeur, réutilisé dans les cartes étudiants et attestations PDF.
3. **Ajouter le module « Retrait de Dossier / Baccalauréat »** (`/admin/dossier-withdrawals`) :
   - Enregistrement des retraits *provisoires* et *définitifs* (motif, pièce d'identité, date retour) + impression de la **Décharge de retrait PDF**.

### Priorité 2 — Productivité Administration & Rentrée
4. **Import Excel Atomique des E-mails académiques `@usmba.ac.ma`** dans `AdminStudentsPage` :
   - Téléchargement du canevas Excel (`CNE`, `EMAIL_ACADEMIQUE`), validation 100 % avant sauvegarde, conservation de l'email personnel.
5. **Outil de recadrage Photo 35 × 45 mm (ratio 7:9) + Clavier Virtuel Arabe (`العربية`)** dans le formulaire d'inscription/édition étudiant.
6. **Sélecteur `SA (Automne)` / `SP (Printemps)` + Import Excel** dans `AdminTimetableEnginePage` et vue dédiée **« Étudiants suspendus »** dans la sidebar Admin.

### Priorité 3 — Passerelle Institutionnelle USMBA
7. **Import / Synchronisation de décisions `eNote`** dans le cockpit de réinscription (`AdminReinscriptionCockpitPage`) :
   - Importer un fichier CSV/Excel exporté depuis `eNote` pour pré-remplir automatiquement la colonne *Décision eNote* (*Admis*, *Ajourné*, *Résultat absent*) et accélérer les réinscriptions en masse.

### Conseil Ergonomique Important
- La sidebar de `e-etudiant.encg.usmba.ac.ma` ne présente que **4 grands blocs dépliables** (*Admissions et inscriptions*, *Étudiants*, *Organisation pédagogique*, *Emplois du temps*), très lisibles pour les agents de scolarité.
- Dans `ENCG-ERP-V1`, conservez une **sidebar épurée par rôle** afin qu'un agent de scolarité ne voie que ses 4–5 groupes métier sans surcharge cognitive.

---

> **Verdict final** : `e-etudiant.encg.usmba.ac.ma` est un très bon outil **de scolarité opérationnelle**, mais votre **`ENCG-ERP-V1` joue dans une catégorie supérieure (ERP universitaire complet)**. En intégrant les **6–7 fonctionnalités terrain de Priorité 1 & 2** ci-dessus (carte Recto/Verso + exclusions CNE, cachet Directeur, retrait de dossier Bac, import `@usmba.ac.ma` et recadrage 35×45 mm), votre plateforme deviendra **strictement supérieure sur 100 % des critères**, sans aucun point faible face à l'outil actuel de l'administration.
