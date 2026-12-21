<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\Task;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Inertia\Testing\AssertableInertia as Assert;
use Tests\TestCase;

class TaskDisplayConfigTest extends TestCase
{
    use RefreshDatabase;

    public function test_manage_page_exposes_flattened_task_info_keys_including_nested_paths(): void
    {
        $owner = User::factory()->create();
        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Display Keys Project',
            'short_name' => 'display-keys-project',
        ]);

        Task::create([
            'project_id' => $project->id,
            'info' => [
                'image_url' => 'https://example.com/item.jpg',
                'meta' => [
                    'title' => 'Bronze Axe',
                    'nested' => ['deep' => ['val' => 'ok']],
                ],
                'creators' => [
                    ['name' => 'Jane Doe'],
                ],
            ],
        ]);

        $this->actingAs($owner)
            ->get(route('projects.manage', $project))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('Projects/Manage')
                ->where('infoKeys.image_url', 'https://example.com/item.jpg')
                ->where('infoKeys', fn ($keys) => ($keys['meta.title'] ?? null) === 'Bronze Axe'
                    && ($keys['creators.0.name'] ?? null) === 'Jane Doe')
            );
    }

    public function test_project_update_persists_presenter_display_blocks_and_question_field(): void
    {
        $owner = User::factory()->create();
        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Display Blocks Project',
            'short_name' => 'display-blocks-project',
            'presenter_type' => 'react',
            'presenter_config' => ['template' => 'text_transcription'],
        ]);

        $display = [
            'question_field' => 'prompt',
            'blocks' => [
                ['type' => 'title', 'key' => 'meta.title'],
                ['type' => 'image', 'key' => 'image_url', 'label' => 'Photo'],
                ['type' => 'iiif', 'key' => 'manifest_url'],
                ['type' => 'model3d', 'key' => 'glb_url', 'label' => '3D Mesh'],
                ['type' => 'audio', 'key' => 'audio_url', 'label' => 'Recording'],
                ['type' => 'video', 'key' => 'video_url', 'label' => 'Clip'],
                ['type' => 'text', 'key' => 'notes'],
                ['type' => 'field', 'key' => 'creators.0.name', 'label' => 'Creator'],
                ['type' => 'link', 'key' => 'source_uri', 'label' => 'Source'],
            ],
        ];

        $this->actingAs($owner)
            ->patch(route('projects.update', $project), [
                'name' => $project->name,
                'n_answers_default' => $project->n_answers_default ?? 3,
                'presenter_type' => 'react',
                'presenter_config' => [
                    'template' => 'text_transcription',
                    'display' => $display,
                ],
            ])
            ->assertRedirect();

        $project->refresh();
        $this->assertEquals($display, $project->presenter_config['display'] ?? null);
    }
}
