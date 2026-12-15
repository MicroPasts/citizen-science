<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class BadgeAssertion extends Model
{
    protected $fillable = [
        'uuid',
        'badge_id',
        'user_id',
        'project_id',
        'evidence_url',
        'issued_at',
    ];

    protected function casts(): array
    {
        return [
            'issued_at' => 'datetime',
        ];
    }

    public function badge(): BelongsTo
    {
        return $this->belongsTo(Badge::class);
    }

    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    public function project(): BelongsTo
    {
        return $this->belongsTo(Project::class);
    }

    /**
     * Open Badges v2 Verifiable Assertion JSON-LD (privacy-preserving SHA-256 recipient hash).
     *
     * @return array<string, mixed>
     */
    public function toOpenBadgeAssertion(): array
    {
        $salt = 'micropasts-obv2';
        $hashedEmail = 'sha256$'.hash('sha256', strtolower($this->user->email).$salt);

        return [
            '@context' => 'https://w3id.org/openbadges/v2',
            'type' => 'Assertion',
            'id' => url("/api/v1/openbadges/assertions/{$this->uuid}.json"),
            'recipient' => [
                'type' => 'email',
                'hashed' => true,
                'salt' => $salt,
                'identity' => $hashedEmail,
            ],
            'badge' => url("/api/v1/openbadges/badges/{$this->badge->slug}.json"),
            'issuedOn' => $this->issued_at->toIso8601String(),
            'verification' => [
                'type' => 'HostedBadge',
            ],
            'evidence' => $this->evidence_url,
        ];
    }
}
