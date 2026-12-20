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
        Schema::table('task_runs', function (Blueprint $table) {
            $table->boolean('is_calibration')->default(false)->after('timeout');
            $table->decimal('calibration_score', 5, 4)->nullable()->after('is_calibration');
            $table->jsonb('calibration_details')->nullable()->after('calibration_score');
            $table->index(['project_id', 'user_id', 'is_calibration']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('task_runs', function (Blueprint $table) {
            $table->dropIndex(['project_id', 'user_id', 'is_calibration']);
            $table->dropColumn(['is_calibration', 'calibration_score', 'calibration_details']);
        });
    }
};
