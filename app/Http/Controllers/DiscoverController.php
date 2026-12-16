<?php

namespace App\Http\Controllers;

use App\Models\Project;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DiscoverController extends Controller
{
    public function index(Request $request): Response
    {
        $payload = $this->runSearch($request);

        return Inertia::render('Discover', $payload);
    }

    public function api(Request $request): JsonResponse
    {
        return response()->json($this->runSearch($request));
    }

    /**
     * @return array<string, mixed>
     */
    private function runSearch(Request $request): array
    {
        $q = trim((string) $request->query('q', ''));
        $template = trim((string) $request->query('template', ''));
        $license = trim((string) $request->query('license', ''));
        $engine = 'meilisearch';
        $results = null;

        if (config('scout.driver') === 'meilisearch') {
            try {
                $builder = Project::search($q);
                $builder->where('visibility', 'public');
                if ($template !== '') {
                    $builder->where('template', $template);
                }
                if ($license !== '') {
                    $builder->where('license', $license);
                }

                $results = $builder->query(fn ($eloquent) => $eloquent->with('owner:id,name')->withCount(['tasks', 'taskRuns']))
                    ->take(24)
                    ->get();
            } catch (\Throwable) {
                $results = null;
            }
        }

        if ($results === null) {
            $engine = 'pgsql-fallback';
            $results = Project::query()
                ->where('visibility', 'public')
                ->when($q !== '', function ($query) use ($q) {
                    $query->where(function ($sub) use ($q) {
                        $sub->where('name', 'ilike', "%{$q}%")
                            ->orWhere('description', 'ilike', "%{$q}%");
                    });
                })
                ->when($template !== '', fn ($query) => $query->whereRaw("presenter_config->>'template' = ?", [$template]))
                ->when($license !== '', fn ($query) => $query->where('license', $license))
                ->with('owner:id,name')
                ->withCount(['tasks', 'taskRuns'])
                ->latest()
                ->limit(24)
                ->get();
        }

        return [
            'engine' => $engine,
            'filters' => [
                'q' => $q,
                'template' => $template,
                'license' => $license,
            ],
            'results' => $results->values(),
        ];
    }
}
