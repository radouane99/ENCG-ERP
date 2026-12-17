<?php

declare(strict_types=1);

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

class SyncCanonicalRolesCommand extends Command
{
    protected $signature = 'encg:sync-roles';

    protected $description = 'Unify Spatie roles under the sanctum guard and seed all canonical ENCG Fès ERP roles without losing user assignments';

    /** @var list<string> */
    private const CANONICAL_ROLES = [
        'super-admin',
        'institution-admin',
        'admin',
        'director',
        'scolarite',
        'pedagogy-officer',
        'hr-officer',
        'finance-officer',
        'communication-clubs',
        'library-manager',
        'discipline-committee',
        'department-head',
        'filiere-head',
        'professor',
        'vacataire',
        'student',
        'doctorant',
    ];

    /** @var array<string, string> */
    private const ALIAS_MAP = [
        'super_admin' => 'super-admin',
        'institution_admin' => 'institution-admin',
        'department_head' => 'department-head',
        'filiere_head' => 'filiere-head',
        'pedagogy_officer' => 'pedagogy-officer',
        'hr_officer' => 'hr-officer',
        'finance_officer' => 'finance-officer',
        'library_manager' => 'library-manager',
        'discipline_committee' => 'discipline-committee',
    ];

    public function handle(): int
    {
        $migratedAssignments = 0;
        $removedLegacyRoles = 0;

        DB::transaction(function () use (&$migratedAssignments, &$removedLegacyRoles) {
            // 1. Ensure every canonical role exists under the sanctum guard
            $canonicalMap = [];
            foreach (self::CANONICAL_ROLES as $roleName) {
                $role = Role::findOrCreate($roleName, 'sanctum');
                $canonicalMap[$roleName] = $role->id;
            }

            // 2. Migrate any legacy web-guard or underscore-alias roles to their canonical sanctum role
            $legacyRoles = Role::query()
                ->where(function ($q) {
                    $q->where('guard_name', '!=', 'sanctum')
                        ->orWhereIn('name', array_keys(self::ALIAS_MAP));
                })
                ->get();

            foreach ($legacyRoles as $legacy) {
                $normalized = self::ALIAS_MAP[$legacy->name] ?? $legacy->name;
                $targetRoleId = $canonicalMap[$normalized] ?? Role::findOrCreate($normalized, 'sanctum')->id;

                if ($targetRoleId === $legacy->id) {
                    continue;
                }

                // Migrate model_has_roles safely (avoid duplicate primary key violations)
                $assignments = DB::table('model_has_roles')
                    ->where('role_id', $legacy->id)
                    ->get();

                foreach ($assignments as $row) {
                    $exists = DB::table('model_has_roles')
                        ->where('role_id', $targetRoleId)
                        ->where('model_type', $row->model_type)
                        ->where('model_id', $row->model_id)
                        ->exists();

                    if (! $exists) {
                        DB::table('model_has_roles')->insert([
                            'role_id' => $targetRoleId,
                            'model_type' => $row->model_type,
                            'model_id' => $row->model_id,
                        ]);
                        $migratedAssignments++;
                    }
                }

                DB::table('model_has_roles')->where('role_id', $legacy->id)->delete();

                // Migrate role_has_permissions if both permissions share guard or simply clean up
                DB::table('role_has_permissions')->where('role_id', $legacy->id)->delete();

                $legacy->delete();
                $removedLegacyRoles++;
            }
        });

        app(PermissionRegistrar::class)->forgetCachedPermissions();

        $this->info("Canonical roles synchronized under guard 'sanctum' (".count(self::CANONICAL_ROLES).' roles).');
        $this->info("Migrated {$migratedAssignments} user role assignment(s); removed {$removedLegacyRoles} legacy/duplicate role(s).");

        return self::SUCCESS;
    }
}
