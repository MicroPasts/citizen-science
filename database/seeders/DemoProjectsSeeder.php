<?php

namespace Database\Seeders;

use App\Importers\MuseumApiImporter;
use App\Models\Project;
use App\Models\ProjectStage;
use App\Models\Task;
use App\Models\User;
use Illuminate\Database\Seeder;

class DemoProjectsSeeder extends Seeder
{
    public function run(): void
    {
        $owner = User::first();
        if (! $owner) {
            return;
        }

        $museum = app(MuseumApiImporter::class);

        // Fetch real live museum records from V&A, Art Institute of Chicago, and Cleveland
        $vnaItems = $this->safeFetch(fn () => iterator_to_array($museum->extract([
            'provider' => 'vna',
            'query' => 'roman bronze',
            'limit' => 4,
        ]), false));

        $aicItems = $this->safeFetch(fn () => iterator_to_array($museum->extract([
            'provider' => 'aic',
            'query' => 'egyptian sculpture',
            'limit' => 4,
        ]), false));

        $clevelandItems = $this->safeFetch(fn () => iterator_to_array($museum->extract([
            'provider' => 'cleveland',
            'query' => 'roman coin',
            'limit' => 4,
        ]), false));

        $nearEastItems = $this->safeFetch(fn () => iterator_to_array($museum->extract([
            'provider' => 'vna',
            'query' => 'middle east photograph',
            'limit' => 4,
        ]), false));

        // 1. 2D IIIF Region Annotator
        $this->seedDemoProject($owner, [
            'short_name' => 'demo-iiif-annotator',
            'name' => 'Demo: 2D IIIF Region Annotator',
            'description' => 'Draw W3C Web Annotation bounding boxes directly on live Art Institute of Chicago & V&A IIIF canvases.',
            'license' => 'CC0-1.0',
            'presenter_type' => 'react',
            'presenter_config' => [
                'template' => 'iiif_annotator',
                'question' => 'Draw bounding boxes around inscriptions, figures, or diagnostic details.',
            ],
        ], $aicItems ?: $vnaItems);

        // 2. 3D GLB / Gaussian Splat Heritage Viewer
        $this->seedDemoProject($owner, [
            'short_name' => 'demo-3d-heritage',
            'name' => 'Demo: 3D Heritage & Paradata QA',
            'description' => 'Inspect interactive 3D museum photogrammetry models (Jericho Skull, Herakles, Hathor) and record W3C 3D paradata.',
            'license' => 'CC-BY-4.0',
            'presenter_type' => 'react',
            'presenter_config' => [
                'template' => 'heritage_3d',
                'question' => 'Inspect the 3D mesh, verify surface quality, and record paradata notes.',
            ],
        ], [
            [
                'title' => 'The Jericho Skull (British Museum / museologi.st)',
                'question' => 'Inspect the plastered Neolithic skull 3D reconstruction and record paradata.',
                'model_url' => '/demo/models/the_jericho_skull.glb',
                'source_uri' => 'https://museologi.st/glb/jericho/the_jericho_skull.glb',
                'license' => 'CC-BY-4.0',
            ],
            [
                'title' => 'Marble Head of Herakles (Met / museologi.st)',
                'question' => 'Evaluate surface fidelity and annotate sculptural tool marks.',
                'model_url' => '/demo/models/marble_head_of_herakles.glb',
                'source_uri' => 'https://museologi.st/glb/met/marble_head_of_herakles.glb',
                'license' => 'CC0-1.0',
            ],
            [
                'title' => 'Head of Hathor (Met / museologi.st)',
                'question' => 'Inspect the Hathor relief 3D model and note any reconstruction gaps.',
                'model_url' => '/demo/models/hathor.glb',
                'source_uri' => 'https://museologi.st/glb/met/hathor.glb',
                'license' => 'CC0-1.0',
            ],
        ]);

        // 3. MicroPasts: Bronze Age Index
        $this->seedDemoProject($owner, [
            'short_name' => 'demo-bronze-age-index',
            'name' => 'Demo: Bronze Age Index Transcription',
            'description' => 'Transcribe structured archaeological metalwork metadata using the classic MicroPasts Bronze Age Index schema.',
            'license' => 'CC-BY-4.0',
            'presenter_type' => 'react',
            'presenter_config' => [
                'template' => 'bronze_age_index',
                'question' => 'Transcribe object type, findspot, dimensions, and patina details.',
            ],
        ], $vnaItems);

        // 4. MicroPasts: Middle East Postcards
        $this->seedDemoProject($owner, [
            'short_name' => 'demo-middle-east-postcards',
            'name' => 'Demo: Middle East Postcards',
            'description' => 'Transcribe dates, addresses, handwritten messages, and translations from historic Near East photographs and cards.',
            'license' => 'CC-BY-4.0',
            'presenter_type' => 'react',
            'presenter_config' => [
                'template' => 'middle_east_postcards',
                'question' => 'Transcribe the historic postcard or photograph metadata below.',
            ],
        ], $nearEastItems ?: $vnaItems);

        // 5. MicroPasts: Horsfield Archive (Geo-Tagging + Multi-Select)
        $this->seedDemoProject($owner, [
            'short_name' => 'demo-horsfield-archive',
            'name' => 'Demo: Horsfield Archive Geo-Tagging',
            'description' => 'Tag archival photographs with controlled multi-select vocabularies, Pleiades places, and an interactive Leaflet geo-tagging map.',
            'license' => 'CC-BY-4.0',
            'presenter_type' => 'react',
            'presenter_config' => [
                'template' => 'horsfield',
                'question' => 'Tag subjects, select Pleiades place, and drop a pin on the map.',
            ],
        ], $nearEastItems ?: $aicItems);

        // 6. Image Classification
        $this->seedDemoProject($owner, [
            'short_name' => 'demo-image-classification',
            'name' => 'Demo: Roman Coin Triage & Classification',
            'description' => 'Rapidly classify museum coin imagery from the Cleveland Museum of Art Open Access API.',
            'license' => 'CC0-1.0',
            'presenter_type' => 'react',
            'presenter_config' => [
                'template' => 'image_classification',
                'question' => 'Which metal / denomination best matches this coin?',
                'choices' => ['Gold (Aureus)', 'Silver (Denarius)', 'Bronze / Copper', 'Unclear'],
            ],
        ], $clevelandItems ?: $vnaItems);

        // 7. Custom HTML / JS Presenter
        $customHtml = <<<'HTML'
<div style="max-width:640px;margin:0 auto;font-family:Inter,system-ui,sans-serif;">
  <h2 id="title" style="margin:0 0 8px;font-size:20px;color:#192036;">Loading museum item…</h2>
  <p id="meta" style="margin:0 0 12px;font-size:13px;color:#475569;"></p>
  <img id="photo" style="width:100%;max-height:380px;object-fit:contain;background:#f1f5f9;display:none;margin-bottom:14px;" />
  <div style="display:flex;gap:8px;flex-wrap:wrap;">
    <button onclick="window.pybossaSave({ assessment: 'High Priority' })" style="padding:10px 16px;background:#2c1f6d;color:#fff;border:none;font-weight:600;">High Priority</button>
    <button onclick="window.pybossaSave({ assessment: 'Standard' })" style="padding:10px 16px;background:#f59e0b;color:#0f172b;border:none;font-weight:600;">Standard</button>
    <button onclick="window.pybossaSave({ assessment: 'Needs Conservation' })" style="padding:10px 16px;background:#334155;color:#fff;border:none;font-weight:600;">Needs Conservation</button>
    <button onclick="window.pybossaSkip()" style="padding:10px 14px;margin-left:auto;background:#fff;border:1px solid #cbd5e1;">Skip</button>
  </div>
</div>
<script>
  const info = (window.PYBOSSA_TASK && window.PYBOSSA_TASK.info) || {};
  document.getElementById('title').textContent = info.title || 'Museum Artefact';
  document.getElementById('meta').textContent = [info.date, info.place, info.license].filter(Boolean).join(' · ');
  if (info.image_url) {
    const img = document.getElementById('photo');
    img.src = info.image_url;
    img.style.display = 'block';
  }
</script>
HTML;

        $this->seedDemoProject($owner, [
            'short_name' => 'demo-custom-html',
            'name' => 'Demo: Custom HTML / JS Presenter',
            'description' => 'Sandboxed custom HTML/JS presenter using window.PYBOSSA_TASK and window.pybossaSave() with live V&A Museum records.',
            'license' => 'CC-BY-4.0',
            'presenter_type' => 'custom_html',
            'presenter_config' => [
                'html' => $customHtml,
            ],
        ], $vnaItems);
    }

    /**
     * @param  array<string, mixed>  $attrs
     * @param  list<array<string, mixed>>  $tasks
     */
    private function seedDemoProject(User $owner, array $attrs, array $tasks): void
    {
        $project = Project::updateOrCreate(
            ['short_name' => $attrs['short_name']],
            [
                'owner_id' => $owner->id,
                'name' => $attrs['name'],
                'description' => $attrs['description'],
                'license' => $attrs['license'],
                'presenter_type' => $attrs['presenter_type'],
                'presenter_config' => $attrs['presenter_config'],
                'theme' => 'default',
                'published' => true,
                'allow_anonymous_contributors' => true,
                'n_answers_default' => 3,
            ]
        );

        $stage = ProjectStage::firstOrCreate(
            ['project_id' => $project->id, 'slug' => 'primary'],
            [
                'name' => 'Primary Stage',
                'position' => 1,
                'presenter_type' => $attrs['presenter_type'],
                'presenter_config' => $attrs['presenter_config'],
                'enabled' => true,
            ]
        );

        if ($project->tasks()->count() > 0) {
            return;
        }

        foreach ($tasks as $info) {
            Task::create([
                'project_id' => $project->id,
                'stage_id' => $stage->id,
                'state' => 'ongoing',
                'n_answers' => 3,
                'priority_0' => 0.0,
                'source_uri' => $info['source_uri'] ?? $info['image_url'] ?? $info['model_url'] ?? null,
                'license' => $info['license'] ?? $project->license,
                'info' => $info,
            ]);
        }
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function safeFetch(callable $fn): array
    {
        try {
            return $fn();
        } catch (\Throwable) {
            return [];
        }
    }
}
