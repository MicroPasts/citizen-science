<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('badges', function (Blueprint $table) {
            $table->string('rule_type', 32)->default('contributions');
            $table->string('template_category', 100)->nullable();
            $table->json('template_slugs')->nullable();
        });

        Schema::table('task_runs', function (Blueprint $table) {
            $table->string('template_slug', 100)->nullable();
            $table->string('template_category', 100)->nullable();
            $table->index(['user_id', 'template_slug']);
        });
    }

    public function down(): void
    {
        Schema::table('task_runs', function (Blueprint $table) {
            $table->dropIndex(['user_id', 'template_slug']);
            $table->dropColumn(['template_slug', 'template_category']);
        });

        Schema::table('badges', function (Blueprint $table) {
            $table->dropColumn(['rule_type', 'template_category', 'template_slugs']);
        });
    }
};
