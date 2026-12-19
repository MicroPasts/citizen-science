<?php

namespace Tests\Feature;

use App\Livewire\Pulse\ApiRequests as ApiRequestsCard;
use App\Models\User;
use App\Pulse\Recorders\ApiRequests;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\DB;
use Illuminate\Testing\TestResponse;
use Inertia\Testing\AssertableInertia as Assert;
use Laravel\Pulse\Facades\Pulse;
use Livewire\Livewire;
use Tests\TestCase;

class ApiMonitoringTest extends TestCase
{
    use DatabaseTransactions;

    public function test_default_authenticated_limit_and_separate_user_buckets(): void
    {
        $first = User::factory()->create(['is_active' => true]);
        $second = User::factory()->create(['is_active' => true]);
        $firstToken = $first->createToken('first')->plainTextToken;
        $secondToken = $second->createToken('second')->plainTextToken;

        for ($i = 0; $i < 120; $i++) {
            $this->requestWithToken($firstToken)->assertOk();
        }

        $this->requestWithToken($firstToken)->assertTooManyRequests()->assertHeader('Retry-After');
        $this->requestWithToken($secondToken)->assertOk();
    }

    public function test_custom_limit_is_shared_across_tokens_and_applies_across_routes(): void
    {
        $user = User::factory()->create(['is_active' => true, 'api_rate_limit_per_minute' => 2]);
        $firstToken = $user->createToken('first')->plainTextToken;
        $secondToken = $user->createToken('second')->plainTextToken;

        $this->requestWithToken($firstToken)->assertOk();
        $this->requestWithToken($secondToken, '/api/v1/lookups/geonames')->assertOk();
        $this->requestWithToken($firstToken)->assertTooManyRequests();
    }

    public function test_session_and_token_use_the_same_user_bucket(): void
    {
        $user = User::factory()->create(['is_active' => true, 'api_rate_limit_per_minute' => 1]);
        $token = $user->createToken('test')->plainTextToken;

        $this->actingAs($user)->getJson('/api/v1/templates')->assertOk();
        $this->flushSession();
        $this->requestWithToken($token)->assertTooManyRequests();
    }

    public function test_guests_have_separate_ip_buckets_with_a_60_request_default(): void
    {
        $this->withServerVariables(['REMOTE_ADDR' => '192.0.2.1']);
        for ($i = 0; $i < 60; $i++) {
            $this->getJson('/api/v1/templates')->assertOk();
        }
        $this->getJson('/api/v1/templates')->assertTooManyRequests();
        $this->withServerVariables(['REMOTE_ADDR' => '192.0.2.2'])->getJson('/api/v1/templates')->assertOk();
    }

    public function test_unauthenticated_requests_to_protected_routes_are_throttled(): void
    {
        for ($i = 0; $i < 60; $i++) {
            $this->postJson('/api/v1/projects/example/import/google')->assertUnauthorized();
        }

        $this->postJson('/api/v1/projects/example/import/google')->assertTooManyRequests();
    }

    public function test_existing_stricter_endpoint_limit_still_applies(): void
    {
        $user = User::factory()->create(['is_active' => true, 'api_rate_limit_per_minute' => 200]);
        $token = $user->createToken('test')->plainTextToken;

        for ($i = 0; $i < 60; $i++) {
            $this->requestWithToken($token, '/api/v1/lookups/geonames')->assertOk();
        }
        $this->requestWithToken($token, '/api/v1/lookups/geonames')->assertTooManyRequests();
        $this->requestWithToken($token)->assertOk();
    }

    public function test_only_admins_can_set_reset_or_validate_a_users_limit(): void
    {
        $admin = User::factory()->create(['role' => 'admin', 'is_active' => true]);
        $user = User::factory()->create(['is_active' => true]);
        $url = "/admin/users/{$user->id}/api-rate-limit";

        $this->actingAs($user)->patchJson($url, ['api_rate_limit_per_minute' => 10])->assertForbidden();
        $this->actingAs($admin)->patchJson($url, ['api_rate_limit_per_minute' => 10])->assertRedirect();
        $this->assertSame(10, $user->fresh()->api_rate_limit_per_minute);
        $this->get('/admin/users')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Users')
            ->where('users.data.0.id', $user->id)
            ->where('users.data.0.api_rate_limit_per_minute', 10));

        foreach ([0, 100001, 1.5, 'invalid'] as $invalid) {
            $this->patchJson($url, ['api_rate_limit_per_minute' => $invalid])
                ->assertUnprocessable()->assertJsonValidationErrors('api_rate_limit_per_minute');
        }
        $this->patchJson($url, [])->assertUnprocessable()->assertJsonValidationErrors('api_rate_limit_per_minute');
        $this->assertSame(10, $user->fresh()->api_rate_limit_per_minute);

        $this->patchJson($url, ['api_rate_limit_per_minute' => null])->assertRedirect();
        $this->assertNull($user->fresh()->api_rate_limit_per_minute);
    }

    public function test_pulse_aggregates_sanitized_routes_users_and_429_responses(): void
    {
        Pulse::handleExceptionsUsing(fn (\Throwable $exception) => throw $exception);
        Pulse::startRecording()->register([ApiRequests::class => true]);

        $user = User::factory()->create(['is_active' => true, 'api_rate_limit_per_minute' => 1]);
        $token = $user->createToken('test')->plainTextToken;
        $url = '/api/v1/projects/private-project-name?secret=private-query-value';
        $this->requestWithToken($token, $url)->assertNotFound();
        $this->requestWithToken($token, $url)->assertTooManyRequests();

        auth()->forgetGuards();
        $this->flushHeaders()->withServerVariables(['REMOTE_ADDR' => '192.0.2.99'])->getJson($url)->assertNotFound();
        $this->getJson($url)->assertNotFound();
        $this->call('PRIVATESECRET', '/api/v1/unknown-private-path')->assertNotFound();
        Pulse::ingest();

        $rows = DB::table('pulse_aggregates')->where('type', 'api_request')->where('period', 60)->get();
        $this->assertCount(4, $rows);
        $this->assertDatabaseMissing('pulse_entries', ['type' => 'api_request']);
        $records = $rows->map(fn ($row) => json_decode($row->key, true, flags: JSON_THROW_ON_ERROR));
        $this->assertTrue($records->contains(fn ($record) => $record['user'] === $user->id && $record['status'] === 429));
        $this->assertTrue($records->contains(fn ($record) => $record['user'] === null && $record['status'] === 404));
        $this->assertTrue($records->contains(fn ($record) => $record['route'] === 'unmatched' && $record['method'] === 'OTHER'));
        $guest = $rows->first(fn ($row) => ($key = json_decode($row->key, true, flags: JSON_THROW_ON_ERROR))['user'] === null && $key['route'] !== 'unmatched');
        $this->assertSame(2, (int) $guest->value);
        foreach ($records->where('route', '!=', 'unmatched') as $record) {
            $this->assertSame('/api/v1/projects/{project}', $record['route']);
            $this->assertSame('GET', $record['method']);
        }
        $encoded = $rows->toJson();
        $this->assertStringNotContainsString('private-project-name', $encoded);
        $this->assertStringNotContainsString('private-query-value', $encoded);
        $this->assertStringNotContainsString('192.0.2.99', $encoded);
        $this->assertStringNotContainsString('PRIVATESECRET', $encoded);
        $this->assertStringNotContainsString('unknown-private-path', $encoded);
        $this->assertStringNotContainsString($token, $encoded);

        $admin = User::factory()->create(['role' => 'admin', 'is_active' => true]);
        Livewire::actingAs($admin)->test(ApiRequestsCard::class)->assertSee('API Requests')->assertSee("User #{$user->id}")->assertSee('429');
    }

    public function test_pulse_dashboard_is_restricted_to_administrators(): void
    {
        $user = User::factory()->create(['role' => 'volunteer', 'is_active' => true]);
        $admin = User::factory()->create(['role' => 'admin', 'is_active' => true]);

        $this->actingAs($user)->get('/pulse')->assertForbidden();
        Livewire::actingAs($user)->test(ApiRequestsCard::class)->assertForbidden();
        $this->actingAs($admin)->get('/pulse')->assertOk();
    }

    public function test_api_usage_csv_requires_an_administrator_and_a_valid_period(): void
    {
        $url = '/admin/api-usage/export';
        $user = User::factory()->create(['role' => 'volunteer', 'is_active' => true]);
        $admin = User::factory()->create(['role' => 'admin', 'is_active' => true]);

        $this->get("{$url}?period=1_hour")->assertRedirect('/login');
        $this->actingAs($user)->get("{$url}?period=1_hour")->assertForbidden();
        $this->actingAs($admin)->getJson($url)->assertUnprocessable()->assertJsonValidationErrors('period');
        $this->getJson("{$url}?period=invalid")->assertUnprocessable()->assertJsonValidationErrors('period');
        $this->assertSame("user_id,method,route,status,count\n", $this->get("{$url}?period=1_hour")->assertOk()->streamedContent());
    }

    public function test_api_usage_csv_exports_all_groups_for_the_selected_period(): void
    {
        $this->freezeTime();
        Pulse::handleExceptionsUsing(fn (\Throwable $exception) => throw $exception);
        Pulse::startRecording();
        $admin = User::factory()->create(['role' => 'admin', 'is_active' => true]);
        $key = ['user' => $admin->id, 'method' => 'GET', 'route' => '/api/v1/projects/{project}', 'status' => 429];
        Pulse::record('api_request', json_encode($key, JSON_THROW_ON_ERROR))->count()->onlyBuckets();
        Pulse::record('api_request', json_encode($key, JSON_THROW_ON_ERROR), timestamp: now()->subHours(2))->count()->onlyBuckets();
        Pulse::record('api_request', json_encode(['user' => null, 'method' => 'GET', 'route' => '/api/v1/templates', 'status' => 200], JSON_THROW_ON_ERROR))->count()->onlyBuckets();

        for ($i = 0; $i < 101; $i++) {
            Pulse::record('api_request', json_encode(['user' => null, 'method' => 'GET', 'route' => "/api/v1/example-{$i}", 'status' => 200], JSON_THROW_ON_ERROR))->count()->onlyBuckets();
        }
        Pulse::ingest();

        $response = $this->actingAs($admin)->get('/admin/api-usage/export?period=1_hour')
            ->assertOk()->assertDownload('api-usage-1_hour.csv')->assertHeader('Cache-Control', 'no-store, private');
        $lines = explode("\n", trim($response->streamedContent()));
        $rows = array_map(fn ($line) => str_getcsv($line, ',', '"', ''), $lines);
        $this->assertCount(104, $rows);
        $this->assertSame(['user_id', 'method', 'route', 'status', 'count'], $rows[0]);
        $this->assertContains([(string) $admin->id, 'GET', '/api/v1/projects/{project}', '429', '1'], $rows);
        $this->assertContains(['', 'GET', '/api/v1/templates', '200', '1'], $rows);

        foreach (['6_hours', '24_hours', '7_days'] as $period) {
            $content = $this->get("/admin/api-usage/export?period={$period}")->assertOk()->streamedContent();
            $periodRows = array_map(fn ($line) => str_getcsv($line, ',', '"', ''), explode("\n", trim($content)));
            $this->assertContains([(string) $admin->id, 'GET', '/api/v1/projects/{project}', '429', '2'], $periodRows);
        }

        Livewire::actingAs($admin)->test(ApiRequestsCard::class)
            ->set('period', '6_hours')
            ->assertSee('period=6_hours', false);
    }

    private function requestWithToken(string $token, string $url = '/api/v1/templates'): TestResponse
    {
        auth()->forgetGuards();

        return $this->withToken($token)->getJson($url);
    }
}
