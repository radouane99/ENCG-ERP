<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('student_documents')) {
            return;
        }

        Schema::table('student_documents', function (Blueprint $table) {
            if (! Schema::hasColumn('student_documents', 'verified_by')) {
                $table->foreignId('verified_by')->nullable()->constrained('users')->nullOnDelete();
            }
            if (! Schema::hasColumn('student_documents', 'verified_at')) {
                $table->timestamp('verified_at')->nullable();
            }
            if (! Schema::hasColumn('student_documents', 'rejection_reason')) {
                $table->text('rejection_reason')->nullable();
            }
        });
    }

    public function down(): void
    {
        if (! Schema::hasTable('student_documents')) {
            return;
        }

        Schema::table('student_documents', function (Blueprint $table) {
            if (Schema::hasColumn('student_documents', 'verified_by')) {
                $table->dropConstrainedForeignId('verified_by');
            }
            if (Schema::hasColumn('student_documents', 'verified_at')) {
                $table->dropColumn('verified_at');
            }
            if (Schema::hasColumn('student_documents', 'rejection_reason')) {
                $table->dropColumn('rejection_reason');
            }
        });
    }
};
