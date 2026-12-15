<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        if (DB::getDriverName() === 'pgsql') {
            DB::statement('CREATE EXTENSION IF NOT EXISTS postgis');
        }

        Schema::create('project_stages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->string('slug', 100);
            $table->string('name');
            $table->unsignedSmallInteger('position')->default(1);
            $table->string('presenter_type', 64)->default('react');
            $table->jsonb('presenter_config')->nullable();
            $table->jsonb('consensus_config')->nullable();
            $table->jsonb('info_schema')->nullable();
            $table->boolean('enabled')->default(true);
            $table->timestamps();

            $table->unique(['project_id', 'slug']);
            $table->index(['project_id', 'position']);
        });

        Schema::table('projects', function (Blueprint $table) {
            $table->string('license', 64)->default('CC-BY-4.0')->after('published');
            $table->jsonb('info_schema')->nullable()->after('presenter_config');
            $table->jsonb('source_config')->nullable()->after('info_schema');
            $table->jsonb('legacy_source')->nullable()->after('source_config');
        });

        Schema::table('tasks', function (Blueprint $table) {
            $table->foreignId('stage_id')->nullable()->after('project_id')->constrained('project_stages')->nullOnDelete();
            $table->unsignedInteger('timeout_seconds')->default(1800)->after('calibration');
            $table->timestamp('claimed_until')->nullable()->after('timeout_seconds')->index();
            $table->string('source_uri', 2048)->nullable()->after('claimed_until');
            $table->string('license', 64)->nullable()->after('source_uri');
            $table->magellanGeometry('geom', 4326)->nullable()->after('info');

            $table->spatialIndex('geom');
        });

        Schema::table('task_runs', function (Blueprint $table) {
            $table->foreignId('stage_id')->nullable()->after('project_id')->constrained('project_stages')->nullOnDelete();
            $table->boolean('calibration')->default(false)->after('user_ip');
            $table->boolean('timeout')->default(false)->after('calibration');
            $table->magellanGeometry('geom', 4326)->nullable()->after('info');

            $table->spatialIndex('geom');
        });

        Schema::create('annotations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->foreignId('stage_id')->nullable()->constrained('project_stages')->nullOnDelete();
            $table->foreignId('task_id')->constrained('tasks')->cascadeOnDelete();
            $table->foreignId('task_run_id')->nullable()->constrained('task_runs')->cascadeOnDelete();
            $table->foreignId('result_id')->nullable()->constrained('results')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('annotation_type', 48)->default('w3c_2d')->index(); // w3c_2d | w3c_3d | georeference_gcp | linked_art | paradata
            $table->string('target_uri', 2048)->nullable();
            $table->jsonb('body')->nullable();
            $table->jsonb('target')->nullable();
            $table->magellanGeometry('geom', 4326)->nullable();
            $table->boolean('is_consensus')->default(false)->index();
            $table->timestamps();

            $table->index(['project_id', 'annotation_type', 'is_consensus']);
            $table->spatialIndex('geom');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('annotations');

        Schema::table('task_runs', function (Blueprint $table) {
            $table->dropSpatialIndex(['geom']);
            $table->dropConstrainedForeignId('stage_id');
            $table->dropColumn(['calibration', 'timeout', 'geom']);
        });

        Schema::table('tasks', function (Blueprint $table) {
            $table->dropSpatialIndex(['geom']);
            $table->dropConstrainedForeignId('stage_id');
            $table->dropColumn(['timeout_seconds', 'claimed_until', 'source_uri', 'license', 'geom']);
        });

        Schema::table('projects', function (Blueprint $table) {
            $table->dropColumn(['license', 'info_schema', 'source_config', 'legacy_source']);
        });

        Schema::dropIfExists('project_stages');
    }
};
