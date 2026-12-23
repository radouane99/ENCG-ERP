<?php

namespace App\Console\Commands;

use App\Models\User;
use Illuminate\Console\Command;

class CheckAdminTwoFactorReadiness extends Command
{
    private const ADMIN_ROLES = [
        'super-admin', 'super_admin', 'institution-admin', 'institution_admin',
        'director', 'directeur', 'admin', 'scolarite', 'secretaire_general', 'directeur_adjoint',
    ];

    protected $signature = 'security:check-admin-2fa {--strict : Exit with code 1 if any active admin has not confirmed 2FA}';

    protected $description = 'Vérifie quels comptes administrateurs ont activé et confirmé la 2FA avant d’activer ENFORCE_2FA_STRICT=true';

    public function handle(): int
    {
        $admins = User::query()
            ->where('is_active', true)
            ->whereHas('roles', fn ($q) => $q->whereIn('name', self::ADMIN_ROLES))
            ->with('roles')
            ->orderBy('email')
            ->get();

        if ($admins->isEmpty()) {
            $this->warn('Aucun compte administrateur actif trouvé.');

            return self::SUCCESS;
        }

        $rows = [];
        $missing = 0;

        foreach ($admins as $admin) {
            $enrolled = (bool) ($admin->two_factor_enabled && $admin->two_factor_confirmed_at);
            if (! $enrolled) {
                $missing++;
            }
            $rows[] = [
                $admin->id,
                $admin->email,
                $admin->roles->pluck('name')->implode(', '),
                $enrolled ? 'OK (confirmée)' : 'MANQUANTE',
            ];
        }

        $this->table(['ID', 'Email', 'Rôles', 'Statut 2FA'], $rows);
        $this->line(sprintf(
            'Enrôlés : %d/%d | enforce_2fa_strict=%s',
            $admins->count() - $missing,
            $admins->count(),
            config('security.enforce_2fa_strict') ? 'true' : 'false'
        ));

        if ($missing > 0) {
            $this->warn("{$missing} compte(s) admin n'ont pas encore confirmé leur 2FA.");

            return $this->option('strict') ? self::FAILURE : self::SUCCESS;
        }

        $this->info('Tous les comptes administrateurs actifs ont confirmé leur 2FA. Vous pouvez activer ENFORCE_2FA_STRICT=true.');

        return self::SUCCESS;
    }
}
