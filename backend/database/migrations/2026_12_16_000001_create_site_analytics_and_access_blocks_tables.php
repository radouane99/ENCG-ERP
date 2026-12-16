<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('site_visit_sessions')) {
            Schema::create('site_visit_sessions', function (Blueprint $table) {
                $table->id();
                $table->string('session_key', 64)->unique();
                $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
                $table->string('ip_address', 45)->index();
                $table->string('user_agent', 512)->nullable();
                $table->string('browser_os', 120)->nullable();
                $table->string('device_type', 32)->default('desktop')->index();
                $table->string('current_path', 255)->default('/')->index();
                $table->string('last_page_title', 255)->nullable();
                $table->unsignedInteger('page_views')->default(1);
                $table->unsignedInteger('duration_seconds')->default(0);
                $table->timestamp('started_at')->index();
                $table->timestamp('last_seen_at')->index();
                $table->timestamps();
            });
        }

        if (! Schema::hasTable('blocked_ips')) {
            Schema::create('blocked_ips', function (Blueprint $table) {
                $table->id();
                $table->string('ip_address', 45)->unique();
                $table->string('reason', 500)->default('Accès bloqué par l’administration. Veuillez contacter l’administration de l’ENCG Fès.');
                $table->foreignId('blocked_by')->nullable()->constrained('users')->nullOnDelete();
                $table->timestamp('expires_at')->nullable();
                $table->timestamps();
            });
        }

        if (Schema::hasTable('users') && ! Schema::hasColumn('users', 'suspension_reason')) {
            Schema::table('users', function (Blueprint $table) {
                $table->string('suspension_reason', 500)->nullable();
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('site_visit_sessions');
        Schema::dropIfExists('blocked_ips');
        if (Schema::hasTable('users') && Schema::hasColumn('users', 'suspension_reason')) {
            Schema::table('users', function (Blueprint $table) {
                $table->dropColumn('suspension_reason');
            });
        }
    }
};
