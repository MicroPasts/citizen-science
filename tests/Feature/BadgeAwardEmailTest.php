<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Task;
use App\Models\TaskRun;
use App\Models\User;
use App\Notifications\BadgeAwardedNotification;
use App\Services\OpenBadgesService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class BadgeAwardEmailTest extends TestCase
{
    use DatabaseTransactions;

    public function test_users_are_opted_out_of_badge_emails_by_default(): void
    {
        Notification::fake();

        $user = User::factory()->create();
        $user->refresh();

        $this->assertFalse((bool) $user->badge_email_opt_in);
        $this->assertFalse((bool) $user->marketing_opt_in);

        $project = Project::create([
            'owner_id' => $user->id,
            'name' => 'Badge Opt-Out Test',
            'short_name' => 'badge-optout-'.uniqid(),
            'published' => true,
            'visibility' => 'public',
            'n_answers_default' => 1,
        ]);
        $task = Task::create([
            'project_id' => $project->id,
            'info' => ['image_url' => 'https://example.org/a.jpg'],
            'n_answers' => 1,
            'state' => 'ongoing',
        ]);
        TaskRun::create([
            'project_id' => $project->id,
            'task_id' => $task->id,
            'user_id' => $user->id,
            'info' => ['answer' => 'yes'],
        ]);

        $service = app(OpenBadgesService::class);
        $service->ensureStarterBadges();
        $service->evaluateForUser($user, $project);

        Notification::assertNothingSent();
    }

    public function test_user_can_opt_in_and_out_and_receives_localized_badge_award_email(): void
    {
        Notification::fake();

        $user = User::factory()->create();
        $user->forceFill(['locale' => 'fr'])->save();

        // Opt in via settings route
        $this->actingAs($user)
            ->post('/settings/notification-preferences', ['badge_email_opt_in' => true])
            ->assertRedirect();

        $user->refresh();
        $this->assertTrue($user->badge_email_opt_in);

        $project = Project::create([
            'owner_id' => $user->id,
            'name' => 'Badge Opt-In Test',
            'short_name' => 'badge-optin-'.uniqid(),
            'published' => true,
            'visibility' => 'public',
            'n_answers_default' => 1,
        ]);
        $task = Task::create([
            'project_id' => $project->id,
            'info' => ['image_url' => 'https://example.org/b.jpg'],
            'n_answers' => 1,
            'state' => 'ongoing',
        ]);
        TaskRun::create([
            'project_id' => $project->id,
            'task_id' => $task->id,
            'user_id' => $user->id,
            'info' => ['answer' => 'yes'],
        ]);

        $service = app(OpenBadgesService::class);
        $service->ensureStarterBadges();
        $service->evaluateForUser($user, $project);

        Notification::assertSentTo($user, BadgeAwardedNotification::class, function ($notification) {
            return $notification->locale === 'fr' && $notification->badge->slug === 'first-contribution';
        });

        // Opt back out
        $this->actingAs($user)
            ->post('/settings/notification-preferences', ['badge_email_opt_in' => false])
            ->assertRedirect();

        $user->refresh();
        $this->assertFalse($user->badge_email_opt_in);
    }
}
