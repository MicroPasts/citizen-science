<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->text('announcement_message')->nullable()->after('goal_description');
            $table->string('announcement_level', 16)->default('info')->after('announcement_message');
        });
    }

    public function down(): void
    {
        Schema::table('projects', function (Blueprint $table) {
            $table->dropColumn(['announcement_message', 'announcement_level']);
        });
    }
};
