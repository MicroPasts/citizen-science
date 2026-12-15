<?php

namespace Tests\Feature;

use App\Models\Project;
use App\Models\ProjectSurvey;
use App\Models\Task;
use App\Models\TaskRun;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class ProjectSurveyTest extends TestCase
{
    use DatabaseTransactions;

    public function test_survey_triggers_at_milestone_records_response_and_exports_json_and_csv(): void
    {
        $owner = User::factory()->create();
        $volunteer = User::factory()->create();

        $project = Project::create([
            'owner_id' => $owner->id,
            'name' => 'Survey Test Project',
            'short_name' => 'survey-test-' . uniqid(),
            'published' => true,
            'visibility' => 'public',
            'n_answers_default' => 3,
        ]);

        // Owner configures survey via PUT
        $this->actingAs($owner)
            ->put("/projects/{$project->short_name}/survey", [
                'enabled' => true,
                'title' => 'Quick Check-In',
                'intro_text' => 'Optional feedback.',
                'milestones' => [1, 25, 50, 100, 500],
                'questions' => [
                    ['key' => 'rating', 'label' => 'Rating', 'type' => 'scale', 'required' => true],
                ],
            ])
            ->assertRedirect();

        // Before 1 task: should not prompt
        $this->actingAs($volunteer)
            ->getJson("/api/v1/projects/{$project->short_name}/survey/check")
            ->assertOk()
            ->assertJsonPath('should_prompt', false);

        // Volunteer completes 1 task
        $task = Task::create(['project_id' => $project->id, 'info' => [], 'n_answers' => 3, 'state' => 'ongoing']);
        TaskRun::create(['project_id' => $project->id, 'task_id' => $task->id, 'user_id' => $volunteer->id, 'info' => ['ok' => true]]);

        // Milestone 1 now triggers
        $this->actingAs($volunteer)
            ->getJson("/api/v1/projects/{$project->short_name}/survey/check")
            ->assertOk()
            ->assertJsonPath('should_prompt', true)
            ->assertJsonPath('milestone', 1);

        // Volunteer submits survey response
        $this->actingAs($volunteer)
            ->postJson("/api/v1/projects/{$project->short_name}/survey/responses", [
                'milestone' => 1,
                'opted_out' => false,
                'answers' => ['rating' => '5'],
            ])
            ->assertCreated();

        // Does not re-prompt for milestone 1
        $this->actingAs($volunteer)
            ->getJson("/api/v1/projects/{$project->short_name}/survey/check")
            ->assertOk()
            ->assertJsonPath('should_prompt', false);

        // Non-owner cannot export
        $this->actingAs($volunteer)
            ->get("/projects/{$project->short_name}/survey/export/json")
            ->assertForbidden();

        // Owner exports JSON & CSV
        $this->actingAs($owner)
            ->getJson("/projects/{$project->short_name}/survey/export/json")
            ->assertOk()
            ->assertJsonPath('count', 1)
            ->assertJsonPath('responses.0.answers.rating', '5');

        $this->actingAs($owner)
            ->get("/projects/{$project->short_name}/survey/export/csv")
            ->assertOk();
    }
}
