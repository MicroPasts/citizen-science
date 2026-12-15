<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->text('two_factor_secret')->nullable()->after('password');
            $table->text('two_factor_recovery_codes')->nullable()->after('two_factor_secret');
            $table->timestamp('two_factor_confirmed_at')->nullable()->after('two_factor_recovery_codes');
            $table->string('oauth_provider', 32)->nullable()->after('two_factor_confirmed_at');
            $table->string('oauth_provider_id', 191)->nullable()->after('oauth_provider');
            $table->string('avatar_url', 512)->nullable()->after('oauth_provider_id');
            $table->index(['oauth_provider', 'oauth_provider_id']);
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropIndex(['oauth_provider', 'oauth_provider_id']);
            $table->dropColumn([
                'two_factor_secret',
                'two_factor_recovery_codes',
                'two_factor_confirmed_at',
                'oauth_provider',
                'oauth_provider_id',
                'avatar_url',
            ]);
        });
    }
};
