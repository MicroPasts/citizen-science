<?php

namespace Tests\Feature;

use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class IdempotencyKeyTest extends TestCase
{
    use RefreshDatabase;

    public function test_duplicate_post_with_same_idempotency_key_is_replayed(): void
    {
        $headers = ['Idempotency-Key' => 'req-abc-123'];

        $first = $this->postJson('/api/v1/taskruns', [], $headers);
        $second = $this->postJson('/api/v1/taskruns', [], $headers);

        $this->assertFalse($first->headers->has('X-Idempotency-Replayed'));
        $this->assertSame('true', $second->headers->get('X-Idempotency-Replayed'));
        $this->assertSame($first->getStatusCode(), $second->getStatusCode());
        $this->assertSame($first->getContent(), $second->getContent());
    }
}
