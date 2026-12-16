<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (! Schema::hasTable('failed_login_attempts')) {
            Schema::create('failed_login_attempts', function (Blueprint $table) {
                $table->id();
                $table->string('identifier', 255)->index();
                $table->string('ip_address', 45)->index();
                $table->string('country_city', 120)->nullable();
                $table->string('user_agent', 512)->nullable();
                $table->timestamp('created_at')->useCurrent()->index();
            });
        }

        if (Schema::hasTable('site_visit_sessions') && ! Schema::hasColumn('site_visit_sessions', 'country_city')) {
            Schema::table('site_visit_sessions', function (Blueprint $table) {
                $table->string('country_city', 120)->nullable()->after('ip_address');
            });
        }
    }

    public function down(): void
    {
        Schema::dropIfExists('failed_login_attempts');
        if (Schema::hasTable('site_visit_sessions') && Schema::hasColumn('site_visit_sessions', 'country_city')) {
            Schema::table('site_visit_sessions', function (Blueprint $table) {
                $table->dropColumn('country_city');
            });
        }
    }
};
