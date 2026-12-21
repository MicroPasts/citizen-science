<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('site_content_translations', function (Blueprint $table) {
            $table->id();
            $table->string('key', 150);
            $table->string('locale', 16);
            $table->text('value');
            $table->foreignId('updated_by')->nullable()->constrained('users')->nullOnDelete();
            $table->timestamps();

            $table->unique(['key', 'locale']);
            $table->index(['locale', 'key']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('site_content_translations');
    }
};
