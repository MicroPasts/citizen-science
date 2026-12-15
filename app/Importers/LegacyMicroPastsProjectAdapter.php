<?php

namespace App\Importers;

use App\Models\Project;
use App\Models\ProjectStage;
use App\Models\Task;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;

/**
 * Imports a legacy PyBossa / MicroPasts project.json + optional tasks.json
 * into the MicroPasts vNext Project + ProjectStage + Task schema.
 */
class LegacyMicroPastsProjectAdapter
{
    /**
     * @param  array<string, mixed>  $legacyProject  Parsed project.json payload
     * @param  list<array<string, mixed>>  $legacyTasks  Optional parsed tasks.json payloads
     */
    public function import(User $owner, array $legacyProject, array $legacyTasks = []): Project
    {
        return DB::transaction(function () use ($owner, $legacyProject, $legacyTasks) {
            $name = (string) ($legacyProject['name'] ?? 'Imported MicroPasts Project');
            $shortName = Str::slug((string) ($legacyProject['short_name'] ?? $name));
            if (Project::where('short_name', $shortName)->exists()) {
                $shortName .= '-'.Str::lower(Str::random(4));
            }

            $project = Project::create([
                'owner_id' => $owner->id,
                'name' => $name,
                'short_name' => $shortName,
                'description' => $legacyProject['description'] ?? null,
                'long_description' => $legacyProject['long_description'] ?? null,
                'presenter_type' => 'react',
                'presenter_config' => [
                    'template' => 'text_transcription',
                    'question' => $legacyProject['question'] ?? null,
                ],
                'license' => $legacyProject['license'] ?? 'CC-BY-4.0',
                'allow_anonymous_contributors' => (bool) ($legacyProject['allow_anonymous_contributors'] ?? true),
                'n_answers_default' => (int) ($legacyProject['n_answers'] ?? 30),
                'published' => false,
                'legacy_source' => $legacyProject,
            ]);

            $stage = ProjectStage::create([
                'project_id' => $project->id,
                'slug' => 'primary',
                'name' => 'Primary Stage',
                'position' => 1,
                'presenter_type' => 'react',
                'presenter_config' => $project->presenter_config,
                'consensus_config' => [
                    'strategy' => 'quorum',
                    'n_answers' => $project->n_answers_default,
                ],
                'enabled' => true,
            ]);

            $now = now();
            foreach (array_chunk($legacyTasks, 500) as $chunk) {
                $batch = array_map(function (array $row) use ($project, $stage, $now) {
                    $info = is_array($row['info'] ?? null) ? $row['info'] : $row;
                    if (! isset($info['image_url'])) {
                        $info['image_url'] = $info['url_b'] ?? $info['url_m'] ?? $info['link_raw'] ?? null;
                    }

                    return [
                        'project_id' => $project->id,
                        'stage_id' => $stage->id,
                        'state' => 'ongoing',
                        'n_answers' => (int) ($row['n_answers'] ?? $project->n_answers_default),
                        'priority_0' => (float) ($row['priority_0'] ?? 0.0),
                        'calibration' => (int) ($row['calibration'] ?? 0),
                        'source_uri' => $info['link'] ?? $info['manifest_url'] ?? null,
                        'license' => $project->license,
                        'info' => json_encode($info, JSON_THROW_ON_ERROR),
                        'created_at' => $now,
                        'updated_at' => $now,
                    ];
                }, $chunk);

                Task::insert($batch);
            }

            return $project->load('stages');
        });
    }
}
