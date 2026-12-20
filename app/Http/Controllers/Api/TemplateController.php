<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Services\PresenterTemplateRegistry;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TemplateController extends Controller
{
    public function index(Request $request, PresenterTemplateRegistry $registry): JsonResponse
    {
        $user = $request->user() ?? $request->user('sanctum');
        $available = $user ? $registry->availableForOwner($user->id) : $registry->enabled();
        $templates = array_map(fn (array $t) => [
            'id' => $t['slug'],
            'name' => $t['name'],
            'short_label' => $t['short_label'],
            'category' => $t['category'],
            'kind' => $t['kind'],
            'description' => $t['description'],
            'expected_task_fields' => $t['expected_task_fields'] ?? ['image_url', 'question'],
        ], $available);

        $templates[] = [
            'id' => 'custom_html',
            'name' => 'Custom HTML / JS Presenter',
            'short_label' => 'Custom Presenter',
            'category' => 'Custom',
            'kind' => 'custom_html',
            'description' => 'Sandboxed iframe presenter using window.CITSCI_TASK, window.citsciSave(answer), and window.citsciSkip() (with legacy PyBossa aliases).',
            'expected_task_fields' => ['*'],
        ];

        return response()->json([
            'templates' => $templates,
            'supported_field_types' => ['text', 'textarea', 'select', 'radio', 'multiselect', 'geopoint'],
        ]);
    }
}
