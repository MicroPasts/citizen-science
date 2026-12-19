<?php

namespace Tests\Feature;

use App\Jobs\ImportTasksFromCsv;
use App\Jobs\ImportTasksFromGoogle;
use App\Jobs\ImportTasksFromJson;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Bus;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class ApiTokenTest extends TestCase
{
    use DatabaseTransactions;

    public function test_user_can_create_a_token_shown_once_and_expiring_in_90_days(): void
    {
        $this->freezeTime();
        $user = User::factory()->create(['is_active' => true]);

        $response = $this->actingAs($user)->postJson('/settings/api-tokens', ['name' => 'Postman'])
            ->assertCreated()
            ->assertHeader('Cache-Control', 'no-store, private')
            ->assertJsonPath('name', 'Postman');

        $token = $user->tokens()->sole();
        $this->assertSame(now()->addDays(90)->toDateTimeString(), $token->expires_at->toDateTimeString());
        $this->assertSame(hash('sha256', explode('|', $response->json('token'), 2)[1]), $token->token);
        $this->get('/settings/security')
            ->assertOk()
            ->assertDontSee($response->json('token'))
            ->assertInertia(fn (Assert $page) => $page->component('Settings/Security')
                ->where('apiTokens.0.name', 'Postman')
                ->missing('apiTokens.0.token'));
    }

    public function test_token_creation_requires_an_authenticated_user_and_a_name(): void
    {
        $this->postJson('/settings/api-tokens', ['name' => 'Postman'])->assertUnauthorized();

        $user = User::factory()->create(['is_active' => true]);
        $this->actingAs($user)->postJson('/settings/api-tokens', [])->assertUnprocessable()
            ->assertJsonValidationErrors(['name']);
        $this->assertSame(0, $user->tokens()->count());
    }

    public function test_users_cannot_revoke_another_users_token(): void
    {
        $owner = User::factory()->create();
        $other = User::factory()->create();
        $token = $owner->createToken('Owner', ['*'], now()->addDays(90))->accessToken;

        $this->actingAs($other)->deleteJson("/settings/api-tokens/{$token->id}")->assertNotFound();

        $this->assertModelExists($token);
    }

    public function test_revoked_token_cannot_authenticate(): void
    {
        $owner = User::factory()->create();
        $project = $this->projectFor($owner);
        $token = $owner->createToken('Postman', ['*'], now()->addDays(90));
        $id = $token->accessToken->id;

        $this->actingAs($owner)->deleteJson("/settings/api-tokens/{$id}")->assertNoContent();
        $this->assertDatabaseMissing('personal_access_tokens', ['id' => $id]);
        auth()->forgetGuards();
        $this->flushSession();
        $this->withToken($token->plainTextToken)
            ->postJson("/api/v1/projects/{$project->short_name}/import/google", [])
            ->assertUnauthorized();
    }

    public function test_expired_token_cannot_authenticate(): void
    {
        $owner = User::factory()->create();
        $project = $this->projectFor($owner);
        $token = $owner->createToken('Expired', ['*'], now()->subSecond());

        $this->withToken($token->plainTextToken)
            ->postJson("/api/v1/projects/{$project->short_name}/import/google", [])
            ->assertUnauthorized();
    }

    public function test_suspended_users_cannot_create_or_use_tokens(): void
    {
        $owner = User::factory()->create(['is_active' => false]);
        $project = $this->projectFor($owner);
        $token = $owner->createToken('Suspended', ['*'], now()->addDays(90));

        $this->withToken($token->plainTextToken)
            ->postJson("/api/v1/projects/{$project->short_name}/import/google", [])
            ->assertUnauthorized();
        $this->actingAs($owner)->postJson('/settings/api-tokens', ['name' => 'New'])->assertForbidden();
        $this->assertSame(1, $owner->tokens()->count());
    }

    public function test_import_requires_authentication(): void
    {
        $project = $this->projectFor(User::factory()->create());

        $this->postJson("/api/v1/projects/{$project->short_name}/import/google", [])->assertUnauthorized();
    }

    #[DataProvider('fileImportTypes')]
    public function test_project_owner_can_queue_file_imports(string $type, string $filename, string $contents, string $jobClass): void
    {
        Storage::fake('local');
        $owner = User::factory()->create();
        $project = $this->projectFor($owner);
        $token = $owner->createToken('Integration', ['*'], now()->addDays(90));
        Bus::fake();

        $this->withToken($token->plainTextToken)->post("/api/v1/projects/{$project->short_name}/import/{$type}", [
            'file' => UploadedFile::fake()->createWithContent($filename, $contents),
            'n_answers' => 2,
        ], ['Accept' => 'application/json'])->assertAccepted();

        Bus::assertDispatched($jobClass);
    }

    public static function fileImportTypes(): array
    {
        return [
            ['csv', 'tasks.csv', "title\nExample\n", ImportTasksFromCsv::class],
            ['json', 'tasks.json', '[{"title":"Example"}]', ImportTasksFromJson::class],
        ];
    }

    #[DataProvider('projectManagers')]
    public function test_project_managers_can_queue_imports_with_bearer_tokens(string $role): void
    {
        Bus::fake();
        $owner = User::factory()->create();
        $project = $this->projectFor($owner);
        $user = match ($role) {
            'owner' => $owner,
            'admin' => User::factory()->create(['role' => 'admin']),
            'collaborator' => User::factory()->create(),
        };
        if ($role === 'collaborator') {
            $project->collaborators()->attach($user->id, ['role' => 'co_creator']);
        }
        $token = $user->createToken('Integration', ['*'], now()->addDays(90));

        $this->withToken($token->plainTextToken)
            ->postJson("/api/v1/projects/{$project->short_name}/import/google", [
                'source_type' => 'sheet',
                'document_id' => 'example-sheet',
            ])->assertAccepted()->assertJsonPath('status', 'queued');

        Bus::assertDispatched(ImportTasksFromGoogle::class, fn (ImportTasksFromGoogle $job): bool => $job->projectId === $project->id);
    }

    public static function projectManagers(): array
    {
        return [['owner'], ['collaborator'], ['admin']];
    }

    #[DataProvider('importTypes')]
    public function test_import_endpoints_reject_non_managers(string $type): void
    {
        $project = $this->projectFor(User::factory()->create());
        $stranger = User::factory()->create();
        $token = $stranger->createToken('Integration', ['*'], now()->addDays(90));
        Bus::fake();

        $this->withToken($token->plainTextToken)
            ->postJson("/api/v1/projects/{$project->short_name}/import/{$type}", [])
            ->assertForbidden();

        Bus::assertNothingDispatched();
    }

    public static function importTypes(): array
    {
        return [['csv'], ['json'], ['google']];
    }

    public function test_authenticated_browser_session_can_queue_an_import(): void
    {
        Bus::fake();
        $owner = User::factory()->create();
        $project = $this->projectFor($owner);

        $this->actingAs($owner)->postJson("/api/v1/projects/{$project->short_name}/import/google", [
            'source_type' => 'doc',
            'document_id' => 'example-doc',
        ])->assertAccepted();

        Bus::assertDispatched(ImportTasksFromGoogle::class);
    }

    private function projectFor(User $owner): Project
    {
        return Project::create([
            'owner_id' => $owner->id,
            'name' => 'API test project',
            'short_name' => 'api-test-'.$owner->id,
            'published' => true,
            'visibility' => 'public',
            'n_answers_default' => 3,
        ]);
    }
}
