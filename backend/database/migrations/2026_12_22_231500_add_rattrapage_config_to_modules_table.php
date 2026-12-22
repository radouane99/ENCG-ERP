<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('modules', function (Blueprint $table) {
            if (! Schema::hasColumn('modules', 'rattrapage_cap')) {
                $table->decimal('rattrapage_cap', 4, 2)->default(12.00)->after('coefficient');
            }
            if (! Schema::hasColumn('modules', 'rattrapage_includes_cc')) {
                $table->boolean('rattrapage_includes_cc')->default(true)->after('rattrapage_cap');
            }
        });
    }

    public function down(): void
    {
        Schema::table('modules', function (Blueprint $table) {
            if (Schema::hasColumn('modules', 'rattrapage_includes_cc')) {
                $table->dropColumn('rattrapage_includes_cc');
            }
            if (Schema::hasColumn('modules', 'rattrapage_cap')) {
                $table->dropColumn('rattrapage_cap');
            }
        });
    }
};
