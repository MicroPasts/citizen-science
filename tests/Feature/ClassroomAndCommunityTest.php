<?php

namespace Tests\Feature;

use App\Models\Classroom;
use App\Models\Project;
use App\Models\User;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Tests\TestCase;

class ClassroomAndCommunityTest extends TestCase
{
    use DatabaseTransactions;

    public function test_classroom_creation_join_code_view_and_csv_export(): void
    {
        $teacher = User::factory()->create();
        $student = User::factory()->create();
        $outsider = User::factory()->create();

        $project = Project::create([
            'owner_id' => $teacher->id,
            'name' => 'Archaeology 101 Project',
            'short_name' => 'arch101-'.uniqid(),
            'published' => true,
            'visibility' => 'public',
            'n_answers_default' => 3,
        ]);

        // Teacher creates classroom
        $this->actingAs($teacher)
            ->post('/classrooms', [
                'project_id' => $project->id,
                'name' => 'UCL Archaeology Seminar',
                'institution' => 'UCL',
                'target_tasks' => 10,
            ])
            ->assertRedirect();

        $classroom = Classroom::where('owner_id', $teacher->id)->latest('id')->firstOrFail();
        $this->assertSame(8, strlen($classroom->join_code));

        // Outsider cannot view classroom before joining
        $this->actingAs($outsider)
            ->get("/classrooms/{$classroom->id}")
            ->assertForbidden();

        // Student joins via join code
        $this->actingAs($student)
            ->post('/classrooms/join', ['join_code' => strtolower($classroom->join_code)])
            ->assertRedirect(route('classrooms.show', $classroom));

        // Student can now view classroom
        $this->actingAs($student)
            ->get("/classrooms/{$classroom->id}")
            ->assertOk();

        // Teacher can export participation CSV
        $this->actingAs($teacher)
            ->get("/classrooms/{$classroom->id}/export")
            ->assertOk();
    }

    public function test_openbadges_issuer_and_community_routes_work(): void
    {
        $this->get('/leaderboard')->assertOk();
        $this->get('/analytics')->assertOk();

        $this->getJson('/api/v1/openbadges/issuer.json')
            ->assertOk()
            ->assertJsonPath('type', 'Issuer');
    }
}
