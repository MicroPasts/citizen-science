<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (! Schema::hasColumn('users', 'locale')) {
                $table->string('locale', 12)->default('en')->after('email');
            }
        });

        Schema::table('projects', function (Blueprint $table) {
            if (! Schema::hasColumn('projects', 'default_locale')) {
                $table->string('default_locale', 12)->default('en')->after('theme');
            }
            if (! Schema::hasColumn('projects', 'translations')) {
                $table->json('translations')->nullable()->after('default_locale');
            }
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            if (Schema::hasColumn('users', 'locale')) {
                $table->dropColumn('locale');
            }
        });

        Schema::table('projects', function (Blueprint $table) {
            $columns = array_filter(
                ['default_locale', 'translations'],
                fn (string $col) => Schema::hasColumn('projects', $col)
            );
            if ($columns !== []) {
                $table->dropColumn($columns);
            }
        });
    }
};
