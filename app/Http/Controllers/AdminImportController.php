<?php

namespace App\Http\Controllers;

use App\Models\Project;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use JsonException;
use stdClass;

class AdminImportController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()?->isAdmin(), 403);

        $dir = storage_path('app/imports');
        File::ensureDirectoryExists($dir);

        $projects = Project::query()
            ->select('id', 'name', 'short_name')
            ->orderBy('name')
            ->get();

        return Inertia::render('Admin/Imports', [
            'files' => $this->filesIn(''),
            'taskFiles' => $this->filesIn('tasks'),
            'taskRunFiles' => $this->filesIn('task-runs'),
            'mappingFiles' => $this->filesIn('mappings'),
            'projects' => $projects,
        ]);
    }

    public function upload(Request $request): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403);

        $validated = $request->validate([
            'file' => ['required', 'file', 'mimes:json,txt', 'max:51200'],
            'type' => ['required', 'in:tasks,task-runs,mappings'],
        ]);

        $uploaded = $request->file('file');
        $contents = file_get_contents($uploaded->getRealPath());
        if ($contents === false) {
            throw ValidationException::withMessages(['file' => 'The uploaded file could not be read.']);
        }
        try {
            $data = json_decode($contents, flags: JSON_THROW_ON_ERROR);
        } catch (JsonException) {
            throw ValidationException::withMessages(['file' => 'The uploaded file must contain valid JSON.']);
        }

        if ($validated['type'] === 'mappings') {
            if (! $data instanceof stdClass) {
                throw ValidationException::withMessages(['file' => 'A mapping file must be a JSON object of source IDs to local IDs.']);
            }
        } else {
            if (! is_array($data)) {
                throw ValidationException::withMessages(['file' => 'The file must contain a JSON array.']);
            }
            foreach ($data as $item) {
                $isTask = $item instanceof stdClass && property_exists($item, 'info')
                    && (is_array($item->info) || $item->info instanceof stdClass)
                    && ! property_exists($item, 'task_id');
                $isTaskRun = $item instanceof stdClass && isset($item->id, $item->task_id)
                    && property_exists($item, 'info');
                if (($validated['type'] === 'tasks' && ! $isTask) || ($validated['type'] === 'task-runs' && ! $isTaskRun)) {
                    $expected = $validated['type'] === 'tasks' ? 'task' : 'task run';
                    throw ValidationException::withMessages(['file' => "The file must contain only {$expected} records. Check that you selected the correct upload."]);
                }
            }
        }

        $baseName = Str::limit(Str::slug(pathinfo($uploaded->getClientOriginalName(), PATHINFO_FILENAME)) ?: 'import', 180, '');
        $filename = $baseName.'-'.Str::uuid().'.json';

        $dir = storage_path('app/imports/'.$validated['type']);
        File::ensureDirectoryExists($dir);
        $uploaded->move($dir, $filename);

        return back()->with('success', "Uploaded {$filename} to the {$validated['type']} files.");
    }

    public function run(Request $request): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403);

        $validated = $request->validate([
            'project_id' => ['required', 'integer', 'exists:projects,id'],
            'file' => ['required', 'string', 'max:255'],
            'state' => ['required', 'in:ongoing,completed'],
            'limit' => ['nullable', 'integer', 'min:0', 'max:100000'],
            'truncate' => ['boolean'],
        ]);

        $exitCode = Artisan::call('citsci:import-tasks', [
            'project' => (string) $validated['project_id'],
            'file' => $this->importPath($validated['file'], 'tasks'),
            '--state' => $validated['state'],
            '--limit' => (int) ($validated['limit'] ?? 0),
            '--truncate' => (bool) ($validated['truncate'] ?? false),
        ]);

        $output = trim(Artisan::output());

        if ($exitCode !== 0) {
            return back()->with('error', $output ?: 'Import failed.');
        }

        return back()->with('success', $output ?: 'Import completed.');
    }

    public function runTaskRuns(Request $request): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403);

        $validated = $request->validate([
            'project_id' => ['required', 'integer', 'exists:projects,id'],
            'file' => ['required', 'string', 'max:255'],
            'task_map' => ['nullable', 'string', 'max:255'],
            'user_map' => ['nullable', 'string', 'max:255'],
        ]);

        $arguments = [
            'project' => (string) $validated['project_id'],
            'file' => $this->importPath($validated['file'], 'task-runs'),
        ];
        foreach (['task_map' => '--task-map', 'user_map' => '--user-map'] as $field => $option) {
            if (! empty($validated[$field])) {
                $arguments[$option] = $this->importPath($validated[$field], 'mappings', $field);
            }
        }

        $exitCode = Artisan::call('citsci:import-task-runs', $arguments);
        $output = trim(Artisan::output());

        return $exitCode === 0
            ? back()->with('success', $output ?: 'Import completed.')
            : back()->with('error', $output ?: 'Import failed.');
    }

    private function filesIn(string $category): Collection
    {
        $dir = storage_path('app/imports'.($category === '' ? '' : '/'.$category));
        if (! is_dir($dir)) {
            return collect();
        }

        return collect(File::files($dir))
            ->filter(fn (\SplFileInfo $file) => strtolower($file->getExtension()) === 'json')
            ->map(fn (\SplFileInfo $file) => [
                'name' => $file->getFilename(),
                'path' => ($category === '' ? '' : $category.'/').$file->getFilename(),
                'size' => $file->getSize(),
                'modified_at' => date('Y-m-d H:i:s', $file->getMTime()),
            ])
            ->sortByDesc('modified_at')
            ->values();
    }

    private function importPath(string $file, string $category, string $field = 'file'): string
    {
        $name = basename($file);
        if ($file !== $name && $file !== $category.'/'.$name) {
            throw ValidationException::withMessages([$field => 'Select a file from the correct import category.']);
        }

        return storage_path('app/imports/'.$file);
    }
}
