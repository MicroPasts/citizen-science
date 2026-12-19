<?php

namespace App\Services;

use App\Models\Project;
use Artesaos\SEOTools\OpenGraph;
use Artesaos\SEOTools\TwitterCards;
use Illuminate\Http\Request;
use Illuminate\Support\Str;

class PageMetadata
{
    /**
     * @return array{title: string, description: string, image: string, url: ?string, siteName: string}
     */
    public function forRequest(Request $request): array
    {
        $siteName = (string) config('app.name', 'MicroPasts');
        $route = $request->attributes->get('metadata_route', $request->route()?->getName());
        $project = $request->route('project');
        $defaultDescription = 'Help unlock heritage and scientific research through citizen science.';

        [$title, $description] = match ($route) {
            'home' => ['Citizen Science Projects', 'Discover and contribute to open heritage and citizen science projects.'],
            'discover' => ['Discover Projects', 'Search heritage and science projects and find a way to contribute.'],
            'docs' => ['Documentation and API Guide', 'Learn how to use the citizen science platform and its API.'],
            'support' => ['Support Us', 'Support the people and infrastructure behind citizen science projects.'],
            'leaderboard' => ['Contributor Leaderboard', 'Celebrate the volunteers contributing to citizen science projects.'],
            'analytics' => ['Community Analytics', 'Explore activity across the citizen science community.'],
            'profile.show' => ['Contributor Profile', 'Explore a contributor’s public citizen science activity.'],
            'login' => ['Sign In', 'Sign in to your citizen science account.'],
            'register' => ['Join', 'Create an account to contribute to citizen science projects.'],
            'password.request' => ['Forgot Password', 'Request a password reset for your account.'],
            'password.reset' => ['Reset Password', 'Choose a new password for your account.'],
            'two-factor.login' => ['Two-Factor Challenge', 'Verify your identity to sign in.'],
            'dashboard' => ['Your Dashboard', 'Manage your projects and citizen science activity.'],
            'settings.security' => ['Security Settings', 'Manage your account and security settings.'],
            'setup.show' => ['Instance Setup', 'Set up the citizen science platform.'],
            'maintenance' => ['Scheduled Maintenance', 'The platform is temporarily unavailable for maintenance.'],
            'closed-beta' => ['Closed Beta', 'Learn about joining the citizen science platform during its closed beta.'],
            'classrooms.index' => ['Classrooms', 'Manage citizen science classrooms.'],
            'classrooms.show' => ['Classroom', 'View classroom projects and activity.'],
            'projects.create' => ['Create a Project', 'Create a citizen science project.'],
            'admin.users.index' => ['User Administration', 'Manage platform users.'],
            'admin.templates.index' => ['Presenter Templates', 'Manage project presenter templates.'],
            'admin.locales.index' => ['Interface Languages', 'Manage available interface languages.'],
            'admin.site_settings.index' => ['Site Settings', 'Manage platform settings.'],
            'admin.invites.index' => ['Beta Invites', 'Manage beta invitations.'],
            'admin.imports.index' => ['Legacy Imports', 'Import legacy projects and contributions.'],
            'admin.reverb.index' => ['Reverb Status', 'View the real-time messaging status.'],
            default => ['Citizen Science', $defaultDescription],
        };

        $isProjectPage = $project instanceof Project && in_array($route, [
            'projects.contribute', 'projects.share_card', 'projects.manage', 'projects.dashboard', 'projects.qa',
        ], true);
        if ($isProjectPage) {
            $projectName = $this->plainText((string) $project->translated('name'));
            $title = match ($route) {
                'projects.share_card' => "Share {$projectName}",
                'projects.manage' => "Manage {$projectName}",
                'projects.dashboard' => "{$projectName} Dashboard",
                'projects.qa' => "{$projectName} Quality Assurance",
                default => $projectName,
            };
            $description = $this->plainText((string) $project->translated('description')) ?: $defaultDescription;
        }

        $publicRoutes = ['home', 'discover', 'docs', 'support', 'leaderboard', 'analytics', 'profile.show', 'projects.contribute', 'projects.share_card'];

        return [
            'title' => $title.' | '.$siteName,
            'description' => Str::limit($description, 160, '…'),
            'image' => $isProjectPage && $project->feature_image_url
                ? url($project->feature_image_url)
                : asset('themes/micropasts/logo.jpg'),
            'url' => in_array($route, $publicRoutes, true) ? $request->url() : null,
            'siteName' => $siteName,
        ];
    }

    /**
     * @param  array{title: string, description: string, image: string, url: ?string, siteName: string}  $metadata
     */
    public function socialTags(array $metadata): string
    {
        $openGraph = new OpenGraph;
        $openGraph->setTitle($metadata['title']);
        $openGraph->setDescription($metadata['description']);
        $openGraph->addProperty('type', 'website');
        $openGraph->addProperty('site_name', $metadata['siteName']);
        $openGraph->addImage($metadata['image']);
        if ($metadata['url']) {
            $openGraph->addProperty('url', $metadata['url']);
        }

        $twitter = new TwitterCards;
        $twitter->setType('summary_large_image');
        $twitter->setTitle($metadata['title']);
        $twitter->setDescription($metadata['description']);
        $twitter->setImage($metadata['image']);

        return str_replace('<meta ', '<meta inertia="" ', $openGraph->generate().$twitter->generate());
    }

    private function plainText(string $value): string
    {
        return Str::squish(strip_tags($value));
    }
}
