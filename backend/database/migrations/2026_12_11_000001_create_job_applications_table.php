<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (Schema::hasTable('job_applications')) {
            return;
        }

        Schema::create('job_applications', function (Blueprint $table) {
            $table->id();
            $table->foreignId('job_offer_id')->constrained('job_offers')->cascadeOnDelete();
            $table->foreignId('student_id')->constrained('students')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->text('cover_note')->nullable();
            $table->string('status', 40)->default('submitted');
            $table->timestamps();

            $table->unique(['job_offer_id', 'student_id'], 'job_applications_offer_student_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('job_applications');
    }
};
