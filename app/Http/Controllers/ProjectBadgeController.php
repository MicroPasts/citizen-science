<?php

namespace App\Http\Controllers;

use App\Models\Badge;
use App\Models\Project;
use App\Models\User;
use App\Services\OpenBadgesService;
use Closure;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class ProjectBadgeController extends Controller
{
    public function store(Request $request, Project $project): RedirectResponse
    {
        $this->ensureManager($request, $project);
        $data = $this->validatedBadge($request);
        $slug = Str::slug($project->short_name.'-'.$data['slug']);

        if (Badge::where('slug', $slug)->exists()) {
            return back()->withErrors(['slug' => __('A badge with this identifier already exists for this project.')]);
        }

        $project->badges()->create([
            ...$data,
            'slug' => $slug,
            'issuer_name' => $project->owner?->name ?: config('app.name'),
            'issuer_url' => $project->website_url ?: url("/projects/{$project->short_name}"),
        ]);

        return back()->with('success', __('Project badge created.'));
    }

    public function update(Request $request, Project $project, Badge $badge): RedirectResponse
    {
        $this->ensureProjectBadge($request, $project, $badge);
        $badge->update($this->validatedBadge($request, $badge));

        return back()->with('success', __('Project badge updated. Existing awards are unchanged.'));
    }

    public function award(Request $request, Project $project, Badge $badge, OpenBadgesService $badges): RedirectResponse
    {
        $this->ensureProjectBadge($request, $project, $badge);
        $data = $request->validate([
            'email' => ['required', 'email', 'max:255', 'exists:users,email'],
        ]);
        $user = User::where('email', $data['email'])->firstOrFail();
        $assertion = $badges->awardBadge(
            $user,
            $badge,
            $project,
            url("/projects/{$project->short_name}/contribute")
        );

        return back()->with('success', $assertion->wasRecentlyCreated
            ? __('Project badge awarded.')
            : __('This user already has this badge.'));
    }

    /**
     * @return array<string, mixed>
     */
    private function validatedBadge(Request $request, ?Badge $badge = null): array
    {
        $rules = [
            'name' => ['required', 'string', 'max:255'],
            'description' => ['required', 'string', 'max:5000'],
            'criteria' => ['required', 'string', 'max:5000'],
            'icon' => ['nullable', 'string', 'max:255', function (string $attribute, mixed $value, Closure $fail) use ($badge): void {
                if (! is_string($value) || ($badge && $value === $badge->icon)) {
                    return;
                }

                $local = str_starts_with($value, '/') && ! str_starts_with($value, '//')
                    && ! str_contains($value, '\\') && ! preg_match('/\s/', $value);
                $remote = filter_var($value, FILTER_VALIDATE_URL)
                    && in_array(parse_url($value, PHP_URL_SCHEME), ['http', 'https'], true);

                if (! $local && ! $remote) {
                    $fail(__('The icon must be a local path or an HTTP(S) URL.'));
                }
            }],
            'award_mode' => ['required', Rule::in(['automatic', 'manual'])],
            'threshold_runs' => [
                Rule::requiredIf($request->input('award_mode') === 'automatic'),
                'nullable',
                'integer',
                'min:1',
                'max:2147483647',
            ],
            'translations' => ['nullable', 'array:'.implode(',', array_keys(config('citsci.locales')))],
            'translations.*' => ['array:name,description,criteria'],
            'translations.*.name' => ['nullable', 'string', 'max:255'],
            'translations.*.description' => ['nullable', 'string', 'max:5000'],
            'translations.*.criteria' => ['nullable', 'string', 'max:5000'],
        ];

        if (! $badge) {
            $rules['slug'] = [
                'required',
                'string',
                'max:100',
                'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/',
            ];
        }

        $data = $request->validate($rules);
        $data['threshold_runs'] = $data['award_mode'] === 'automatic' ? (int) $data['threshold_runs'] : 0;
        $data['rule_type'] = 'contributions';
        unset($data['award_mode']);

        return $data;
    }

    private function ensureProjectBadge(Request $request, Project $project, Badge $badge): void
    {
        $this->ensureManager($request, $project);
        abort_unless($badge->project_id === $project->id, 404);
    }

    private function ensureManager(Request $request, Project $project): void
    {
        abort_unless($project->canBeManagedBy($request->user()), 403);
    }
}
