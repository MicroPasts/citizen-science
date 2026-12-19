<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('tasks', function (Blueprint $table) {
            $table->string('legacy_source_id')->nullable();
            $table->unique(['project_id', 'legacy_source_id']);
        });

        Schema::table('task_runs', function (Blueprint $table) {
            $table->string('legacy_source_id')->nullable();
            $table->unique(['project_id', 'legacy_source_id']);
        });
    }

    public function down(): void
    {
        Schema::table('task_runs', function (Blueprint $table) {
            $table->dropUnique(['project_id', 'legacy_source_id']);
            $table->dropColumn('legacy_source_id');
        });

        Schema::table('tasks', function (Blueprint $table) {
            $table->dropUnique(['project_id', 'legacy_source_id']);
            $table->dropColumn('legacy_source_id');
        });
    }
};
