<?php

namespace Tests\Feature;

use Tests\TestCase;

class HealthAndRequestIdTest extends TestCase
{
    public function test_health_ready_returns_ok_and_checks(): void
    {
        $response = $this->getJson('/health/ready');

        $response->assertStatus(200)
            ->assertJsonStructure([
                'status',
                'checks' => ['database', 'cache'],
                'timestamp',
            ])
            ->assertJsonPath('status', 'ok')
            ->assertJsonPath('checks.database', 'ok')
            ->assertJsonPath('checks.cache', 'ok');
    }

    public function test_request_id_header_is_generated_and_preserved(): void
    {
        $generated = $this->getJson('/health/ready');
        $generated->assertHeader('X-Request-Id');
        $this->assertNotEmpty($generated->headers->get('X-Request-Id'));

        $customId = 'req-trace-12345678';
        $preserved = $this->withHeaders(['X-Request-Id' => $customId])
            ->getJson('/health/ready');
        $preserved->assertHeader('X-Request-Id', $customId);
    }
}
