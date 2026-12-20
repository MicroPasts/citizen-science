<?php

namespace App\Http\Controllers;

use App\Models\PresenterTemplate;
use App\Models\Project;
use App\Services\PresenterTemplateRegistry;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class ProjectPresenterTemplateController extends Controller
{
    public function store(Request $request, Project $project, PresenterTemplateRegistry $registry): RedirectResponse
    {
        abort_unless($project->canBeManagedBy($request->user()), 403);

        $categories = array_values(array_unique(array_column($registry->all(), 'category')));
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'category' => ['required', 'string', Rule::in($categories)],
            'question' => ['nullable', 'string', 'max:500'],
            'schema' => ['required', 'array', 'min:1', 'max:100'],
            'schema.*' => ['required', 'array'],
            'schema.*.key' => ['required', 'string', 'alpha_dash:ascii', 'max:100', 'distinct'],
            'schema.*.label' => ['required', 'string', 'max:255'],
            'schema.*.type' => ['required', Rule::in(['text', 'textarea', 'markdown', 'select', 'radio', 'multiselect', 'geopoint', 'geonames', 'nhle', 'date', 'daterange', 'slider', 'rating', 'tags', 'measurement', 'color'])],
            'schema.*.required' => ['sometimes', 'boolean'],
            'schema.*.options' => ['sometimes', 'array', 'max:100'],
            'schema.*.options.*' => ['string', 'max:255'],
        ]);

        PresenterTemplate::create([
            'owner_id' => $request->user()->id,
            'is_custom' => true,
            'is_enabled' => true,
            'slug' => 'owned_'.Str::uuid(),
            'name' => $validated['name'],
            'short_label' => $validated['name'],
            'category' => $validated['category'],
            'kind' => 'schema',
            'question' => $validated['question'] ?? '',
            'schema' => $validated['schema'],
        ]);

        return back()->with('success', 'Template saved. Select it from the template list to use it.');
    }
}
