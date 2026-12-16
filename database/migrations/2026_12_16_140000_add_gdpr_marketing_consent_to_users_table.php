<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->boolean('marketing_opt_in')->default(false)->after('leaderboard_opt_in');
            $table->timestamp('marketing_opt_in_at')->nullable()->after('marketing_opt_in');
            $table->string('marketing_opt_in_ip', 45)->nullable()->after('marketing_opt_in_at');
            $table->string('marketing_opt_in_source', 64)->nullable()->after('marketing_opt_in_ip');
            $table->text('marketing_consent_text')->nullable()->after('marketing_opt_in_source');
            $table->timestamp('marketing_unsubscribed_at')->nullable()->after('marketing_consent_text');
        });
    }

    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn([
                'marketing_opt_in',
                'marketing_opt_in_at',
                'marketing_opt_in_ip',
                'marketing_opt_in_source',
                'marketing_consent_text',
                'marketing_unsubscribed_at',
            ]);
        });
    }
};
