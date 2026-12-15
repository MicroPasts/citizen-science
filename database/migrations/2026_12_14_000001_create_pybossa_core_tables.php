<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('categories', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('short_name')->unique();
            $table->text('description')->nullable();
            $table->timestamps();
        });

        Schema::create('projects', function (Blueprint $table) {
            $table->id();
            $table->foreignId('owner_id')->constrained('users')->cascadeOnDelete();
            $table->foreignId('category_id')->nullable()->constrained('categories')->nullOnDelete();
            $table->string('name');
            $table->string('short_name')->unique();
            $table->text('description')->nullable();
            $table->longText('long_description')->nullable();
            $table->string('presenter_type')->default('react'); // 'react' | 'custom_html'
            $table->jsonb('presenter_config')->nullable();
            $table->string('theme')->default('default');
            $table->boolean('published')->default(false)->index();
            $table->boolean('allow_anonymous_contributors')->default(true);
            $table->unsignedInteger('n_answers_default')->default(30);
            $table->jsonb('info')->nullable();
            $table->timestamps();
        });

        Schema::create('tasks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->string('state', 32)->default('ongoing')->index(); // ongoing | completed
            $table->unsignedInteger('n_answers')->default(30);
            $table->unsignedInteger('quorum')->default(0);
            $table->double('priority_0')->default(0.0)->index();
            $table->unsignedInteger('calibration')->default(0);
            $table->jsonb('info')->nullable();
            $table->timestamps();

            $table->index(['project_id', 'state', 'priority_0']);
        });

        Schema::create('task_runs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->foreignId('task_id')->constrained('tasks')->cascadeOnDelete();
            $table->foreignId('user_id')->nullable()->constrained('users')->nullOnDelete();
            $table->string('user_ip', 64)->nullable()->index();
            $table->jsonb('info')->nullable();
            $table->timestamp('finish_time')->nullable();
            $table->timestamps();

            $table->index(['task_id', 'user_id']);
            $table->index(['project_id', 'user_id']);
        });

        Schema::create('results', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->foreignId('task_id')->constrained('tasks')->cascadeOnDelete();
            $table->jsonb('info')->nullable();
            $table->boolean('last_version')->default(true)->index();
            $table->timestamps();
        });

        Schema::create('webhooks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('project_id')->constrained('projects')->cascadeOnDelete();
            $table->string('url');
            $table->string('secret')->nullable();
            $table->jsonb('events')->nullable();
            $table->boolean('active')->default(true);
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('webhooks');
        Schema::dropIfExists('results');
        Schema::dropIfExists('task_runs');
        Schema::dropIfExists('tasks');
        Schema::dropIfExists('projects');
        Schema::dropIfExists('categories');
    }
};
