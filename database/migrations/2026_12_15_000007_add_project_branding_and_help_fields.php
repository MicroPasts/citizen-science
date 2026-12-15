<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->string('logo_url', 2048)->nullable()->after('description');
            $table->string('website_url', 2048)->nullable()->after('logo_url');
            $table->string('attribution', 500)->nullable()->after('website_url');
            $table->text('goal_description')->nullable()->after('attribution');
            $table->jsonb('help_steps')->nullable()->after('goal_description');
        });
    }

    public function down(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->dropColumn(['logo_url', 'website_url', 'attribution', 'goal_description', 'help_steps']);
        });
    }
};
