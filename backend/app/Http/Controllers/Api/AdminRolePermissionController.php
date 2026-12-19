<?php

namespace App\Http\Controllers\Api;

use App\Actions\Auth\ManageUserAccessAction;
use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;

class AdminRolePermissionController extends Controller
{
    /**
     * Obtenir l'ensemble des rôles, permissions groupées et utilisateurs pour la matrice.
     */
    public function getData(Request $request): JsonResponse
    {
        // 1. Liste des rôles système (guard sanctum unifié — garantir tous les rôles canoniques)
        $defaultRoles = [
            'super-admin', 'institution-admin', 'admin', 'director',
            'scolarite', 'pedagogy-officer', 'hr-officer', 'finance-officer',
            'communication-clubs', 'library-manager', 'discipline-committee',
            'department-head', 'filiere-head', 'professor', 'vacataire',
            'student', 'doctorant',
        ];
        foreach ($defaultRoles as $dr) {
            Role::findOrCreate($dr, 'sanctum');
        }
        $allRoles = Role::where('guard_name', 'sanctum')->orderBy('name')->get();

        $roles = $allRoles->map(fn ($r) => [
            'id' => $r->id,
            'name' => $r->name,
            'label' => $this->formatRoleLabel($r->name),
        ]);

        // 2. Liste des permissions système avec catégorisation (guard sanctum)
        $groupedPermissions = $this->groupPermissions();

        // 3. Liste des utilisateurs de l'établissement avec leurs rôles, permissions et état sécurité
        $institutionId = $request->user()?->institution_id;
        $baseQuery = User::query();
        if ($institutionId) {
            $baseQuery->where('institution_id', $institutionId);
        }

        $query = (clone $baseQuery)->with(['roles', 'permissions'])->withCount('tokens');

        if ($request->filled('search')) {
            $search = trim((string) $request->search);
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%");
            });
        }

        if ($request->filled('role')) {
            $roleName = $request->role;
            $query->whereHas('roles', fn ($q) => $q->where('name', $roleName));
        }

        $staffRoleNames = [
            'scolarite', 'scolarite-agent', 'pedagogy-officer', 'pedagogy_officer',
            'finance-officer', 'hr-officer', 'communication-clubs',
            'library-manager', 'discipline-committee',
        ];

        if ($request->filled('category') && $request->category !== 'ALL') {
            $cat = strtoupper($request->category);
            if ($cat === 'ADMINS') {
                $query->whereHas('roles', fn ($q) => $q->whereIn('name', [
                    'super-admin', 'super_admin', 'institution-admin', 'institution_admin', 'director', 'admin',
                ]));
            } elseif ($cat === 'PROFS') {
                $query->whereHas('roles', fn ($q) => $q->whereIn('name', [
                    'professor', 'enseignant', 'vacataire', 'department-head', 'filiere-head',
                ]));
            } elseif ($cat === 'STAFF') {
                $query->whereHas('roles', fn ($q) => $q->whereIn('name', $staffRoleNames));
            } elseif ($cat === 'STUDENTS') {
                $query->where(function ($sq) {
                    $sq->whereHas('roles', fn ($q) => $q->whereIn('name', ['student', 'etudiant', 'doctorant']))
                        ->orWhereDoesntHave('roles');
                });
            }
        }

        // Priorité d'affichage : Administrateurs et Responsables en tête de liste
        $query->orderByRaw("CASE 
            WHEN EXISTS (SELECT 1 FROM model_has_roles mhr JOIN roles r ON mhr.role_id = r.id WHERE mhr.model_id = users.id AND r.name IN ('super-admin', 'super_admin', 'admin', 'institution-admin', 'director')) THEN 1
            WHEN EXISTS (SELECT 1 FROM model_has_roles mhr JOIN roles r ON mhr.role_id = r.id WHERE mhr.model_id = users.id AND r.name IN ('scolarite', 'scolarite-agent', 'communication-clubs', 'finance-officer', 'hr-officer', 'library-manager', 'discipline-committee', 'pedagogy-officer')) THEN 2
            WHEN EXISTS (SELECT 1 FROM model_has_roles mhr JOIN roles r ON mhr.role_id = r.id WHERE mhr.model_id = users.id AND r.name IN ('department-head', 'filiere-head', 'professor', 'vacataire')) THEN 3
            ELSE 4 END ASC")
            ->orderBy('id', 'asc');

        $users = $query->paginate($request->input('per_page', 50))->through(function ($u) {
            return [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'avatar' => $u->avatar ?? null,
                'is_active' => (bool) ($u->is_active ?? true),
                'two_factor_enabled' => (bool) ($u->two_factor_enabled ?? false),
                'last_login_at' => $u->last_login_at ? $u->last_login_at->format('Y-m-d H:i') : null,
                'active_sessions_count' => (int) ($u->tokens_count ?? 0),
                'roles' => $u->roles->pluck('name'),
                'permissions' => $u->permissions->pluck('name'),
                'created_at' => $u->created_at ? $u->created_at->format('Y-m-d') : null,
            ];
        });

        // Totaux par catégorie pour les filtres rapides
        $counts = [
            'total' => (clone $baseQuery)->count(),
            'admins' => (clone $baseQuery)->whereHas('roles', fn ($q) => $q->whereIn('name', ['super-admin', 'super_admin', 'institution-admin', 'institution_admin', 'director', 'admin']))->count(),
            'profs' => (clone $baseQuery)->whereHas('roles', fn ($q) => $q->whereIn('name', ['professor', 'enseignant', 'vacataire', 'department-head', 'filiere-head']))->count(),
            'staff' => (clone $baseQuery)->whereHas('roles', fn ($q) => $q->whereIn('name', $staffRoleNames))->count(),
            'students' => (clone $baseQuery)->where(function ($sq) {
                $sq->whereHas('roles', fn ($q) => $q->whereIn('name', ['student', 'etudiant', 'doctorant']))
                    ->orWhereDoesntHave('roles');
            })->count(),
            'suspended' => (clone $baseQuery)->where('is_active', false)->count(),
        ];

        return response()->json([
            'success' => true,
            'roles' => $roles,
            'permissions' => $groupedPermissions,
            'users' => $users,
            'counts' => $counts,
        ]);
    }

    /**
     * Mettre à jour les rôles et permissions spécifiques d'un utilisateur.
     */
    public function updateUserPermissions(Request $request, User $user): JsonResponse
    {
        $validated = $request->validate([
            'roles' => 'present|array',
            'roles.*' => 'string',
            'permissions' => 'present|array',
            'permissions.*' => 'string',
        ]);

        $user = app(ManageUserAccessAction::class)->execute($request->user(), $user, $validated['roles'], $validated['permissions']);

        return response()->json([
            'success' => true,
            'message' => "Accès et permissions mis à jour pour {$user->name}.",
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'roles' => $user->fresh()->roles->pluck('name'),
                'permissions' => $user->fresh()->permissions->pluck('name'),
            ],
        ]);
    }

    /**
     * Suspendre ou réactiver un compte utilisateur (coupe immédiatement les sessions actives si suspendu).
     */
    public function toggleUserActive(Request $request, User $user): JsonResponse
    {
        $actor = $request->user();
        app(ManageUserAccessAction::class)->assertManageable($actor, $user);

        if ((string) $actor->id === (string) $user->id) {
            return response()->json(['success' => false, 'message' => 'Vous ne pouvez pas suspendre votre propre compte.'], 422);
        }

        $nextActive = ! (bool) ($user->is_active ?? true);
        if (! $nextActive && $user->hasAnyRole(['super-admin', 'super_admin'])) {
            $otherActiveSuper = User::whereHas('roles', fn ($q) => $q->whereIn('name', ['super-admin', 'super_admin']))
                ->where('id', '!=', $user->id)
                ->where('is_active', true)
                ->exists();
            if (! $otherActiveSuper) {
                return response()->json(['success' => false, 'message' => 'Impossible de suspendre le dernier super administrateur actif.'], 422);
            }
        }

        $user->is_active = $nextActive;
        $user->save();

        if (! $nextActive) {
            $user->tokens()->delete();
        }

        activity()
            ->causedBy($actor)
            ->performedOn($user)
            ->withProperties(['is_active' => $nextActive])
            ->log($nextActive ? 'user_account_reactivated' : 'user_account_suspended');

        return response()->json([
            'success' => true,
            'message' => $nextActive
                ? "Compte réactivé pour {$user->name}."
                : "Compte suspendu et sessions révoquées pour {$user->name}.",
            'is_active' => $nextActive,
        ]);
    }

    /**
     * Révoquer toutes les sessions actives (tokens Sanctum) d'un utilisateur.
     */
    public function revokeUserSessions(Request $request, User $user): JsonResponse
    {
        $actor = $request->user();
        app(ManageUserAccessAction::class)->assertManageable($actor, $user);

        $count = $user->tokens()->delete();

        activity()
            ->causedBy($actor)
            ->performedOn($user)
            ->withProperties(['revoked_tokens' => $count])
            ->log('user_sessions_revoked');

        return response()->json([
            'success' => true,
            'message' => "{$count} session(s) active(s) révoquée(s) pour {$user->name}.",
        ]);
    }

    private function formatRoleLabel(string $role): string
    {
        $map = [
            'super-admin' => 'Super Administrateur Système',
            'institution-admin' => 'Administrateur Institutionnel',
            'admin' => 'Administrateur',
            'director' => 'Directeur Général',
            'department-head' => 'Chef de Département',
            'filiere-head' => 'Coordonnateur de Filière',
            'professor' => 'Professeur Permanent',
            'vacataire' => 'Enseignant Vacataire',
            'student' => 'Étudiant ENCG',
            'doctorant' => 'Doctorant (CEDoc)',
            'scolarite' => 'Service de la Scolarité',
            'scolarite-agent' => 'Agent de Scolarité',
            'pedagogy-officer' => 'Responsable Pédagogique',
            'finance-officer' => 'Responsable Financier',
            'hr-officer' => 'Responsable Ressources Humaines',
            'communication-clubs' => 'Agent Communication & Clubs',
            'library-manager' => 'Responsable Bibliothèque',
            'discipline-committee' => 'Conseil de Discipline',
        ];

        return $map[$role] ?? ucfirst(str_replace(['-', '_'], ' ', $role));
    }

    private function groupPermissions(): array
    {
        $groups = [
            'Notes & Délibérations' => [
                'grades.view' => 'Consulter les notes',
                'grades.edit' => 'Saisir / modifier les notes',
                'grades.validate' => 'Valider les notes & jurys',
                'pv.generate' => 'Générer les PVs Apogée',
                'pv.sign' => 'Signer les PVs officiels',
            ],
            'Scolarité & Inscriptions' => [
                'students.view' => 'Consulter les dossiers étudiants',
                'students.edit' => 'Créer / modifier des étudiants',
                'enrollments.manage' => 'Gérer les inscriptions & réinscriptions',
                'cards.issue' => 'Émettre les cartes étudiants/pro',
                'attestations.sign' => 'Valider & signer les attestations',
            ],
            'Communication, Clubs & Événements' => [
                'clubs.manage' => 'Gérer les clubs & bureaux',
                'clubs.events.validate' => 'Valider les demandes d’événements',
                'clubs.posters.validate' => 'Valider les affiches & charte graphique',
                'clubs.finance.manage' => 'Gérer les budgets & factures clubs',
                'clubs.archives.export' => 'Consulter & exporter les archives',
                'campus_tv.manage' => 'Piloter les écrans Campus TV',
            ],
            'Département & Cours' => [
                'textbooks.write' => 'Rédiger le cahier de textes',
                'textbooks.validate' => 'Valider les cahiers de textes',
                'substitutions.manage' => 'Gérer les remplacements',
                'schedules.manage' => 'Gérer les emplois du temps',
            ],
            'RH & Vacataires' => [
                'professors.manage' => 'Gérer le corps enseignant',
                'vacataires.manage' => 'Gérer les vacataires',
                'contracts.sign' => 'Signer les contrats & ordres de mission',
                'payroll.validate' => 'Valider les bordereaux de vacation',
            ],
            'Administration Système' => [
                'users.manage' => 'Gérer les comptes utilisateurs',
                'roles.manage' => 'Gérer les rôles & accès (RBAC)',
                'audit.view' => 'Consulter les journaux d’audit CNDP',
                'system.settings' => 'Modifier les paramètres système',
            ],
        ];

        $result = [];
        foreach ($groups as $category => $permMap) {
            $items = [];
            foreach ($permMap as $permName => $permLabel) {
                Permission::findOrCreate($permName, 'sanctum');
                $items[] = [
                    'name' => $permName,
                    'label' => $permLabel,
                ];
            }
            $result[] = [
                'category' => $category,
                'permissions' => $items,
            ];
        }

        return $result;
    }
}
