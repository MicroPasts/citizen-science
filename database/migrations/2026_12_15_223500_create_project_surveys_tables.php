<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('project_surveys', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->unique()->constrained()->cascadeOnDelete();
            $table->boolean('enabled')->default(false);
            $table->string('title')->default('Volunteer Feedback Survey');
            $table->text('intro_text')->nullable();
            $table->json('milestones')->nullable();
            $table->json('questions')->nullable();
            $table->timestamps();
        });

        Schema::create('project_survey_responses', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained()->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $table->string('session_hash', 64)->nullable();
            $table->unsignedInteger('milestone');
            $table->boolean('opted_out')->default(false);
            $table->json('answers')->nullable();
            $table->timestamp('created_at')->useCurrent();

            $table->index(['project_id', 'user_id', 'milestone']);
            $table->index(['project_id', 'session_hash', 'milestone']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('project_survey_responses');
        Schema::dropIfExists('project_surveys');
    }
};
