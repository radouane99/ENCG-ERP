# Checklist Sécurité & Exploitation — Mise en Production ENCG ERP

Ce guide regroupe les 4 piliers opérationnels à activer lors du déploiement sur le serveur de production (les contrôles applicatifs, RBAC, lockout 5 essais / 15 min, reset 15 min et audits dépendances étant déjà en place dans le code).

---

## 1. Activation 2FA des comptes Administrateurs

Par défaut, `config/security.php` active automatiquement `enforce_2fa_strict=true` dès que `APP_ENV=production`.

### Procédure de déploiement sans blocage
1. **Jour 0 (installation)** : démarrer temporairement avec `ENFORCE_2FA_STRICT=false` dans `backend/.env` de production.
2. Faire connecter chaque compte privilégié (**Directeur, Secrétaire Général, Institution Admin, Agents Scolarité**) sur `/profile` pour scanner son QR Code TOTP et confirmer son code 2FA.
3. Vérifier l'état d'enrôlement avant de verrouiller :
   ```bash
   docker exec encg_backend php artisan security:check-admin-2fa --strict
   ```
4. Dès que la commande retourne `0` (100 % enrôlés), passer `ENFORCE_2FA_STRICT=true` (ou retirer la variable) et recharger la config (`php artisan config:cache`).

---

## 2. Sauvegardes 3-2-1 chiffrées hors serveur (Cloudflare R2 / Backblaze B2 / S3)

Les sauvegardes nocturnes (`db:backup-daily`, `backup:run`, `encg:backup-snapshot`, `backup:verify-files`) sont déjà planifiées dans `backend/routes/console.php`. En production, activer le stockage externe chiffré :

```env
BACKUP_DISKS=local,s3
BACKUP_ARCHIVE_PASSWORD=<mot-de-passe-fort-32-caracteres-stocke-hors-serveur>

# Exemple Cloudflare R2 (compatible S3)
AWS_ACCESS_KEY_ID=<r2-access-key>
AWS_SECRET_ACCESS_KEY=<r2-secret-key>
AWS_DEFAULT_REGION=auto
AWS_BUCKET=encg-fes-erp-backups
AWS_ENDPOINT=https://<account-id>.r2.cloudflarestorage.com
AWS_USE_PATH_STYLE_ENDPOINT=true
```

### Tests de vérification & restauration mensuelle
```bash
# 1. Lancer une sauvegarde manuelle vers local + s3
docker exec encg_backend php artisan backup:run

# 2. Vérifier l'intégrité de la dernière archive
docker exec encg_backend php artisan backup:verify-files

# 3. Test de restauration (mensuel)
docker exec encg_backend php artisan db:verify-restore
```

---

## 3. Firewall, Cloudflare Tunnel & Règles WAF

Le service `cloudflared` dans `docker-compose.yml` permet d'exposer `http://nginx:80` **sans ouvrir aucun port entrant** sur le serveur (pare-feu serveur : tout bloquer sauf SSH restreint par clé/IP).

### Règles recommandées dans le tableau de bord Cloudflare
1. **SSL/TLS** : mode **Full (Strict)** + **Always Use HTTPS** + **Minimum TLS Version = 1.2**.
2. **WAF — Rate Limiting Rule** sur l'authentification :
   - Expression : `(http.request.uri.path contains "/api/v1/auth/")`
   - Seuil : `10 requêtes / 1 minute` par IP → Action : **Managed Challenge** ou **Block**.
3. **WAF — Custom Block Rule** (défense en profondeur en plus de Nginx) :
   - Expression : `(http.request.uri.path contains "/.env") or (http.request.uri.path contains "/.git") or (http.request.uri.path starts_with "/horizon") or (http.request.uri.path starts_with "/telescope")`
   - Action : **Block**.
4. **Bot Fight Mode** : activé.
5. **Ports Ops jamais exposés** : `pgadmin` (`5050`), `mailpit` (`8025`), `dockge` (`5001`) et `uptime-kuma` (`3001`) restent liés à `127.0.0.1` (accès uniquement via tunnel SSH `ssh -L 5001:127.0.0.1:5001 -L 3001:127.0.0.1:3001 user@serveur`).

---

## 4. Monitoring & Alertes Actives (Uptime Kuma + Sentry)

### Uptime Kuma (`docker compose --profile ops up -d` → `http://127.0.0.1:3001`)
Ajouter ces 4 sondes sur le réseau interne Docker `encgnet` (intervalle 60 s, 2 essais avant alerte) :
- **Portail & Nginx** : HTTP(s) `http://nginx/up`
- **API Status** : HTTP(s) `http://nginx/api/v1/public/system-status`
- **PostgreSQL** : TCP `postgres:5432`
- **Redis** : TCP `redis:6379`

Brancher un canal de notification (**Email Resend/SMTP** ou **Telegram**) pour recevoir une alerte immédiate en cas de coupure.

### Sentry (Erreurs 500 & Activités Suspectes)
Renseigner dans les `.env` de production :
```env
# Backend (backend/.env)
SENTRY_LARAVEL_DSN=https://<key>@o<org>.ingest.sentry.io/<project>
SENTRY_TRACES_SAMPLE_RATE=0.1

# Frontend (build prod)
VITE_SENTRY_DSN=https://<key>@o<org>.ingest.sentry.io/<project>
VITE_SENTRY_ENVIRONMENT=production
```

### Alertes sécurité à surveiller dans les logs
- `security.account_lockout` : déclenché au 5e échec de connexion (verrouillage 15 min).
- `security.login_blocked_locked_account` : tentatives répétées sur un compte déjà verrouillé.
