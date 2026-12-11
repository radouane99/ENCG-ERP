<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('dossier_withdrawals')) {
            Schema::create('dossier_withdrawals', function (Blueprint $table) {
                $table->id();
                $table->unsignedBigInteger('institution_id')->default(1)->index();
                $table->unsignedBigInteger('student_id')->index();
                $table->string('type', 32)->default('provisional'); // provisional | definitive
                $table->string('document_type', 64)->default('bac_original'); // bac_original | full_dossier | diploma | transcript
                $table->string('reason', 255);
                $table->string('cnie_number', 50)->nullable();
                $table->string('receipt_reference', 64)->unique();
                $table->date('withdrawn_at');
                $table->date('expected_return_at')->nullable();
                $table->date('returned_at')->nullable();
                $table->string('status', 32)->default('out')->index(); // out | returned | definitive
                $table->text('notes')->nullable();
                $table->unsignedBigInteger('processed_by')->nullable();
                $table->unsignedInteger('version')->default(1);
                $table->timestamps();

                $table->foreign('student_id')->references('id')->on('students')->cascadeOnDelete();
                $table->foreign('processed_by')->references('id')->on('users')->nullOnDelete();
            });
        }

        Schema::table('students', function (Blueprint $table) {
            if (! Schema::hasColumn('students', 'academic_email')) {
                $table->string('academic_email', 255)->nullable()->index();
            }
            if (! Schema::hasColumn('students', 'enote_decision')) {
                $table->string('enote_decision', 80)->nullable();
            }
            if (! Schema::hasColumn('students', 'first_enrollment_year')) {
                $table->string('first_enrollment_year', 20)->nullable();
            }
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('dossier_withdrawals');

        Schema::table('students', function (Blueprint $table) {
            foreach (['academic_email', 'enote_decision', 'first_enrollment_year'] as $col) {
                if (Schema::hasColumn('students', $col)) {
                    $table->dropColumn($col);
                }
            }
        });
    }
};
