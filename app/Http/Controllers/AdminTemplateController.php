<?php

namespace App\Http\Controllers;

use App\Models\PresenterTemplate;
use App\Services\PresenterTemplateRegistry;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class AdminTemplateController extends Controller
{
    public function index(Request $request, PresenterTemplateRegistry $registry): Response
    {
        $this->ensureAdmin($request);

        $templates = $registry->all();

        $usageCounts = DB::table('projects')
            ->select(DB::raw("COALESCE(presenter_config->>'template', 'image_classification') as tpl"), DB::raw('COUNT(*) as cnt'))
            ->groupBy('tpl')
            ->pluck('cnt', 'tpl');

        $templates = array_map(function (array $t) use ($usageCounts) {
            $t['projects_count'] = (int) ($usageCounts[$t['slug']] ?? 0);

            return $t;
        }, $templates);

        return Inertia::render('Admin/Templates', [
            'templates' => $templates,
            'autoEnableNew' => $registry->autoEnableNewTemplates(),
        ]);
    }

    public function toggle(Request $request, PresenterTemplate $template): RedirectResponse
    {
        $this->ensureAdmin($request);

        $template->update(['is_enabled' => ! $template->is_enabled]);

        $state = $template->is_enabled ? 'enabled' : 'disabled';

        return back()->with('success', "Template \"{$template->name}\" is now {$state}.");
    }

    public function updatePolicy(Request $request, PresenterTemplateRegistry $registry): RedirectResponse
    {
        $this->ensureAdmin($request);

        $validated = $request->validate([
            'auto_enable_new' => ['required', 'boolean'],
        ]);

        $registry->setAutoEnableNewTemplates($validated['auto_enable_new']);

        return back()->with(
            'success',
            $validated['auto_enable_new']
                ? 'Newly discovered templates will now be enabled automatically.'
                : 'Newly discovered templates will now require admin approval before appearing in project creation.'
        );
    }

    private function ensureAdmin(Request $request): void
    {
        $user = $request->user();
        abort_unless($user && ($user->is_admin || ($user->role ?? null) === 'admin'), 403);
    }
}
