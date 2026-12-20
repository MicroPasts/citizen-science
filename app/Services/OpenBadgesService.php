<?php

namespace App\Services;

use App\Models\Badge;
use App\Models\BadgeAssertion;
use App\Models\Project;
use App\Models\TaskRun;
use App\Models\User;
use App\Notifications\BadgeAwardedNotification;
use Illuminate\Support\Str;

class OpenBadgesService
{
    public function ensureStarterBadges(): void
    {
        foreach ($this->starterBadges() as $data) {
            Badge::firstOrCreate(['slug' => $data['slug']], $data);
        }
    }

    public function hasMissingStarterBadges(): bool
    {
        $starterSlugs = array_column($this->starterBadges(), 'slug');

        return Badge::whereIn('slug', $starterSlugs)->count() < count($starterSlugs);
    }

    /**
     * @return list<array<string, mixed>>
     */
    private function starterBadges(): array
    {
        return [
            [
                'slug' => 'first-contribution',
                'name' => 'First Contribution',
                'description' => 'Completed your very first open-heritage crowdsourcing task.',
                'criteria' => 'Submit at least 1 task run on any published project.',
                'threshold_runs' => 1,
                'icon' => '/themes/micropasts/badges/first-contribution.svg',
            ],
            [
                'slug' => 'citizen-scientist',
                'name' => 'Dedicated Citizen Scientist',
                'description' => 'Contributed 10 verified task runs to open heritage research.',
                'criteria' => 'Submit at least 10 task runs across the platform.',
                'threshold_runs' => 10,
                'icon' => '/themes/micropasts/badges/citizen-scientist.svg',
            ],
            [
                'slug' => 'heritage-champion',
                'name' => 'Heritage Champion',
                'description' => 'Contributed 50 task runs helping unlock museum and archive collections.',
                'criteria' => 'Submit at least 50 task runs across the platform.',
                'threshold_runs' => 50,
                'icon' => '/themes/micropasts/badges/heritage-champion.svg',
            ],
            [
                'slug' => 'master-cataloguer',
                'name' => 'Master Cataloguer',
                'description' => 'Reached 250 contributions — an extraordinary milestone in open research.',
                'criteria' => 'Submit at least 250 task runs across the platform.',
                'threshold_runs' => 250,
                'icon' => '/themes/micropasts/badges/master-cataloguer.svg',
            ],
            [
                'slug' => 'geographer',
                'name' => 'Geographer',
                'description' => 'Contributed to geography and map projects.',
                'criteria' => 'Submit 25 contributions using Geography & Maps templates after template tracking starts.',
                'threshold_runs' => 25,
                'rule_type' => 'template_category',
                'template_category' => 'Geography & Maps',
                'icon' => '/themes/micropasts/badges/heritage-champion.svg',
            ],
            [
                'slug' => 'polymath',
                'name' => 'Polymath',
                'description' => 'Contributed using a variety of project templates.',
                'criteria' => 'Contribute using 5 distinct templates after template tracking starts.',
                'threshold_runs' => 5,
                'rule_type' => 'distinct_templates',
                'icon' => '/themes/micropasts/badges/master-cataloguer.svg',
            ],
        ];
    }

    /**
     * Evaluate and issue any newly earned Open Badges for a user.
     */
    public function evaluateForUser(User $user, ?Project $project = null): void
    {
        if ($this->hasMissingStarterBadges()) {
            $this->ensureStarterBadges();
        }

        $badges = Badge::query()
            ->where('threshold_runs', '>', 0)
            ->where(function ($query) use ($project) {
                $query->whereNull('project_id');

                if ($project) {
                    $query->orWhere('project_id', $project->id);
                }
            })
            ->get();

        foreach ($badges as $badge) {
            $contributions = TaskRun::query()
                ->where('user_id', $user->id)
                ->where('is_calibration', false)
                ->when($badge->project_id, fn ($query) => $query->where('project_id', $badge->project_id));
            $templateRuns = (clone $contributions)
                ->whereNotNull('template_slug')
                ->selectRaw('template_slug, template_category, count(*) as run_count')
                ->groupBy('template_slug', 'template_category')
                ->get();

            $progress = match ($badge->rule_type) {
                'contributions' => (clone $contributions)->count(),
                'template_category' => $templateRuns->where('template_category', $badge->template_category)->sum('run_count'),
                'selected_templates' => $templateRuns->whereIn('template_slug', $badge->template_slugs ?? [])->sum('run_count'),
                'distinct_templates' => $templateRuns->pluck('template_slug')->unique()->count(),
                'distinct_categories' => $templateRuns->pluck('template_category')->filter()->unique()->count(),
                default => 0,
            };

            if ($progress >= $badge->threshold_runs) {
                $evidenceProject = $badge->project_id ? $badge->project : $project;
                $evidenceUrl = $evidenceProject
                    ? url("/projects/{$evidenceProject->short_name}/contribute")
                    : url('/leaderboard');

                $this->awardBadge($user, $badge, $evidenceProject, $evidenceUrl);
            }
        }
    }

    public function awardBadge(User $user, Badge $badge, ?Project $project = null, ?string $evidenceUrl = null): BadgeAssertion
    {
        $assertion = BadgeAssertion::firstOrCreate(
            ['badge_id' => $badge->id, 'user_id' => $user->id],
            [
                'uuid' => (string) Str::uuid(),
                'project_id' => $project?->id,
                'evidence_url' => $evidenceUrl,
                'issued_at' => now(),
            ]
        );

        if ($assertion->wasRecentlyCreated && $user->badge_email_opt_in) {
            $user->notify(
                (new BadgeAwardedNotification($badge, $assertion))
                    ->locale($user->locale ?: config('app.locale', 'en'))
            );
        }

        return $assertion;
    }

    /**
     * Issue a verifiable Open Badge to a user for a Support Us donation tier.
     */
    public function awardSupporterBadge(User $user, string $tier): ?BadgeAssertion
    {
        $tiers = [
            'friend' => [
                'slug' => 'supporter-friend',
                'name' => 'Friend of MicroPasts',
                'description' => 'Supported MicroPasts CitSci community infrastructure ($5/mo).',
                'icon' => '/themes/micropasts/badges/first-contribution.svg',
            ],
            'gemini' => [
                'slug' => 'supporter-gemini',
                'name' => 'Gemini AI Supporter',
                'description' => 'Funded Gemini Vision HTR & archival pre-enrichment ($15/mo).',
                'icon' => '/themes/micropasts/badges/citizen-scientist.svg',
            ],
            'hosting' => [
                'slug' => 'supporter-hosting',
                'name' => 'Hosting Patron',
                'description' => 'Sponsored a month of cloud hosting & PostGIS/Meilisearch ($30/mo).',
                'icon' => '/themes/micropasts/badges/heritage-champion.svg',
            ],
            'patron' => [
                'slug' => 'supporter-patron',
                'name' => 'Heritage Patron',
                'description' => 'Institutional or major patron supporting open-source heritage ($100+).',
                'icon' => '/themes/micropasts/badges/master-cataloguer.svg',
            ],
        ];

        $meta = $tiers[$tier] ?? null;
        if (! $meta) {
            return null;
        }

        $badge = Badge::firstOrCreate(
            ['slug' => $meta['slug']],
            [
                'name' => $meta['name'],
                'description' => $meta['description'],
                'criteria' => $meta['description'],
                'icon' => $meta['icon'],
                'threshold_runs' => 0,
            ]
        );

        return $this->awardBadge($user, $badge, evidenceUrl: url('/support'));
    }
}
