<?php

namespace App\Http\Controllers;

use App\Models\PresenterTemplate;
use App\Models\Project;
use App\Services\PresenterTemplateRegistry;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class DiscoverController extends Controller
{
    public function index(Request $request, PresenterTemplateRegistry $registry): Response
    {
        $payload = $this->runSearch($request);
        $payload['availableTemplates'] = function () use ($registry): array {
            if (! PresenterTemplate::query()->exists()) {
                $registry->enabled();
            }

            $usedTemplates = Project::query()
                ->where('visibility', 'public')
                ->selectRaw("presenter_config->>'template'");

            return PresenterTemplate::query()
                ->where('is_enabled', true)
                ->whereIn('slug', $usedTemplates)
                ->orderBy('category')
                ->orderBy('name')
                ->get(['slug', 'name'])
                ->toArray();
        };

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
        $paginator = null;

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

                $paginator = $builder->query(fn ($eloquent) => $eloquent->where('visibility', 'public')->with('owner:id,name')->withCount([
                    'tasks' => fn ($query) => $query->whereDoesntHave('taskCalibration', fn ($q) => $q->where('is_honeypot', true)),
                    'taskRuns' => fn ($query) => $query->where('is_calibration', false),
                    'tasks as completed_tasks_count' => fn ($query) => $query
                        ->whereDoesntHave('taskCalibration', fn ($q) => $q->where('is_honeypot', true))
                        ->where('state', 'completed'),
                ]))
                    ->paginate(20)
                    ->withQueryString();
            } catch (\Throwable) {
                $paginator = null;
            }
        }

        if ($paginator === null) {
            $engine = 'pgsql-fallback';
            $paginator = Project::query()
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
                ->withCount([
                    'tasks' => fn ($query) => $query->whereDoesntHave('taskCalibration', fn ($q) => $q->where('is_honeypot', true)),
                    'taskRuns' => fn ($query) => $query->where('is_calibration', false),
                    'tasks as completed_tasks_count' => fn ($query) => $query
                        ->whereDoesntHave('taskCalibration', fn ($q) => $q->where('is_honeypot', true))
                        ->where('state', 'completed'),
                ])
                ->latest()
                ->paginate(20)
                ->withQueryString();
        }

        $paginatedArray = $paginator->toArray();

        return [
            'engine' => $engine,
            'filters' => [
                'q' => $q,
                'template' => $template,
                'license' => $license,
            ],
            'results' => $paginator->getCollection()->values(),
            'pagination' => [
                'current_page' => $paginatedArray['current_page'] ?? 1,
                'last_page' => $paginatedArray['last_page'] ?? 1,
                'per_page' => $paginatedArray['per_page'] ?? 20,
                'total' => $paginatedArray['total'] ?? 0,
                'from' => $paginatedArray['from'] ?? null,
                'to' => $paginatedArray['to'] ?? null,
                'links' => $paginatedArray['links'] ?? [],
            ],
        ];
    }
}
