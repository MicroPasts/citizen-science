<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('leaderboard_opt_in')->default(false)->after('email');
        });

        Schema::create('badges', function (Blueprint $table) {
            $table->id();
            $table->string('slug', 100)->unique();
            $table->string('name');
            $table->text('description');
            $table->text('criteria');
            $table->unsignedInteger('threshold_runs')->default(1);
            $table->string('icon', 32)->default('🏅');
            $table->string('issuer_name')->default('MicroPasts');
            $table->string('issuer_url')->default('https://micropasts.org');
            $table->timestamps();
        });

        Schema::create('badge_assertions', function (Blueprint $table) {
            $table->id();
            $table->uuid('uuid')->unique();
            $table->foreignId('badge_id')->constrained('badges')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('project_id')->nullable()->constrained('projects')->nullOnDelete();
            $table->string('evidence_url', 2048)->nullable();
            $table->timestamp('issued_at');
            $table->timestamps();

            $table->unique(['badge_id', 'user_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('badge_assertions');
        Schema::dropIfExists('badges');
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('leaderboard_opt_in');
        });
    }
};
