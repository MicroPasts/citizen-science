<?php

namespace App\Http\Controllers;

use App\Models\Project;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Inertia\Inertia;
use Inertia\Response;

class ProjectShareCardController extends Controller
{
    public function show(Request $request, Project $project): Response
    {
        $this->authorizeView($request, $project);

        $contributeUrl = route('projects.contribute', ['project' => $project->short_name]);
        $qrSvg = $this->generateQrSvg($contributeUrl, 240);

        $project->loadCount([
            'tasks' => fn ($q) => $q->whereDoesntHave('taskCalibration', fn ($calibration) => $calibration->where('is_honeypot', true)),
            'tasks as completed_tasks_count' => fn ($q) => $q
                ->whereDoesntHave('taskCalibration', fn ($calibration) => $calibration->where('is_honeypot', true))
                ->where('state', 'completed'),
        ]);

        return Inertia::render('Projects/ShareCard', [
            'project' => [
                'id' => $project->id,
                'name' => $project->translated('name'),
                'short_name' => $project->short_name,
                'description' => $project->translated('description'),
                'logo_url' => $project->logo_url,
                'feature_image_url' => $project->feature_image_url,
                'license' => $project->license ?? 'CC BY 4.0',
                'tasks_count' => (int) ($project->tasks_count ?? 0),
                'completed_tasks_count' => (int) ($project->completed_tasks_count ?? 0),
            ],
            'contributeUrl' => $contributeUrl,
            'qrSvg' => $qrSvg,
            'qrDownloadUrl' => route('projects.share_card.qr', ['project' => $project->short_name]),
        ]);
    }

    public function downloadQr(Request $request, Project $project): HttpResponse
    {
        $this->authorizeView($request, $project);

        $contributeUrl = route('projects.contribute', ['project' => $project->short_name]);
        $qrSvg = $this->generateQrSvg($contributeUrl, 512);
        $filename = preg_replace('/[^a-zA-Z0-9_-]+/', '-', $project->short_name).'-qr.svg';

        return response($qrSvg, 200, [
            'Content-Type' => 'image/svg+xml; charset=utf-8',
            'Content-Disposition' => "attachment; filename=\"{$filename}\"",
        ]);
    }

    private function authorizeView(Request $request, Project $project): void
    {
        if (in_array($project->visibility, ['public', 'unlisted'], true) && $project->published) {
            return;
        }

        $user = $request->user();
        abort_unless($user && ($project->canBeManagedBy($user) || $user->isAdmin()), 403);
    }

    private function generateQrSvg(string $url, int $size): string
    {
        $renderer = new ImageRenderer(
            new RendererStyle($size, 2),
            new SvgImageBackEnd
        );

        return (new Writer($renderer))->writeString($url);
    }
}
