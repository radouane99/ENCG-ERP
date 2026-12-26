<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('rooms') && ! Schema::hasColumn('rooms', 'exam_capacity')) {
            Schema::table('rooms', function (Blueprint $table) {
                $table->unsignedInteger('exam_capacity')->nullable()->after('capacity');
            });
        }
    }

    public function down(): void
    {
        if (Schema::hasTable('rooms') && Schema::hasColumn('rooms', 'exam_capacity')) {
            Schema::table('rooms', function (Blueprint $table) {
                $table->dropColumn('exam_capacity');
            });
        }
    }
};
