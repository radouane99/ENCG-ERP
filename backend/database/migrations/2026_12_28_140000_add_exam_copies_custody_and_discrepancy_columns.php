<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('exams', function (Blueprint $table) {
            if (! Schema::hasColumn('exams', 'copies_collected')) {
                $table->unsignedInteger('copies_collected')->nullable();
            }
            if (! Schema::hasColumn('exams', 'copies_discrepancy_reason')) {
                $table->text('copies_discrepancy_reason')->nullable();
            }
            if (! Schema::hasColumn('exams', 'custody_status')) {
                $table->string('custody_status', 40)->default('in_room');
            }
            if (! Schema::hasColumn('exams', 'custody_log')) {
                $table->json('custody_log')->nullable();
            }
        });
    }

    public function down(): void
    {
        Schema::table('exams', function (Blueprint $table) {
            $drops = [];
            foreach (['copies_collected', 'copies_discrepancy_reason', 'custody_status', 'custody_log'] as $col) {
                if (Schema::hasColumn('exams', $col)) {
                    $drops[] = $col;
                }
            }
            if (! empty($drops)) {
                $table->dropColumn($drops);
            }
        });
    }
};
