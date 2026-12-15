<?php

namespace Tests\Feature;

use App\Models\AuditLog;
use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Hash;
use Tests\TestCase;

class ProductionHardeningTest extends TestCase
{
    use DatabaseTransactions;

    public function test_public_and_auth_routes_render_successfully(): void
    {
        $this->get('/')->assertOk();
        $this->get('/docs')->assertOk();
        $this->get('/login')->assertOk();
        $this->get('/register')->assertOk();
        $this->get('/forgot-password')->assertOk();
    }

    public function test_task_run_validation_enforces_required_fields_options_and_strips_xss(): void
    {
        $owner = User::factory()->create();
        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Validation Test Project',
            'short_name' => 'val-test-' . uniqid(),
            'published' => true,
            'visibility' => 'public',
            'allow_anonymous_contributors' => true,
            'n_answers_default' => 3,
            'presenter_type' => 'react',
            'presenter_config' => [
                'template' => 'text_transcription',
                'schema' => [
                    ['key' => 'title', 'label' => 'Title', 'type' => 'text', 'required' => true],
                    ['key' => 'period', 'label' => 'Period', 'type' => 'select', 'options' => ['Bronze Age', 'Roman']],
                ],
            ],
        ]);
        $task = Task::create([
            'project_id' => $project->id,
            'info' => ['image_url' => 'https://example.org/img.jpg'],
            'n_answers' => 3,
            'state' => 'ongoing',
        ]);

        // Missing required field => 422
        $this->postJson('/api/v1/taskruns', [
            'project_id' => $project->id,
            'task_id' => $task->id,
            'info' => ['period' => 'Roman'],
        ])->assertStatus(422)->assertJsonValidationErrors(['title']);

        // Invalid select option => 422
        $this->postJson('/api/v1/taskruns', [
            'project_id' => $project->id,
            'task_id' => $task->id,
            'info' => ['title' => 'Axe', 'period' => 'Injected Option'],
        ])->assertStatus(422)->assertJsonValidationErrors(['period']);

        // Valid submission with XSS payload => 201 & <script> stripped
        $res = $this->postJson('/api/v1/taskruns', [
            'project_id' => $project->id,
            'task_id' => $task->id,
            'info' => ['title' => '<script>alert(1)</script>Bronze Palstave', 'period' => 'Bronze Age'],
        ])->assertCreated();

        $this->assertSame('alert(1)Bronze Palstave', $res->json('info.title'));
    }

    public function test_co_creators_can_manage_shared_project_while_strangers_cannot(): void
    {
        $owner = User::factory()->create();
        $coCreator = User::factory()->create();
        $stranger = User::factory()->create();

        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Shared Project',
            'short_name' => 'shared-' . uniqid(),
            'published' => true,
            'visibility' => 'public',
            'n_answers_default' => 3,
        ]);

        $this->actingAs($stranger)
            ->get("/projects/{$project->short_name}/manage")
            ->assertForbidden();

        $this->actingAs($owner)
            ->post("/projects/{$project->short_name}/collaborators", ['email' => $coCreator->email])
            ->assertRedirect();

        $this->actingAs($coCreator)
            ->get("/projects/{$project->short_name}/manage")
            ->assertOk();
    }

    public function test_admin_user_export_is_audited_and_blocked_for_non_admins(): void
    {
        $admin = User::factory()->create();
        $admin->forceFill(['is_admin' => true, 'role' => 'admin'])->save();

        $volunteer = User::factory()->create();

        $this->actingAs($volunteer)
            ->get('/admin/users/export/json')
            ->assertForbidden();

        $before = AuditLog::count();

        $this->actingAs($admin)
            ->get('/admin/users/export/json')
            ->assertOk()
            ->assertJsonStructure(['exported_at', 'exported_by', 'count', 'users']);

        $this->assertSame($before + 1, AuditLog::count());
        $log = AuditLog::latest('id')->first();
        $this->assertSame('users.export.json', $log->action);
        $this->assertSame($admin->id, $log->actor_id);
    }

    public function test_mfa_challenge_intercepts_login_and_admin_can_revoke_device(): void
    {
        $admin = User::factory()->create();
        $admin->forceFill(['is_admin' => true, 'role' => 'admin'])->save();

        $user = User::factory()->create([
            'password' => Hash::make('secret1234'),
        ]);
        $user->forceFill([
            'two_factor_secret' => Crypt::encryptString('JBSWY3DPEHPK3PXP'),
            'two_factor_recovery_codes' => Crypt::encryptString(json_encode(['ABCDE-12345'])),
            'two_factor_confirmed_at' => now(),
        ])->save();

        // Login redirects to MFA challenge
        $this->post('/login', [
            'email' => $user->email,
            'password' => 'secret1234',
        ])->assertRedirect(route('two-factor.login'));

        $this->assertGuest();

        // Recovery code completes login
        $this->post('/two-factor-challenge', [
            'recovery_code' => 'ABCDE-12345',
        ])->assertRedirect(route('dashboard'));

        $this->assertAuthenticatedAs($user);

        // Admin revokes MFA device
        $this->actingAs($admin)
            ->post("/admin/users/{$user->id}/revoke-mfa")
            ->assertRedirect();

        $user->refresh();
        $this->assertFalse($user->hasEnabledTwoFactorAuthentication());
    }
}
