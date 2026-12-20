<?php
require __DIR__ . '/../vendor/autoload.php';
$app = require __DIR__ . '/../bootstrap/app.php';
$app->make(Illuminate\Contracts\Console\Kernel::class)->bootstrap();

use App\Models\User;

$roles = ['student', 'professor', 'vacataire', 'communication-clubs', 'scolarite', 'admin', 'director', 'super-admin', 'rh', 'finance'];
foreach ($roles as $r) {
    $users = User::role($r)
        ->select('id', 'name', 'email', 'is_active', 'two_factor_enabled', 'two_factor_confirmed_at')
        ->limit(5)
        ->get();
    echo "=== ROLE: $r (" . $users->count() . ") ===\n";
    foreach ($users as $u) {
        $tfa = ($u->two_factor_enabled || $u->two_factor_confirmed_at) ? '2FA' : 'NO-2FA';
        $act = $u->is_active ? 'ACTIVE' : 'INACTIVE';
        echo "  #{$u->id} {$u->email} [{$act}] [{$tfa}] ({$u->name})\n";
    }
}
