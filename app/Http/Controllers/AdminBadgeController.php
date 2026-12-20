<?php

namespace App\Http\Controllers;

use App\Models\Badge;
use App\Models\User;
use App\Services\OpenBadgesService;
use App\Services\PresenterTemplateRegistry;
use Closure;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;

class AdminBadgeController extends Controller
{
    public function index(Request $request, PresenterTemplateRegistry $templates, OpenBadgesService $badges): Response
    {
        $this->ensureAdmin($request);

        return Inertia::render('Admin/Badges', [
            'badges' => Badge::whereNull('project_id')->withCount('assertions')->orderBy('name')->get(),
            'hasMissingStarterBadges' => $badges->hasMissingStarterBadges(),
            'templates' => collect($templates->all())->map(fn (array $template) => [
                'slug' => $template['slug'],
                'name' => $template['name'],
                'category' => $template['category'],
            ])->values(),
            'locales' => array_values(config('citsci.locales')),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $this->ensureAdmin($request);
        $data = $this->validatedBadge($request);
        Badge::create($data);

        return back()->with('success', __('Badge created.'));
    }

    public function update(Request $request, Badge $badge): RedirectResponse
    {
        $this->ensureAdmin($request);
        abort_if($badge->project_id !== null, 404);
        $badge->update($this->validatedBadge($request, $badge));

        return back()->with('success', __('Badge updated. Existing assertions use the updated badge details.'));
    }

    public function starters(Request $request, OpenBadgesService $badges): RedirectResponse
    {
        $this->ensureAdmin($request);
        $badges->ensureStarterBadges();

        return back()->with('success', __('Starter badges are available; existing badge settings were preserved.'));
    }

    public function award(Request $request, Badge $badge, OpenBadgesService $badges): RedirectResponse
    {
        $this->ensureAdmin($request);
        abort_if($badge->project_id !== null, 404);
        $data = $request->validate([
            'email' => ['required', 'email', 'max:255', 'exists:users,email'],
        ]);
        $user = User::where('email', $data['email'])->firstOrFail();
        $assertion = $badges->awardBadge($user, $badge, evidenceUrl: url('/badges'));

        return back()->with('success', $assertion->wasRecentlyCreated ? __('Badge awarded.') : __('This user already has this badge.'));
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
            'threshold_runs' => [Rule::requiredIf($request->input('award_mode') === 'automatic'), 'nullable', 'integer', 'min:1', 'max:2147483647'],
            'rule_type' => ['nullable', Rule::in(['contributions', 'template_category', 'selected_templates', 'distinct_templates', 'distinct_categories'])],
            'template_category' => $request->input('award_mode') === 'automatic' && $request->input('rule_type') === 'template_category'
                ? ['required', 'string', 'max:100', 'exists:presenter_templates,category'] : ['exclude'],
            'template_slugs' => $request->input('award_mode') === 'automatic' && $request->input('rule_type') === 'selected_templates'
                ? ['required', 'array', 'min:1', 'max:200'] : ['exclude'],
            'template_slugs.*' => $request->input('award_mode') === 'automatic' && $request->input('rule_type') === 'selected_templates'
                ? ['string', 'distinct', 'exists:presenter_templates,slug'] : ['exclude'],
            'translations' => ['nullable', 'array:'.implode(',', array_keys(config('citsci.locales')))],
            'translations.*' => ['array:name,description,criteria'],
            'translations.*.name' => ['nullable', 'string', 'max:255'],
            'translations.*.description' => ['nullable', 'string', 'max:5000'],
            'translations.*.criteria' => ['nullable', 'string', 'max:5000'],
        ];
        if (! $badge) {
            $rules['slug'] = ['required', 'string', 'max:100', 'regex:/^[a-z0-9]+(?:-[a-z0-9]+)*$/', 'unique:badges,slug'];
        }

        $data = $request->validate($rules);
        $data['threshold_runs'] = $data['award_mode'] === 'automatic' ? (int) $data['threshold_runs'] : 0;
        $data['rule_type'] = $data['award_mode'] === 'automatic' ? ($data['rule_type'] ?? 'contributions') : 'contributions';
        $data['template_category'] = $data['rule_type'] === 'template_category' ? $data['template_category'] : null;
        $data['template_slugs'] = $data['rule_type'] === 'selected_templates' ? $data['template_slugs'] : null;
        unset($data['award_mode']);

        return $data;
    }

    private function ensureAdmin(Request $request): void
    {
        abort_unless($request->user()?->isAdmin(), 403);
    }
}
