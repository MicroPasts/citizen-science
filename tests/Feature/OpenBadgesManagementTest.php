<?php

namespace Tests\Feature;

use App\Models\Badge;
use App\Models\Project;
use App\Models\Task;
use App\Models\TaskRun;
use App\Models\User;
use App\Notifications\BadgeAwardedNotification;
use App\Services\OpenBadgesService;
use App\Services\TaskScheduler;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class OpenBadgesManagementTest extends TestCase
{
    use DatabaseTransactions;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
    }

    public function test_badge_catalogue_shows_only_the_current_users_awards(): void
    {
        $badge = $this->badge();
        $user = User::factory()->create();
        $other = User::factory()->create();
        $service = app(OpenBadgesService::class);
        $mine = $service->awardBadge($user, $badge);
        $theirs = $service->awardBadge($other, $badge);

        $this->actingAs($user)->get('/badges')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('Badges')
            ->has('badges', 1)
            ->has('earned', 1)
            ->where('earned.0.uuid', $mine->uuid)
        )->assertDontSee($theirs->uuid);
    }

    public function test_guest_can_see_catalogue_without_awards(): void
    {
        $badge = $this->badge();
        $assertion = app(OpenBadgesService::class)->awardBadge(User::factory()->create(), $badge);

        $this->get('/badges')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('Badges')
            ->has('badges', 1)
            ->has('earned', 0)
        )->assertDontSee($assertion->uuid);
    }

    public function test_only_administrators_can_manage_badges(): void
    {
        $badge = $this->badge();
        $this->get('/admin/badges')->assertRedirect('/login');
        $this->post('/admin/badges', [])->assertRedirect('/login');
        $this->post('/admin/badges/starters')->assertRedirect('/login');
        $this->patch("/admin/badges/{$badge->id}", [])->assertRedirect('/login');
        $this->post("/admin/badges/{$badge->id}/awards", [])->assertRedirect('/login');

        $this->actingAs(User::factory()->create(['role' => 'volunteer']));
        $this->get('/admin/badges')->assertForbidden();
        $this->post('/admin/badges', [])->assertForbidden();
        $this->post('/admin/badges/starters')->assertForbidden();
        $this->patch("/admin/badges/{$badge->id}", [])->assertForbidden();
        $this->post("/admin/badges/{$badge->id}/awards", [])->assertForbidden();
    }

    public function test_admin_creates_and_updates_a_badge_without_changing_its_slug(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $data = $this->badgeInput();

        $this->actingAs($admin)->get('/admin/badges')->assertOk();
        $this->post('/admin/badges', $data)->assertRedirect()->assertSessionHasNoErrors();
        $this->assertDatabaseHas('badges', ['slug' => 'special-award', 'threshold_runs' => 0]);

        $badge = Badge::where('slug', 'special-award')->firstOrFail();
        $this->patch("/admin/badges/{$badge->id}", [
            ...$data,
            'slug' => 'changed-slug',
            'name' => 'New name',
            'icon' => 'https://example.org/badge.png',
            'award_mode' => 'automatic',
            'threshold_runs' => 12,
        ])->assertRedirect()->assertSessionHasNoErrors();

        $this->assertDatabaseHas('badges', ['id' => $badge->id, 'slug' => 'special-award', 'name' => 'New name', 'threshold_runs' => 12]);
        $this->get('/api/v1/openbadges/badges/special-award.json')->assertOk()
            ->assertJsonPath('image', 'https://example.org/badge.png');
    }

    public function test_invalid_badge_input_is_rejected(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $this->post('/admin/badges', [])->assertSessionHasErrors(['slug', 'name', 'description', 'criteria', 'award_mode']);
        $this->post('/admin/badges', [
            ...$this->badgeInput(),
            'slug' => 'Invalid Slug',
            'icon' => '//example.org/image.svg',
            'award_mode' => 'automatic',
            'threshold_runs' => 0,
        ])->assertSessionHasErrors(['slug', 'icon', 'threshold_runs']);
        $this->assertDatabaseCount('badges', 0);
    }

    public function test_admin_can_award_a_badge_once_and_only_notify_once(): void
    {
        Notification::fake();
        $badge = $this->badge();
        $user = User::factory()->create(['badge_email_opt_in' => true]);
        $this->actingAs(User::factory()->create(['role' => 'admin']));

        $this->post("/admin/badges/{$badge->id}/awards", ['email' => $user->email])
            ->assertRedirect()->assertSessionHas('success', 'Badge awarded.');
        $this->post("/admin/badges/{$badge->id}/awards", ['email' => $user->email])
            ->assertRedirect()->assertSessionHas('success', 'This user already has this badge.');
        $this->post("/admin/badges/{$badge->id}/awards", ['email' => 'missing@example.org'])
            ->assertSessionHasErrors('email');

        $this->assertDatabaseCount('badge_assertions', 1);
        $this->assertDatabaseHas('badge_assertions', ['badge_id' => $badge->id, 'user_id' => $user->id]);
        Notification::assertSentToTimes($user, BadgeAwardedNotification::class, 1);
    }

    public function test_starters_preserve_customizations_and_manual_badges_are_not_automatically_awarded(): void
    {
        $manual = $this->badge();
        $starter = $this->badge(['slug' => 'first-contribution', 'name' => 'Custom first', 'threshold_runs' => 1]);
        $later = $this->badge(['slug' => 'later-milestone', 'threshold_runs' => 2]);
        $user = User::factory()->create();
        $project = Project::create(['owner_id' => $user->id, 'name' => 'Badge project', 'short_name' => 'badge-project', 'published' => true, 'visibility' => 'public', 'n_answers_default' => 1]);
        $task = Task::create(['project_id' => $project->id, 'info' => [], 'n_answers' => 1, 'state' => 'ongoing']);
        TaskRun::create(['project_id' => $project->id, 'task_id' => $task->id, 'user_id' => $user->id, 'info' => []]);

        app(OpenBadgesService::class)->evaluateForUser($user, $project);

        $this->assertDatabaseHas('badges', ['slug' => 'first-contribution', 'name' => 'Custom first']);
        $this->assertDatabaseHas('badges', ['slug' => 'citizen-scientist']);
        $this->assertDatabaseHas('badges', ['slug' => 'heritage-champion']);
        $this->assertDatabaseHas('badges', ['slug' => 'master-cataloguer']);
        $this->assertDatabaseHas('badge_assertions', ['badge_id' => $starter->id, 'user_id' => $user->id]);
        $this->assertDatabaseMissing('badge_assertions', ['badge_id' => $manual->id, 'user_id' => $user->id]);
        $this->assertDatabaseMissing('badge_assertions', ['badge_id' => $later->id, 'user_id' => $user->id]);
    }

    public function test_admin_can_add_missing_starters_without_overwriting_existing_badges(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'admin']));
        $this->get('/admin/badges')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->component('Admin/Badges')->where('hasMissingStarterBadges', true));
        $this->assertDatabaseCount('badges', 0);

        $this->badge(['slug' => 'citizen-scientist', 'name' => 'Customized']);
        $this->badge();
        $this->get('/admin/badges')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('hasMissingStarterBadges', true));
        $this->assertDatabaseCount('badges', 2);

        $this->post('/admin/badges/starters')->assertRedirect()->assertSessionHasNoErrors();
        $this->get('/admin/badges')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('hasMissingStarterBadges', false));
        $this->post('/admin/badges/starters')->assertRedirect()->assertSessionHasNoErrors();

        $this->assertDatabaseCount('badges', 7);
        $this->assertDatabaseHas('badges', ['slug' => 'citizen-scientist', 'name' => 'Customized']);
        $this->assertDatabaseHas('badges', ['slug' => 'geographer', 'rule_type' => 'template_category', 'template_category' => 'Geography & Maps', 'threshold_runs' => 25]);
        $this->assertDatabaseHas('badges', ['slug' => 'polymath', 'rule_type' => 'distinct_templates', 'threshold_runs' => 5]);
    }

    public function test_admin_configures_template_rules_and_invalid_selections_are_rejected(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'admin']))->get('/admin/badges')->assertOk();
        $data = [...$this->badgeInput(), 'award_mode' => 'automatic', 'threshold_runs' => 3];

        $this->post('/admin/badges', [...$data, 'rule_type' => 'template_category', 'template_category' => 'Geography & Maps'])
            ->assertRedirect()->assertSessionHasNoErrors();
        $badge = Badge::where('slug', 'special-award')->firstOrFail();
        $this->assertSame('Geography & Maps', $badge->template_category);

        $this->patch("/admin/badges/{$badge->id}", [...$data, 'rule_type' => 'selected_templates', 'template_slugs' => ['historic_map_feature_recording', 'landscape_land_cover']])
            ->assertRedirect()->assertSessionHasNoErrors();
        $this->assertSame(['historic_map_feature_recording', 'landscape_land_cover'], $badge->fresh()->template_slugs);
        $this->assertNull($badge->fresh()->template_category);

        $this->patch("/admin/badges/{$badge->id}", [...$data, 'rule_type' => 'selected_templates', 'template_slugs' => ['missing-template']])
            ->assertSessionHasErrors(['template_slugs.0']);
        $this->patch("/admin/badges/{$badge->id}", [...$data, 'rule_type' => 'template_category', 'template_category' => 'Unknown'])
            ->assertSessionHasErrors(['template_category']);
        $this->patch("/admin/badges/{$badge->id}", [...$data, 'rule_type' => 'selected_templates', 'template_slugs' => []])
            ->assertSessionHasErrors(['template_slugs']);
    }

    public function test_submission_snapshots_template_and_category_and_ignores_earlier_contributions(): void
    {
        $user = User::factory()->create();
        $project = Project::create([
            'owner_id' => $user->id, 'name' => 'Mapping', 'short_name' => 'mapping',
            'presenter_type' => 'react', 'presenter_config' => ['template' => 'historic_map_feature_recording'],
        ]);
        $task = Task::create(['project_id' => $project->id, 'info' => [], 'n_answers' => 10, 'state' => 'ongoing']);
        $legacy = TaskRun::create(['project_id' => $project->id, 'task_id' => $task->id, 'user_id' => $user->id, 'info' => []]);
        $categoryBadge = $this->badge(['slug' => 'map-work', 'rule_type' => 'template_category', 'template_category' => 'Geography & Maps', 'threshold_runs' => 2]);
        $selectedBadge = $this->badge(['slug' => 'selected-work', 'rule_type' => 'selected_templates', 'template_slugs' => ['historic_map_feature_recording'], 'threshold_runs' => 2]);
        $breadthBadge = $this->badge(['slug' => 'breadth', 'rule_type' => 'distinct_categories', 'threshold_runs' => 2]);
        $scheduler = app(TaskScheduler::class);

        $first = $scheduler->submitRun($project, $task, [], $user, null);
        $this->assertNull($legacy->fresh()->template_slug);
        $this->assertSame('historic_map_feature_recording', $first->template_slug);
        $this->assertSame('Geography & Maps', $first->template_category);
        $this->assertDatabaseMissing('badge_assertions', ['badge_id' => $categoryBadge->id, 'user_id' => $user->id]);
        $this->assertDatabaseMissing('badge_assertions', ['badge_id' => $selectedBadge->id, 'user_id' => $user->id]);

        $scheduler->submitRun($project, $task, [], $user, null);
        $this->assertDatabaseHas('badge_assertions', ['badge_id' => $categoryBadge->id, 'user_id' => $user->id]);
        $this->assertDatabaseHas('badge_assertions', ['badge_id' => $selectedBadge->id, 'user_id' => $user->id]);
        $this->assertDatabaseMissing('badge_assertions', ['badge_id' => $breadthBadge->id, 'user_id' => $user->id]);

        $project->update(['presenter_config' => ['template' => 'image_classification']]);
        $last = $scheduler->submitRun($project, $task, [], $user, null);
        $this->assertSame('General Crowdsourcing', $last->template_category);
        $this->assertSame('Geography & Maps', $first->fresh()->template_category);
        $this->assertDatabaseHas('badge_assertions', ['badge_id' => $breadthBadge->id, 'user_id' => $user->id]);
    }

    public function test_default_geographer_and_polymath_use_the_requested_thresholds(): void
    {
        $user = User::factory()->create();
        $project = Project::create(['owner_id' => $user->id, 'name' => 'Test', 'short_name' => 'badge-thresholds']);
        $task = Task::create(['project_id' => $project->id, 'info' => [], 'n_answers' => 100, 'state' => 'ongoing']);
        $service = app(OpenBadgesService::class);
        $service->ensureStarterBadges();
        $geographer = Badge::where('slug', 'geographer')->firstOrFail();
        $polymath = Badge::where('slug', 'polymath')->firstOrFail();

        for ($i = 0; $i < 24; $i++) {
            TaskRun::create(['project_id' => $project->id, 'task_id' => $task->id, 'user_id' => $user->id, 'info' => [], 'template_slug' => 'map-'.($i % 4), 'template_category' => 'Geography & Maps']);
        }
        $service->evaluateForUser($user, $project);
        $this->assertDatabaseMissing('badge_assertions', ['badge_id' => $geographer->id, 'user_id' => $user->id]);
        $this->assertDatabaseMissing('badge_assertions', ['badge_id' => $polymath->id, 'user_id' => $user->id]);

        TaskRun::create(['project_id' => $project->id, 'task_id' => $task->id, 'user_id' => $user->id, 'info' => [], 'template_slug' => 'map-4', 'template_category' => 'Geography & Maps']);
        $service->evaluateForUser($user, $project);
        $this->assertDatabaseHas('badge_assertions', ['badge_id' => $geographer->id, 'user_id' => $user->id]);
        $this->assertDatabaseHas('badge_assertions', ['badge_id' => $polymath->id, 'user_id' => $user->id]);
    }

    public function test_supporter_award_preserves_edited_badge_details(): void
    {
        $badge = $this->badge(['slug' => 'supporter-friend', 'name' => 'Custom supporter']);
        $user = User::factory()->create();

        app(OpenBadgesService::class)->awardSupporterBadge($user, 'friend');

        $this->assertDatabaseHas('badges', ['id' => $badge->id, 'name' => 'Custom supporter']);
        $this->assertDatabaseHas('badge_assertions', ['badge_id' => $badge->id, 'user_id' => $user->id]);
    }

    public function test_project_manager_creates_a_project_badge_and_automatic_awards_use_only_project_runs(): void
    {
        $owner = User::factory()->create(['role' => 'volunteer']);
        $contributor = User::factory()->create();
        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Historic England project',
            'short_name' => 'historic-england',
        ]);
        $otherProject = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Other project',
            'short_name' => 'other-project',
        ]);
        $projectTask = Task::create(['project_id' => $project->id, 'info' => [], 'n_answers' => 20, 'state' => 'ongoing']);
        $otherTask = Task::create(['project_id' => $otherProject->id, 'info' => [], 'n_answers' => 20, 'state' => 'ongoing']);
        TaskRun::create(['project_id' => $otherProject->id, 'task_id' => $otherTask->id, 'user_id' => $contributor->id, 'info' => []]);
        TaskRun::create(['project_id' => $otherProject->id, 'task_id' => $otherTask->id, 'user_id' => $contributor->id, 'info' => []]);

        $this->actingAs($owner)->post('/projects/historic-england/badges', [
            'slug' => 'participant',
            'name' => 'Historic England Participant',
            'description' => 'Contributed to the Historic England project.',
            'criteria' => 'Submit two contributions to this project.',
            'icon' => '/images/badge.svg',
            'award_mode' => 'automatic',
            'threshold_runs' => 2,
            'translations' => [
                'fr' => [
                    'name' => 'Participant Historic England',
                    'description' => 'A contribué au projet Historic England.',
                    'criteria' => 'Soumettre deux contributions à ce projet.',
                ],
            ],
        ])->assertRedirect()->assertSessionHasNoErrors();

        $badge = Badge::where('slug', 'historic-england-participant')->firstOrFail();
        TaskRun::create(['project_id' => $project->id, 'task_id' => $projectTask->id, 'user_id' => $contributor->id, 'info' => []]);
        app(OpenBadgesService::class)->evaluateForUser($contributor, $project);
        $this->assertDatabaseMissing('badge_assertions', ['badge_id' => $badge->id, 'user_id' => $contributor->id]);

        TaskRun::create(['project_id' => $project->id, 'task_id' => $projectTask->id, 'user_id' => $contributor->id, 'info' => []]);
        app(OpenBadgesService::class)->evaluateForUser($contributor, $project);

        $this->assertDatabaseHas('badges', ['id' => $badge->id, 'project_id' => $project->id, 'threshold_runs' => 2]);
        $this->assertDatabaseHas('badge_assertions', ['badge_id' => $badge->id, 'user_id' => $contributor->id, 'project_id' => $project->id]);

        $this->actingAs($contributor)->withSession(['locale' => 'fr'])->get('/badges')
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('badges', fn ($badges) => collect($badges)->contains(
                    fn ($projectBadge) => $projectBadge['id'] === $badge->id
                        && $projectBadge['name'] === 'Participant Historic England'
                        && $projectBadge['criteria'] === 'Soumettre deux contributions à ce projet.'
                )));
    }

    public function test_only_project_managers_can_manage_project_badges_and_cross_project_badges_return_404(): void
    {
        $owner = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'Managed', 'short_name' => 'managed']);
        $otherProject = Project::create(['owner_id' => $owner->id, 'name' => 'Also managed', 'short_name' => 'also-managed']);
        $badge = $this->badge(['project_id' => $project->id]);

        $this->actingAs(User::factory()->create())->post('/projects/managed/badges', [
            'slug' => 'participant',
            'name' => 'Participant',
            'description' => 'Participated.',
            'criteria' => 'Participated.',
            'award_mode' => 'manual',
        ])->assertForbidden();

        $this->actingAs($owner);
        $this->patch("/projects/also-managed/badges/{$badge->id}", [
            'name' => 'Changed',
            'description' => 'Changed.',
            'criteria' => 'Changed.',
            'award_mode' => 'manual',
        ])->assertNotFound();
    }

    public function test_project_manager_can_manually_award_a_project_badge_once(): void
    {
        $owner = User::factory()->create();
        $recipient = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'Manual', 'short_name' => 'manual-project']);
        $badge = $this->badge(['project_id' => $project->id]);

        $this->actingAs($owner)->post("/projects/manual-project/badges/{$badge->id}/awards", [
            'email' => $recipient->email,
        ])->assertRedirect()->assertSessionHas('success', 'Project badge awarded.');
        $this->post("/projects/manual-project/badges/{$badge->id}/awards", [
            'email' => $recipient->email,
        ])->assertRedirect()->assertSessionHas('success', 'This user already has this badge.');

        $this->assertDatabaseCount('badge_assertions', 1);
        $this->assertDatabaseHas('badge_assertions', [
            'badge_id' => $badge->id,
            'user_id' => $recipient->id,
            'project_id' => $project->id,
            'evidence_url' => url('/projects/manual-project/contribute'),
        ]);
    }

    public function test_project_badge_rejects_unsupported_translations(): void
    {
        $owner = User::factory()->create();
        $project = Project::create(['owner_id' => $owner->id, 'name' => 'Translated', 'short_name' => 'translated']);

        $this->actingAs($owner)->post('/projects/translated/badges', [
            'slug' => 'participant',
            'name' => 'Participant',
            'description' => 'Participated.',
            'criteria' => 'Participated.',
            'award_mode' => 'manual',
            'translations' => ['xx' => ['name' => 'Unsupported']],
        ])->assertSessionHasErrors('translations');

        $this->assertDatabaseCount('badges', 0);
    }

    public function test_admin_translations_appear_on_badge_pages_and_in_notifications_without_changing_verification(): void
    {
        $admin = User::factory()->create(['role' => 'admin']);
        $user = User::factory()->create(['leaderboard_opt_in' => true]);
        $this->actingAs($admin)->post('/admin/badges', [
            ...$this->badgeInput(),
            'translations' => ['fr' => ['name' => 'Prix spécial', 'description' => 'Pour une contribution spéciale.', 'criteria' => 'Attribué par un administrateur.']],
        ])->assertRedirect()->assertSessionHasNoErrors();
        $badge = Badge::where('slug', 'special-award')->firstOrFail();
        $assertion = app(OpenBadgesService::class)->awardBadge($user, $badge);

        $this->actingAs($user)->withSession(['locale' => 'fr'])->get('/badges')->assertOk()
            ->assertInertia(fn (Assert $page) => $page->where('badges.0.name', 'Prix spécial')
                ->where('badges.0.criteria', 'Attribué par un administrateur.')
                ->where('earned.0.description', 'Pour une contribution spéciale.'));
        $this->get('/leaderboard')->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('allBadges.0.name', 'Prix spécial')->where('myBadges.0.name', 'Prix spécial'));
        $this->get("/u/{$user->id}")->assertOk()->assertInertia(fn (Assert $page) => $page
            ->where('badges.0.name', 'Prix spécial'));
        $this->get('/api/v1/openbadges/badges/special-award.json')->assertOk()
            ->assertJsonPath('name', 'Special award');

        app()->setLocale('fr');
        $mail = (new BadgeAwardedNotification($badge, $assertion))->toMail($user);
        $this->assertStringContainsString('Prix spécial', $mail->subject);
        $this->assertContains('Pour une contribution spéciale.', $mail->introLines);
    }

    #[DataProvider('translatedStarterNames')]
    public function test_starter_badges_use_translations_in_each_supported_language(string $locale, string $expected): void
    {
        app(OpenBadgesService::class)->ensureStarterBadges();

        $this->withSession(['locale' => $locale])->get('/badges')->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->where('badges', fn ($badges) => collect($badges)->contains(fn ($badge) => $badge['slug'] === 'geographer' && $badge['name'] === $expected)));
    }

    /** @return array<string, array{string, string}> */
    public static function translatedStarterNames(): array
    {
        return [
            'English' => ['en', 'Geographer'],
            'Spanish' => ['es', 'Geógrafo'],
            'French' => ['fr', 'Géographe'],
            'German' => ['de', 'Geograf'],
            'Italian' => ['it', 'Geografo'],
            'Greek' => ['el', 'Γεωγράφος'],
            'Arabic' => ['ar', 'جغرافي'],
        ];
    }

    public function test_customized_starter_text_falls_back_to_the_edited_text_and_allows_overrides(): void
    {
        $service = app(OpenBadgesService::class);
        $service->ensureStarterBadges();
        $badge = Badge::where('slug', 'geographer')->firstOrFail();
        $badge->update(['translations' => ['fr' => ['name' => '']]]);
        $this->assertSame('Géographe', $badge->translated('name', 'fr'));
        $badge->update(['name' => 'Custom cartographer']);

        $this->assertSame('Custom cartographer', $badge->translated('name', 'fr'));
        $badge->update(['translations' => ['fr' => ['name' => 'Cartographe personnalisé']]]);
        $this->assertSame('Cartographe personnalisé', $badge->translated('name', 'fr'));
        $this->assertSame('Custom cartographer', $badge->translated('name', 'de'));
    }

    public function test_admin_can_update_translations_without_losing_other_languages(): void
    {
        $badge = $this->badge(['translations' => ['fr' => ['name' => 'Ancien nom'], 'de' => ['name' => 'Deutscher Name']]]);
        $this->actingAs(User::factory()->create(['role' => 'admin']));

        $this->patch("/admin/badges/{$badge->id}", [
            ...$this->badgeInput(),
            'translations' => ['fr' => ['name' => 'Nouveau nom'], 'de' => ['name' => 'Deutscher Name']],
        ])->assertRedirect()->assertSessionHasNoErrors();

        $this->assertSame('Nouveau nom', $badge->fresh()->translated('name', 'fr'));
        $this->assertSame('Deutscher Name', $badge->fresh()->translated('name', 'de'));
    }

    public function test_admin_rejects_unsupported_translation_locales_and_fields(): void
    {
        $this->actingAs(User::factory()->create(['role' => 'admin']));

        $this->post('/admin/badges', [...$this->badgeInput(), 'translations' => ['xx' => ['name' => 'Unknown']]])
            ->assertSessionHasErrors('translations');
        $this->post('/admin/badges', [...$this->badgeInput(), 'translations' => ['fr' => ['slug' => 'invalid']]])
            ->assertSessionHasErrors('translations.fr');
        $this->assertDatabaseCount('badges', 0);
    }

    /** @param array<string, mixed> $overrides */
    private function badge(array $overrides = []): Badge
    {
        return Badge::create([
            'slug' => 'special-award',
            'name' => 'Special award',
            'description' => 'For a special contribution.',
            'criteria' => 'Awarded by an administrator.',
            'threshold_runs' => 0,
            'icon' => '/images/badge.svg',
            ...$overrides,
        ]);
    }

    /** @return array<string, mixed> */
    private function badgeInput(): array
    {
        return [
            'slug' => 'special-award',
            'name' => 'Special award',
            'description' => 'For a special contribution.',
            'criteria' => 'Awarded by an administrator.',
            'icon' => '/images/badge.svg',
            'award_mode' => 'manual',
            'threshold_runs' => '',
        ];
    }
}
