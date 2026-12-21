<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class LocaleSwitchingTest extends TestCase
{
    use DatabaseTransactions;

    protected function setUp(): void
    {
        parent::setUp();
        Storage::fake('local');
    }

    public function test_guest_can_switch_locale_stored_in_session(): void
    {
        $this->from('/')->post('/locale', ['locale' => 'es'])
            ->assertRedirect('/')
            ->assertSessionHas('locale', 'es');
    }

    public function test_authenticated_user_locale_is_persisted(): void
    {
        $user = User::factory()->create();

        $this->actingAs($user)->post('/locale', ['locale' => 'fr'])->assertRedirect();

        $this->assertSame('fr', $user->fresh()->locale);
    }

    public function test_unsupported_locale_is_rejected(): void
    {
        $this->post('/locale', ['locale' => 'xx'])->assertSessionHasErrors('locale');
    }

    public function test_session_locale_is_applied_to_subsequent_requests(): void
    {
        $this->withSession(['locale' => 'de'])->get('/login')->assertOk();

        $this->assertSame('de', app()->getLocale());
    }

    public function test_project_translations_are_owner_only_and_filter_unsupported_locales(): void
    {
        $owner = User::factory()->create();
        $stranger = User::factory()->create();
        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Translatable',
            'short_name' => 'i18n-'.uniqid(),
            'published' => true,
            'visibility' => 'public',
            'n_answers_default' => 1,
        ]);

        $payload = ['translations' => [
            'es' => ['name' => 'Traducible'],
            'xx' => ['name' => 'Ignored'],
        ]];

        $this->actingAs($stranger)
            ->put("/projects/{$project->short_name}/translations", $payload)
            ->assertForbidden();

        $this->actingAs($owner)
            ->put("/projects/{$project->short_name}/translations", $payload)
            ->assertRedirect();

        $project->refresh();
        $this->assertSame('Traducible', $project->translated('name', 'es'));
        $this->assertArrayNotHasKey('xx', $project->translations);
    }
}
