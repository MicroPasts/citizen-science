<?php

namespace Database\Seeders;

use App\Models\Project;
use App\Models\ProjectStage;
use App\Models\Task;
use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use RuntimeException;

class SandboxSeeder extends Seeder
{
    public function run(): void
    {
        if (! app()->environment('sandbox')
            || config('database.default') !== 'pgsql'
            || config('database.connections.pgsql.url')
            || config('database.connections.pgsql.host') !== 'sandbox-db'
            || config('database.connections.pgsql.database') !== 'micropasts_api_sandbox'
            || config('database.connections.pgsql.username') !== 'sandbox') {
            throw new RuntimeException('Sandbox seeding requires the isolated sandbox database.');
        }

        $owner = User::firstOrCreate(
            ['email' => 'demo@example.invalid'],
            ['name' => 'Sandbox curator', 'password' => Str::password(48)],
        );
        $owner->forceFill(['role' => 'curator', 'is_admin' => false, 'is_active' => true])->save();
        $volunteer = User::firstOrCreate(
            ['email' => 'volunteer@example.invalid'],
            ['name' => 'Sandbox volunteer', 'password' => Str::password(48)],
        );
        $volunteer->forceFill(['role' => 'volunteer', 'is_admin' => false, 'is_active' => true])->save();

        foreach ([
            'sandbox-transcription' => 'Sandbox transcription',
            'sandbox-cataloguing' => 'Sandbox cataloguing',
        ] as $shortName => $name) {
            $project = Project::firstOrCreate(
                ['short_name' => $shortName],
                [
                    'owner_id' => $owner->id,
                    'name' => $name,
                    'description' => 'Public demonstration data; reset every day.',
                    'license' => 'CC0-1.0',
                    'presenter_type' => 'react',
                    'presenter_config' => ['template' => 'text_transcription'],
                    'theme' => 'default',
                    'visibility' => 'public',
                    'published' => true,
                    'allow_anonymous_contributors' => true,
                    'n_answers_default' => 3,
                ],
            );
            $stage = ProjectStage::firstOrCreate(
                ['project_id' => $project->id, 'slug' => 'primary'],
                ['name' => 'Primary Stage', 'position' => 1, 'presenter_type' => 'react', 'enabled' => true],
            );
            if (! $project->tasks()->exists()) {
                foreach (range(1, 3) as $number) {
                    Task::create([
                        'project_id' => $project->id,
                        'stage_id' => $stage->id,
                        'state' => 'ongoing',
                        'n_answers' => 3,
                        'info' => ['title' => "Example record {$number}", 'question' => 'Describe this example record.'],
                    ]);
                }
            }
        }

        $owner->tokens()->where('name', 'Sandbox public demo')->delete();
        $token = $owner->createToken('Sandbox public demo', ['*'], now()->addDays(2))->plainTextToken;
        if (! Storage::disk('local')->put('sandbox-demo-token', $token, 'public')) {
            throw new RuntimeException('Could not write the public sandbox token.');
        }
    }
}
