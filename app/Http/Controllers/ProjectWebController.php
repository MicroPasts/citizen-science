<?php

namespace App\Http\Controllers;

use App\Importers\FlickrAlbumImporter;
use App\Importers\GenericApiImporter;
use App\Importers\IiifChangeDiscoveryImporter;
use App\Importers\IiifManifestImporter;
use App\Importers\ImageUrlListImporter;
use App\Importers\LinkedArtImporter;
use App\Importers\MuseumApiImporter;
use App\Importers\NhleImporter;
use App\Jobs\ImportMuseumSearchPage;
use App\Jobs\ImportNhlePage;
use App\Jobs\ImportTasksFromCsv;
use App\Jobs\ImportTasksFromGoogle;
use App\Jobs\ImportTasksFromJson;
use App\Jobs\RunTaskImporter;
use App\Models\AuditLog;
use App\Models\PresenterTemplate;
use App\Models\Project;
use App\Models\ProjectInvitation;
use App\Models\Task;
use App\Models\TaskRun;
use App\Models\User;
use App\Services\PresenterTemplateRegistry;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class ProjectWebController extends Controller
{
    public function create(Request $request, PresenterTemplateRegistry $registry): Response
    {
        abort_unless($request->user()?->canCreateProjects(), 403);

        return Inertia::render('Projects/Create', [
            'availableTemplates' => $registry->enabled(),
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        abort_unless($request->user()?->canCreateProjects(), 403);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'short_name' => ['nullable', 'string', 'max:100', 'alpha_dash', 'unique:projects,short_name'],
            'description' => ['nullable', 'string', 'max:1000'],
            'theme' => ['nullable', 'string', 'max:64'],
            'license' => ['nullable', 'string', 'max:64'],
            'presenter_type' => ['nullable', 'in:react,custom_html'],
            'presenter_config' => ['nullable', 'array'],
            'n_answers_default' => ['required', 'integer', 'min:1', 'max:1000'],
            'allow_anonymous_contributors' => ['boolean'],
            'published' => ['boolean'],
            'default_locale' => ['nullable', 'string', 'max:12'],
            'translations' => ['nullable', 'array'],
        ]);
        $this->validateOwnedTemplate($validated['presenter_config'] ?? null, $request->user());

        $shortName = ($validated['short_name'] ?? null) ?: Str::slug($validated['name']);
        if (Project::where('short_name', $shortName)->exists()) {
            $shortName .= '-'.Str::lower(Str::random(4));
        }

        $project = Project::create([
            'owner_id' => $request->user()->id,
            'name' => $validated['name'],
            'short_name' => $shortName,
            'description' => $validated['description'] ?? null,
            'theme' => $validated['theme'] ?? 'default',
            'license' => $validated['license'] ?? 'CC-BY-4.0',
            'n_answers_default' => $validated['n_answers_default'],
            'allow_anonymous_contributors' => $validated['allow_anonymous_contributors'] ?? true,
            'published' => $validated['published'] ?? false,
            'visibility' => ($validated['published'] ?? false) ? 'public' : 'draft',
            'presenter_type' => $validated['presenter_type'] ?? 'react',
            'presenter_config' => $validated['presenter_config'] ?? ['template' => 'image_classification'],
            'default_locale' => $validated['default_locale'] ?? config('citsci.default_locale', 'en'),
            'translations' => $validated['translations'] ?? null,
        ]);

        return redirect()
            ->route('projects.manage', $project)
            ->with('success', 'Project created! You can now import tasks.');
    }

    public function manage(Request $request, Project $project): Response
    {
        abort_unless($project->canBeManagedBy($request->user()), 403);

        $project->loadCount([
            'tasks',
            'tasks as completed_tasks_count' => fn ($q) => $q->where('state', 'completed'),
            'taskRuns',
            'results',
        ]);
        $project->load([
            'invitations' => fn ($q) => $q->latest(),
            'collaborators:id,name,email,avatar_url',
            'survey',
            'badges' => fn ($query) => $query->withCount('assertions'),
        ]);
        $project->loadCount([
            'surveyResponses as survey_responses_count' => fn ($q) => $q->where('opted_out', false),
        ]);

        $taskSearch = trim((string) $request->query('task_search', ''));

        $tasks = $project->tasks()
            ->when($taskSearch !== '', function ($q) use ($taskSearch) {
                $q->where(function ($sub) use ($taskSearch) {
                    if (ctype_digit($taskSearch)) {
                        $sub->orWhere('id', (int) $taskSearch);
                    }
                    $sub->orWhere('source_uri', 'ilike', "%{$taskSearch}%")
                        ->orWhereRaw('info::text ILIKE ?', ["%{$taskSearch}%"]);
                });
            })
            ->withCount('taskRuns')
            ->latest('id')
            ->paginate(25, ['id', 'state', 'n_answers', 'source_uri', 'license', 'info', 'created_at'], 'tasks_page')
            ->withQueryString();

        $infoKeys = [];
        $flatten = function (array $data, string $prefix, int $depth) use (&$flatten, &$infoKeys): void {
            foreach ($data as $key => $value) {
                $path = $prefix.$key;
                if (isset($infoKeys[$path])) {
                    continue;
                }
                if (is_array($value) && $depth < 3 && $value !== []) {
                    $flatten($value, $path.'.', $depth + 1);
                } elseif (is_scalar($value) || $value === null) {
                    $infoKeys[$path] = mb_substr((string) $value, 0, 120);
                } else {
                    $infoKeys[$path] = '[list]';
                }
            }
        };
        foreach ($project->tasks()->latest('id')->limit(50)->pluck('info') as $info) {
            $flatten((array) $info, '', 0);
        }

        return Inertia::render('Projects/Manage', [
            'infoKeys' => (object) $infoKeys,
            'project' => $project,
            'tasks' => $tasks,
            'taskSearch' => $taskSearch,
            'availableTemplates' => app(PresenterTemplateRegistry::class)->availableForOwner($request->user()->id),
            'templateCategories' => array_values(array_unique(array_column(app(PresenterTemplateRegistry::class)->all(), 'category'))),
            'locales' => array_values(config('citsci.locales')),
        ]);
    }

    public function update(Request $request, Project $project): RedirectResponse
    {
        abort_unless($project->canBeManagedBy($request->user()), 403);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'description' => ['nullable', 'string', 'max:1000'],
            'logo_url' => ['nullable', 'string', 'max:2048'],
            'website_url' => ['nullable', 'url', 'max:2048'],
            'intro_media_url' => [
                'nullable',
                'url:http,https',
                'max:2048',
                function (string $attribute, mixed $value, \Closure $fail) {
                    if (! is_string($value) || trim($value) === '') {
                        return;
                    }
                    $host = strtolower((string) parse_url($value, PHP_URL_HOST));
                    $path = strtolower((string) parse_url($value, PHP_URL_PATH));
                    $isYouTube = in_array($host, ['youtube.com', 'www.youtube.com', 'youtu.be', 'www.youtube-nocookie.com'], true);
                    $isVimeo = in_array($host, ['vimeo.com', 'www.vimeo.com', 'player.vimeo.com'], true);
                    $isDirectMedia = (bool) preg_match('/\.(mp4|webm|ogv|mp3|ogg|wav|m4a)$/', $path);

                    if (! $isYouTube && ! $isVimeo && ! $isDirectMedia) {
                        $fail('Intro media must be a YouTube/Vimeo URL or a direct video/audio file (.mp4, .webm, .mp3, .ogg, .wav, .m4a).');
                    }
                },
            ],
            'attribution' => ['nullable', 'string', 'max:500'],
            'goal_description' => ['nullable', 'string', 'max:3000'],
            'announcement_message' => ['nullable', 'string', 'max:1000'],
            'announcement_level' => ['nullable', 'string', 'in:info,warning,success'],
            'help_steps' => ['nullable', 'array'],
            'pre_enrichment' => ['nullable', 'array'],
            'pre_enrichment.gemini_htr' => ['nullable', 'boolean'],
            'pre_enrichment.gemini_vision_tags' => ['nullable', 'boolean'],
            'pre_enrichment.htr_prompt' => ['nullable', 'string', 'max:1000'],
            'pre_enrichment.webhook_url' => ['nullable', 'url', 'max:2048'],
            'theme' => ['nullable', 'string', 'max:64'],
            'visibility' => ['nullable', 'in:public,unlisted,invite_only,draft'],
            'featured' => ['nullable', 'boolean'],
            'theme_tokens' => ['nullable', 'array'],
            'theme_tokens.bg' => ['nullable', 'string', 'max:32'],
            'theme_tokens.fg' => ['nullable', 'string', 'max:32'],
            'theme_tokens.accent' => ['nullable', 'string', 'max:32'],
            'theme_tokens.surface' => ['nullable', 'string', 'max:32'],
            'presenter_type' => ['nullable', 'in:react,custom_html'],
            'presenter_config' => ['nullable', 'array'],
            'n_answers_default' => ['required', 'integer', 'min:1', 'max:1000'],
            'allow_anonymous_contributors' => ['boolean'],
            'task_search_enabled' => ['boolean'],
            'honeypots' => ['nullable', 'array'],
            'honeypots.enabled' => ['nullable', 'boolean'],
            'honeypots.initial_window' => ['nullable', 'integer', 'min:1', 'max:100'],
            'honeypots.ongoing_rate' => ['nullable', 'numeric', 'min:0', 'max:1'],
            'honeypots.max_per_user' => ['nullable', 'integer', 'min:1', 'max:1000'],
            'published' => ['boolean'],
            'default_locale' => ['nullable', 'string', 'max:12'],
            'translations' => ['nullable', 'array'],
        ]);
        $this->validateOwnedTemplate($validated['presenter_config'] ?? null, $request->user(), $project);

        if (isset($validated['visibility'])) {
            $validated['published'] = $validated['visibility'] === 'public';
        }
        if (array_key_exists('featured', $validated) && ! $request->user()?->isAdmin()) {
            unset($validated['featured']);
        }

        $info = $project->info ?? [];
        if (array_key_exists('theme_tokens', $validated)) {
            $tokens = array_filter($validated['theme_tokens'] ?? [], fn ($v) => filled($v));
            $info['theme_tokens'] = $tokens ?: null;
        }
        if (array_key_exists('pre_enrichment', $validated)) {
            $info['pre_enrichment'] = $validated['pre_enrichment'];
        }
        if (array_key_exists('task_search_enabled', $validated)) {
            $info['task_search_enabled'] = (bool) $validated['task_search_enabled'];
        }
        if (array_key_exists('honeypots', $validated)) {
            $info['honeypots'] = [
                'enabled' => (bool) ($validated['honeypots']['enabled'] ?? false),
                'initial_window' => (int) ($validated['honeypots']['initial_window'] ?? 5),
                'ongoing_rate' => (float) ($validated['honeypots']['ongoing_rate'] ?? 0.05),
                'max_per_user' => (int) ($validated['honeypots']['max_per_user'] ?? 20),
            ];
        }
        unset($validated['theme_tokens'], $validated['pre_enrichment'], $validated['task_search_enabled'], $validated['honeypots']);
        $validated['info'] = $info;

        $project->update($validated);

        return back()->with('success', 'Project settings updated.');
    }

    private function validateOwnedTemplate(?array $config, User $user, ?Project $project = null): void
    {
        $slug = $config['template'] ?? null;
        if (! is_string($slug) || ! str_starts_with($slug, 'owned_')) {
            return;
        }
        if ($project && ($project->presenter_config['template'] ?? null) === $slug) {
            return;
        }
        if (! PresenterTemplate::where('slug', $slug)->where('is_custom', true)->where('owner_id', $user->id)->exists()) {
            throw ValidationException::withMessages(['presenter_config.template' => 'This template is not available to you.']);
        }
    }

    public function uploadFeatureImage(Request $request, Project $project): RedirectResponse
    {
        abort_unless($project->canBeManagedBy($request->user()), 403);

        $request->validate([
            'feature_image' => [
                'required',
                'file',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:2048',
            ],
        ]);

        $disk = (string) env('AVATAR_DISK', 'public');
        $file = $request->file('feature_image');
        $ext = strtolower($file->extension() ?: 'png');
        $filename = Str::uuid()->toString().'.'.$ext;
        $path = $file->storeAs('project-feature-images', $filename, $disk);

        if ($project->feature_image_path) {
            Storage::disk($disk)->delete($project->feature_image_path);
        }

        $project->update(['feature_image_path' => $path]);

        return back()->with('success', 'Feature image updated.');
    }

    public function deleteFeatureImage(Request $request, Project $project): RedirectResponse
    {
        abort_unless($project->canBeManagedBy($request->user()), 403);

        $disk = (string) env('AVATAR_DISK', 'public');
        if ($project->feature_image_path) {
            Storage::disk($disk)->delete($project->feature_image_path);
        }
        $project->update(['feature_image_path' => null]);

        return back()->with('success', 'Feature image removed.');
    }

    public function uploadLogo(Request $request, Project $project): RedirectResponse
    {
        abort_unless($project->canBeManagedBy($request->user()), 403);

        $request->validate([
            'logo' => [
                'required',
                'file',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:2048',
                'dimensions:max_width=2048,max_height=2048',
            ],
        ]);

        $disk = (string) env('AVATAR_DISK', 'public');
        $file = $request->file('logo');
        $ext = strtolower($file->extension() ?: 'png');
        $filename = Str::uuid()->toString().'.'.$ext;
        $path = $file->storeAs('project-logos', $filename, $disk);

        $this->deleteStoredLogo($project);
        $url = $disk === 'public' ? '/storage/'.$path : Storage::disk($disk)->url($path);
        $project->update(['logo_url' => $url]);

        return back()->with('success', 'Project logo uploaded safely.');
    }

    public function deleteLogo(Request $request, Project $project): RedirectResponse
    {
        abort_unless($project->canBeManagedBy($request->user()), 403);

        $this->deleteStoredLogo($project);
        $project->update(['logo_url' => null]);

        return back()->with('success', 'Project logo removed.');
    }

    private function deleteStoredLogo(Project $project): void
    {
        if ($project->logo_url && str_starts_with($project->logo_url, '/storage/project-logos/')) {
            $relative = ltrim(Str::after($project->logo_url, '/storage/'), '/');
            Storage::disk('public')->delete($relative);
        }
    }

    public function addCollaborator(Request $request, Project $project): RedirectResponse
    {
        abort_unless($project->canBeManagedBy($request->user()), 403);

        $validated = $request->validate([
            'email' => ['required', 'email'],
        ]);

        $collaborator = User::whereRaw('LOWER(email) = ?', [strtolower($validated['email'])])->first();
        if (! $collaborator) {
            return back()->withErrors(['collaborator_email' => 'No registered account found with that email address.']);
        }

        if ($collaborator->id === $project->owner_id) {
            return back()->with('error', "{$collaborator->name} is already the primary owner of this project.");
        }

        $project->collaborators()->syncWithoutDetaching([
            $collaborator->id => ['role' => 'co_creator'],
        ]);

        return back()->with('success', "Added {$collaborator->name} as a co-creator.");
    }

    public function removeCollaborator(Request $request, Project $project, User $user): RedirectResponse
    {
        abort_unless($project->canBeManagedBy($request->user()), 403);

        $project->collaborators()->detach($user->id);

        return back()->with('success', "Removed {$user->name} from project co-creators.");
    }

    public function destroy(Request $request, Project $project): RedirectResponse
    {
        abort_unless($project->canBeManagedBy($request->user()), 403);

        $name = $project->name;
        $project->delete();

        return redirect()->route('dashboard')->with('success', "Deleted project: {$name}.");
    }

    public function destroyAllTasks(Request $request, Project $project): RedirectResponse
    {
        abort_unless($project->canBeManagedBy($request->user()), 403);

        $deleted = $project->tasks()->delete();

        if ($deleted > 0) {
            $project->broadcastTaskCountsChanged();
        }

        return back()->with('success', "Deleted {$deleted} tasks from {$project->name}.");
    }

    public function inviteUser(Request $request, Project $project): RedirectResponse
    {
        abort_unless($project->canBeManagedBy($request->user()), 403);

        $validated = $request->validate([
            'email' => ['required', 'email', 'max:255'],
        ]);

        $email = strtolower(trim($validated['email']));

        ProjectInvitation::firstOrCreate(
            ['project_id' => $project->id, 'email' => $email],
            ['invited_by' => $request->user()->id]
        );

        return back()->with('success', "Invited {$email} to {$project->name}.");
    }

    public function revokeInvitation(Request $request, Project $project, ProjectInvitation $invitation): RedirectResponse
    {
        abort_unless($project->canBeManagedBy($request->user()), 403);
        abort_unless($invitation->project_id === $project->id, 404);

        $email = $invitation->email;
        $invitation->delete();

        return back()->with('success', "Revoked invitation for {$email}.");
    }

    public function importCsv(Request $request, Project $project): RedirectResponse
    {
        abort_unless($project->owner_id === $request->user()->id, 403);

        $validated = $request->validate([
            'file' => ['required', 'file', 'mimes:csv,txt', 'max:51200'],
            'n_answers' => ['nullable', 'integer', 'min:1'],
            'max_records' => ['nullable', 'integer', 'min:1', 'max:100000'],
        ]);

        $path = $validated['file']->store('imports', config('filesystems.imports'));
        ImportTasksFromCsv::dispatch(
            $project->id,
            $path,
            $validated['n_answers'] ?? null,
            $validated['max_records'] ?? null,
            $validated['field_map'] ?? [],
            $validated['image_path'] ?? null,
        );

        return back()->with('success', 'CSV import queued! Tasks will appear shortly.');
    }

    public function importJson(Request $request, Project $project): RedirectResponse
    {
        abort_unless($project->owner_id === $request->user()->id, 403);

        $validated = $request->validate([
            'file' => ['required', 'file', 'mimes:json,txt', 'max:51200'],
            'n_answers' => ['nullable', 'integer', 'min:1'],
            'max_records' => ['nullable', 'integer', 'min:1', 'max:100000'],
        ]);

        $path = $validated['file']->store('imports', config('filesystems.imports'));
        ImportTasksFromJson::dispatch(
            $project->id,
            $path,
            $validated['n_answers'] ?? null,
            $validated['max_records'] ?? null,
            $validated['field_map'] ?? [],
            $validated['image_path'] ?? null,
        );

        return back()->with('success', 'JSON import queued! Tasks will appear shortly.');
    }

    public function importGoogle(Request $request, Project $project): RedirectResponse
    {
        abort_unless($project->owner_id === $request->user()->id, 403);

        $validated = $request->validate([
            'source_type' => ['required', 'in:sheet,doc'],
            'document_id' => ['required', 'string', 'max:255'],
            'gid' => ['nullable', 'string', 'max:64'],
            'access_token' => ['nullable', 'string'],
            'n_answers' => ['nullable', 'integer', 'min:1'],
            'max_records' => ['nullable', 'integer', 'min:1', 'max:100000'],
        ]);

        ImportTasksFromGoogle::dispatch(
            $project->id,
            $validated['source_type'],
            $validated['document_id'],
            $validated['access_token'] ?? null,
            $validated['gid'] ?? null,
            $validated['n_answers'] ?? null,
            $validated['max_records'] ?? null,
        );

        return back()->with('success', 'Google '.ucfirst($validated['source_type']).' import queued!');
    }

    public function importIiif(Request $request, Project $project): RedirectResponse
    {
        abort_unless($project->owner_id === $request->user()->id, 403);

        $validated = $request->validate([
            'manifest_url' => ['required', 'url', 'max:2048'],
            'question' => ['nullable', 'string', 'max:500'],
            'n_answers' => ['nullable', 'integer', 'min:1'],
            'max_records' => ['nullable', 'integer', 'min:1', 'max:100000'],
        ]);

        RunTaskImporter::dispatch(
            $project->id,
            IiifManifestImporter::class,
            $validated,
            $validated['n_answers'] ?? null,
        );

        return back()->with('success', 'IIIF Manifest import queued! Canvases will appear as tasks shortly.');
    }

    public function importLinkedArt(Request $request, Project $project): RedirectResponse
    {
        abort_unless($project->owner_id === $request->user()->id, 403);

        $validated = $request->validate([
            'url' => ['nullable', 'url', 'max:2048', 'required_without_all:file,files'],
            'file' => ['nullable', 'file', 'mimes:json,txt', 'max:51200'],
            'files' => ['nullable', 'array'],
            'files.*' => ['file', 'mimes:json,txt', 'max:51200'],
            'question' => ['nullable', 'string', 'max:500'],
            'n_answers' => ['nullable', 'integer', 'min:1'],
            'max_records' => ['nullable', 'integer', 'min:1', 'max:100000'],
            'field_map' => ['nullable', 'array', 'max:100'],
            'field_map.*' => ['string', 'max:255'],
            'image_path' => ['nullable', 'string', 'max:255'],
        ]);

        $config = [
            'url' => $validated['url'] ?? null,
            'question' => $validated['question'] ?? null,
            'max_records' => $validated['max_records'] ?? config('imports.default_max_records'),
            'field_map' => $validated['field_map'] ?? [],
            'image_path' => $validated['image_path'] ?? null,
        ];

        if ($request->hasFile('files')) {
            $paths = [];
            foreach ($request->file('files') as $uploaded) {
                $paths[] = $uploaded->store('imports', config('filesystems.imports'));
            }
            $config['storage_paths'] = $paths;
        } elseif ($request->hasFile('file')) {
            $config['storage_path'] = $request->file('file')->store('imports', config('filesystems.imports'));
        }

        RunTaskImporter::dispatch(
            $project->id,
            LinkedArtImporter::class,
            $config,
            $validated['n_answers'] ?? null,
        );

        return back()->with('success', 'Linked Art (JSON-LD) batch import queued!');
    }

    public function importApi(Request $request, Project $project): RedirectResponse
    {
        abort_unless($project->owner_id === $request->user()->id, 403);

        $validated = $request->validate([
            'url' => ['required', 'url', 'max:2048'],
            'items_path' => ['nullable', 'string', 'max:255'],
            'auth_header' => ['nullable', 'string', 'max:512'],
            'question' => ['nullable', 'string', 'max:500'],
            'n_answers' => ['nullable', 'integer', 'min:1'],
            'max_records' => ['nullable', 'integer', 'min:1', 'max:100000'],
        ]);

        RunTaskImporter::dispatch(
            $project->id,
            GenericApiImporter::class,
            $validated,
            $validated['n_answers'] ?? null,
        );

        return back()->with('success', 'REST API import queued!');
    }

    public function previewMuseumApi(Request $request, Project $project, MuseumApiImporter $importer): JsonResponse
    {
        abort_unless($project->owner_id === $request->user()->id, 403);

        $validated = $request->validate([
            'provider' => ['required', 'in:vna,aic,cleveland,met,science_museum,rijksmuseum,smithsonian,europeana,custom'],
            'query' => ['required', 'string', 'max:255'],
            'limit' => ['required', 'integer', 'min:1', 'max:500'],
            'api_key' => ['nullable', 'string', 'max:255'],
            'question' => ['nullable', 'string', 'max:500'],
            'custom_api_url' => ['required_if:provider,custom', 'nullable', 'string', 'max:2048'],
            'items_path' => ['nullable', 'string', 'max:255'],
            'total_path' => ['nullable', 'string', 'max:255'],
            'auth_header' => ['nullable', 'string', 'max:512'],
            'field_map' => ['nullable', 'array', 'max:100'],
            'field_map.*' => ['string', 'max:255'],
            'page' => ['required', 'integer', 'min:0', 'max:10000'],
            'new_search' => ['required', 'boolean'],
            'selection_token' => ['sometimes', 'string', 'size:40'],
            'selected' => ['sometimes', 'array', 'list', 'max:10'],
            'selected.*' => ['required', 'integer', 'min:0', 'max:9', 'distinct'],
        ]);
        $page = (int) $validated['page'];
        $newSearch = $validated['new_search'];
        $selectionToken = $validated['selection_token'] ?? null;
        $selection = $validated['selected'] ?? null;
        unset($validated['page'], $validated['new_search'], $validated['selection_token'], $validated['selected']);
        $key = "museum_preview.{$project->id}";
        $signature = hash('sha256', json_encode($validated, JSON_THROW_ON_ERROR));
        $state = $request->session()->get($key);
        if ($newSearch) {
            $state = ['signature' => $signature, 'approved' => 0, 'approved_keys' => [], 'excluded_keys' => []];
        } elseif (! is_array($state) || ! hash_equals($state['signature'], $signature)) {
            throw ValidationException::withMessages(['query' => 'The search changed or expired. Start a new search.']);
        } elseif (! empty($state['bulk_started'])) {
            throw ValidationException::withMessages(['query' => 'This search is already being imported.']);
        } elseif ($selection !== null) {
            $previous = $state['preview'] ?? null;
            if (! is_array($previous) || ! is_string($selectionToken) || ! hash_equals($previous['token'], $selectionToken)) {
                throw ValidationException::withMessages(['selection_token' => 'This preview has expired. Search again.']);
            }
            $this->rememberMuseumSelection($state, $previous['records'], $selection);
            $request->session()->put($key, $state);
        }

        $remaining = (int) $validated['limit'] - $state['approved'];
        if ($remaining <= 0) {
            throw ValidationException::withMessages(['limit' => 'The import limit has been reached. Start a new search to import more.']);
        }
        $result = $importer->previewPage($validated, $page, 10);
        $records = array_values(array_filter($result['records'], fn (array $record): bool => ! isset($state['approved_keys'][MuseumApiImporter::recordKey($record)])));
        $token = Str::random(40);
        $state['preview'] = ['token' => $token, 'records' => $records, 'provider' => $validated['provider'], 'remaining' => $remaining];
        $request->session()->put($key, $state);

        return response()->json([
            'records' => $records,
            'page' => $page,
            'has_more' => $result['has_more'],
            'total' => $result['total'],
            'total_is_exact' => $result['total_is_exact'],
            'remaining' => $remaining,
            'selected' => array_keys(array_filter($records, fn (array $record): bool => ! isset($state['excluded_keys'][MuseumApiImporter::recordKey($record)]))),
            'token' => $token,
        ]);
    }

    public function importMuseumApi(Request $request, Project $project): JsonResponse
    {
        abort_unless($project->owner_id === $request->user()->id, 403);

        $validated = $request->validate([
            'token' => ['required', 'string', 'size:40'],
            'selected' => ['sometimes', 'required', 'array', 'list', 'max:10'],
            'selected.*' => ['required', 'integer', 'min:0', 'max:9', 'distinct'],
        ]);
        $key = "museum_preview.{$project->id}";
        $state = $request->session()->get($key);
        $preview = $state['preview'] ?? null;
        if (! is_array($preview) || ! is_int($preview['remaining'] ?? null) || ! hash_equals($preview['token'], $validated['token']) || $preview['records'] === []) {
            throw ValidationException::withMessages(['token' => 'This preview has expired or has already been imported. Search again.']);
        }
        $indices = $validated['selected'] ?? array_keys($preview['records']);
        if (count($indices) > $preview['remaining']) {
            throw ValidationException::withMessages(['selected' => 'The selection exceeds the remaining import limit.']);
        }
        $records = $this->rememberMuseumSelection($state, $preview['records'], $indices);
        RunTaskImporter::dispatch(
            $project->id,
            MuseumApiImporter::class,
            ['provider' => $preview['provider'], 'approved_records' => $records],
        );
        $state['approved'] += count($records);
        foreach ($records as $record) {
            $state['approved_keys'][MuseumApiImporter::recordKey($record)] = true;
        }
        $remaining = $preview['remaining'] - count($records);
        $unselected = array_values(array_diff_key($preview['records'], array_fill_keys($indices, true)));
        $token = null;
        if ($remaining > 0 && $unselected !== []) {
            $token = Str::random(40);
            $state['preview'] = ['token' => $token, 'records' => $unselected, 'provider' => $preview['provider'], 'remaining' => $remaining];
        } else {
            unset($state['preview']);
        }
        $request->session()->put($key, $state);

        return response()->json(['queued' => count($records), 'remaining' => $remaining, 'records' => $unselected, 'token' => $token]);
    }

    public function importAllMuseumApi(Request $request, Project $project): JsonResponse
    {
        abort_unless($project->owner_id === $request->user()->id, 403);

        $validated = $request->validate([
            'provider' => ['required', 'in:vna,aic,cleveland,met,science_museum,rijksmuseum,smithsonian,europeana,custom'],
            'query' => ['required', 'string', 'max:255'],
            'limit' => ['required', 'integer', 'min:1', 'max:500'],
            'api_key' => ['nullable', 'string', 'max:255'],
            'question' => ['nullable', 'string', 'max:500'],
            'custom_api_url' => ['required_if:provider,custom', 'nullable', 'string', 'max:2048'],
            'items_path' => ['nullable', 'string', 'max:255'],
            'total_path' => ['nullable', 'string', 'max:255'],
            'auth_header' => ['nullable', 'string', 'max:512'],
            'field_map' => ['nullable', 'array', 'max:100'],
            'field_map.*' => ['string', 'max:255'],
            'token' => ['required', 'string', 'size:40'],
            'selected' => ['present', 'array', 'list', 'max:10'],
            'selected.*' => ['required', 'integer', 'min:0', 'max:9', 'distinct'],
        ]);
        $token = $validated['token'];
        $indices = $validated['selected'];
        unset($validated['token'], $validated['selected']);
        $key = "museum_preview.{$project->id}";
        $state = $request->session()->get($key);
        $preview = $state['preview'] ?? null;
        $signature = hash('sha256', json_encode($validated, JSON_THROW_ON_ERROR));
        if (! is_array($state) || ! empty($state['bulk_started']) || ! hash_equals($state['signature'], $signature)
            || ! is_array($preview) || ! is_int($preview['remaining'] ?? null) || $preview['remaining'] <= 0
            || ! hash_equals($preview['token'], $token)) {
            throw ValidationException::withMessages(['token' => 'This preview has expired or has already been imported. Search again.']);
        }
        $this->rememberMuseumSelection($state, $preview['records'], $indices);
        $excluded = ($state['approved_keys'] ?? []) + ($state['excluded_keys'] ?? []);

        $config = $validated;
        if (! in_array($config['provider'], ['rijksmuseum', 'smithsonian', 'europeana'], true)) {
            unset($config['api_key']);
        }
        ImportMuseumSearchPage::dispatch($project->id, (string) Str::uuid(), $config, $preview['remaining'], $excluded);
        $state['bulk_started'] = true;
        unset($state['preview']);
        $request->session()->put($key, $state);

        return response()->json(['limit' => $validated['limit'], 'remaining' => $preview['remaining']]);
    }

    /** @return list<array<string, mixed>> */
    private function rememberMuseumSelection(array &$state, array $records, array $indices): array
    {
        foreach ($indices as $index) {
            if (! array_key_exists($index, $records)) {
                throw ValidationException::withMessages(['selected' => 'The selection contains a record outside this preview.']);
            }
        }
        $selected = array_fill_keys($indices, true);
        $chosen = [];
        foreach ($records as $index => $record) {
            $key = MuseumApiImporter::recordKey($record);
            if (isset($selected[$index])) {
                unset($state['excluded_keys'][$key]);
                $chosen[] = $record;
            } else {
                $state['excluded_keys'][$key] = true;
            }
        }

        return $chosen;
    }

    public function importNhle(Request $request, Project $project): RedirectResponse
    {
        abort_unless($project->canBeManagedBy($request->user()), 403);

        $validated = $request->validate([
            'mode' => ['required', 'in:search,area'],
            'query' => ['exclude_unless:mode,search', 'required', 'string', 'min:2', 'max:255'],
            'west' => ['exclude_unless:mode,area', 'required', 'numeric', 'between:-180,180'],
            'south' => ['exclude_unless:mode,area', 'required', 'numeric', 'between:-90,90'],
            'east' => ['exclude_unless:mode,area', 'required', 'numeric', 'between:-180,180', 'gt:west'],
            'north' => ['exclude_unless:mode,area', 'required', 'numeric', 'between:-90,90', 'gt:south'],
            'boundary' => ['exclude_unless:mode,area', 'nullable', 'string', 'max:5000000'],
            'layer' => ['nullable', Rule::in(array_merge(['all'], array_map('strval', array_keys(NhleImporter::LAYERS))))],
            'question' => ['nullable', 'string', 'max:500'],
            'max_records' => ['nullable', 'integer', 'min:1', 'max:100000'],
        ]);
        if (! empty($validated['boundary'])) {
            try {
                NhleImporter::polygon($validated['boundary']);
            } catch (\InvalidArgumentException $exception) {
                throw ValidationException::withMessages(['boundary' => $exception->getMessage()]);
            }
        }

        $validated['layer'] ??= 'all';
        $layer = $validated['layer'] === 'all' ? array_key_first(NhleImporter::LAYERS) : (int) $validated['layer'];
        ImportNhlePage::dispatch($project->id, $validated, $layer);

        return back()->with('success', 'Historic England NHLE import queued!');
    }

    public function importChangeDiscovery(Request $request, Project $project): RedirectResponse
    {
        abort_unless($project->owner_id === $request->user()->id, 403);

        $validated = $request->validate([
            'stream_url' => ['required', 'url', 'max:2048'],
            'max_manifests' => ['nullable', 'integer', 'min:1', 'max:50'],
            'question' => ['nullable', 'string', 'max:500'],
            'n_answers' => ['nullable', 'integer', 'min:1'],
            'max_records' => ['nullable', 'integer', 'min:1', 'max:100000'],
        ]);

        RunTaskImporter::dispatch(
            $project->id,
            IiifChangeDiscoveryImporter::class,
            $validated,
            $validated['n_answers'] ?? null,
        );

        return back()->with('success', 'IIIF Change Discovery stream import queued on Horizon!');
    }

    public function importUrlList(Request $request, Project $project): RedirectResponse
    {
        abort_unless($project->owner_id === $request->user()->id, 403);

        $validated = $request->validate([
            'urls' => ['required', 'string'],
            'question' => ['nullable', 'string', 'max:500'],
            'n_answers' => ['nullable', 'integer', 'min:1'],
            'max_records' => ['nullable', 'integer', 'min:1', 'max:100000'],
        ]);

        RunTaskImporter::dispatch(
            $project->id,
            ImageUrlListImporter::class,
            $validated,
            $validated['n_answers'] ?? null,
        );

        return back()->with('success', 'Image URL list import queued!');
    }

    public function importFlickr(Request $request, Project $project): RedirectResponse
    {
        abort_unless($project->canBeManagedBy($request->user()), 403);

        $validated = $request->validate([
            'api_key' => ['nullable', 'string', 'max:255'],
            'album_url' => ['nullable', 'string', 'max:1000'],
            'commons_query' => ['nullable', 'string', 'max:255'],
            'limit' => ['nullable', 'integer', 'min:1', 'max:250'],
            'question' => ['nullable', 'string', 'max:500'],
            'max_records' => ['nullable', 'integer', 'min:1', 'max:100000'],
        ]);

        if (empty($validated['api_key']) && empty(config('services.flickr.api_key'))) {
            return back()->withErrors([
                'api_key' => 'Please enter your personal Flickr API key (or configure FLICKR_API_KEY in .env).',
            ]);
        }

        if (empty($validated['album_url']) && empty($validated['commons_query'])) {
            return back()->withErrors([
                'album_url' => 'Provide either a Flickr Album URL or a Flickr Commons search query.',
            ]);
        }

        RunTaskImporter::dispatch($project->id, FlickrAlbumImporter::class, [
            'api_key' => $validated['api_key'] ?? null,
            'album_url' => $validated['album_url'] ?? '',
            'commons_query' => $validated['commons_query'] ?? '',
            'limit' => min($validated['limit'] ?? 50, $validated['max_records'] ?? 100000),
            'max_records' => $validated['max_records'] ?? $validated['limit'] ?? 50,
            'question' => $validated['question'] ?? '',
        ]);

        return back()->with('success', 'Flickr / Commons import queued via Horizon.');
    }

    public function contribute(Request $request, Project $project): Response
    {
        abort_unless(
            $project->canBeContributedToBy($request->user()),
            403,
            'This project is restricted to invited contributors or project administrators.'
        );

        $contributorTasks = $project->tasks()
            ->whereDoesntHave('taskCalibration', fn ($q) => $q->where('is_honeypot', true));
        $projectCompleted = (clone $contributorTasks)->exists()
            && ! (clone $contributorTasks)->where('state', '!=', 'completed')->exists();

        $info = $project->info ?? [];
        unset($info['honeypots']);
        $project->setAttribute('info', $info);

        return Inertia::render('Projects/Contribute', [
            'project' => $project,
            'projectCompleted' => $projectCompleted,
            'completedSamples' => fn () => $project->tasks()
                ->whereDoesntHave('taskCalibration', fn ($q) => $q->where('is_honeypot', true))
                ->where('state', 'completed')
                ->whereHas('taskRuns', fn ($query) => $query
                    ->where('project_id', $project->id)
                    ->where('is_calibration', false))
                ->select(['id', 'info'])
                ->with([
                    'taskRuns' => fn ($query) => $query->where('project_id', $project->id)
                        ->where('is_calibration', false)
                        ->select(['id', 'task_id', 'info'])->orderBy('id'),
                    'results' => fn ($query) => $query->where('project_id', $project->id)
                        ->select(['id', 'task_id', 'info'])->latest('id')->limit(1),
                ])
                ->orderBy('id')
                ->limit(3)
                ->get()
                ->map(function (Task $task): array {
                    $result = $task->results->first();
                    $qaApproved = data_get($result?->info, 'qa_approved') === true;

                    return [
                        'id' => $task->id,
                        'info' => $task->info,
                        'submissions' => $task->taskRuns->map(fn (TaskRun $run) => [
                            'id' => $run->id,
                            'info' => $run->info,
                        ]),
                        'qaApproved' => $qaApproved,
                        'consensus' => $qaApproved ? data_get($result?->info, 'consensus') : null,
                    ];
                }),
        ]);
    }

    public function resetTaskRuns(Request $request, Project $project): RedirectResponse
    {
        abort_unless($project->canBeManagedBy($request->user()), 403);

        $deletedRuns = $project->taskRuns()->count();
        $project->taskRuns()->delete();
        $project->results()->delete();
        $project->tasks()->update([
            'state' => 'ongoing',
            'claimed_until' => null,
        ]);

        AuditLog::create([
            'actor_id' => $request->user()->id,
            'action' => 'project.task_runs.reset',
            'format' => null,
            'record_count' => $deletedRuns,
            'ip_address' => $request->ip(),
            'metadata' => [
                'project_id' => $project->id,
                'project_short_name' => $project->short_name,
            ],
        ]);

        return back()->with(
            'success',
            "Cleared {$deletedRuns} test task run(s) and reset all tasks to ongoing."
        );
    }
}
