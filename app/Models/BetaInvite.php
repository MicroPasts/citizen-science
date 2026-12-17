<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Str;

class BetaInvite extends Model
{
    protected $fillable = [
        'code',
        'email',
        'max_uses',
        'uses_count',
        'expires_at',
        'revoked_at',
        'note',
        'created_by',
    ];

    protected function casts(): array
    {
        return [
            'max_uses' => 'integer',
            'uses_count' => 'integer',
            'expires_at' => 'datetime',
            'revoked_at' => 'datetime',
        ];
    }

    public function creator(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    public static function generateCode(): string
    {
        do {
            $code = strtoupper(Str::random(10));
        } while (self::where('code', $code)->exists());

        return $code;
    }

    public static function findValid(string $code, ?string $email = null): ?self
    {
        $normalized = strtoupper(trim($code));
        if ($normalized === '') {
            return null;
        }

        $invite = self::where('code', $normalized)->first();
        if (! $invite || ! $invite->isValid($email)) {
            return null;
        }

        return $invite;
    }

    public function isValid(?string $email = null): bool
    {
        if ($this->revoked_at !== null) {
            return false;
        }

        if ($this->expires_at !== null && $this->expires_at->isPast()) {
            return false;
        }

        if ($this->max_uses !== null && $this->uses_count >= $this->max_uses) {
            return false;
        }

        if ($this->email !== null && $email !== null) {
            return strcasecmp(trim($this->email), trim($email)) === 0;
        }

        return true;
    }

    public function consume(): void
    {
        $this->increment('uses_count');
    }
}
