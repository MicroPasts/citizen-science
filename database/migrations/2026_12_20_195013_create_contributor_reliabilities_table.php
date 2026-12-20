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
        Schema::create('contributor_reliabilities', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->string('template_category', 100)->default('__all__');
            $table->decimal('score', 8, 7)->default(0.5);
            $table->unsignedInteger('sample_count')->default(0);
            $table->timestamps();

            $table->unique(['project_id', 'user_id', 'template_category'], 'contributor_reliability_unique');
            $table->index(['project_id', 'score']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('contributor_reliabilities');
    }
};
