<?php

namespace App\Http\Controllers;

use App\Models\Project;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class AdminImportController extends Controller
{
    public function index(Request $request): Response
    {
        abort_unless($request->user()?->isAdmin(), 403);

        $dir = storage_path('app/imports');
        File::ensureDirectoryExists($dir);

        $files = collect(File::files($dir))
            ->filter(fn (\SplFileInfo $file) => strtolower($file->getExtension()) === 'json')
            ->map(fn (\SplFileInfo $file) => [
                'name' => $file->getFilename(),
                'size' => $file->getSize(),
                'modified_at' => date('Y-m-d H:i:s', $file->getMTime()),
            ])
            ->sortByDesc('modified_at')
            ->values();

        $projects = Project::query()
            ->select('id', 'name', 'short_name')
            ->orderBy('name')
            ->get();

        return Inertia::render('Admin/Imports', [
            'files' => $files,
            'projects' => $projects,
        ]);
    }

    public function upload(Request $request): RedirectResponse
    {
        abort_unless($request->user()?->isAdmin(), 403);

        $request->validate([
            'file' => ['required', 'file', 'mimes:json,txt', 'max:51200'],
        ]);

        $uploaded = $request->file('file');
        $baseName = Str::slug(pathinfo($uploaded->getClientOriginalName(), PATHINFO_FILENAME)) ?: 'import';
        $filename = $baseName . '-' . now()->format('Ymd-His') . '.json';

        $dir = storage_path('app/imports');
        File::ensureDirectoryExists($dir);
        $uploaded->move($dir, $filename);

        return back()->with('success', "Uploaded {$filename} to storage/app/imports/.");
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

        $safeFilename = basename($validated['file']);
        $exitCode = Artisan::call('citsci:import-tasks', [
            'project' => (string) $validated['project_id'],
            'file' => $safeFilename,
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
}
