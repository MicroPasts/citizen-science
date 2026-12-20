<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::create('task_calibrations', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->foreignId('task_id')->unique()->constrained('tasks')->cascadeOnDelete();
            $table->boolean('is_honeypot')->default(false);
            $table->jsonb('gold_payload')->nullable();
            $table->string('scorer_type', 32)->nullable();
            $table->jsonb('scorer_config')->nullable();
            $table->string('presenter_version')->nullable();
            $table->string('schema_hash', 64)->nullable();
            $table->string('mode', 16)->default('ongoing');
            $table->timestamps();

            $table->index(['project_id', 'is_honeypot']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('task_calibrations');
    }
};
