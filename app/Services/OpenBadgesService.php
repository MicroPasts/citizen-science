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
        $starters = [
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
        ];

        foreach ($starters as $data) {
            Badge::firstOrCreate(['slug' => $data['slug']], $data);
        }
    }

    /**
     * Evaluate and issue any newly earned Open Badges for a user.
     */
    public function evaluateForUser(User $user, ?Project $project = null): void
    {
        if (Badge::count() === 0) {
            $this->ensureStarterBadges();
        }

        $totalRuns = TaskRun::where('user_id', $user->id)->count();
        $eligibleBadges = Badge::where('threshold_runs', '<=', $totalRuns)->get();

        foreach ($eligibleBadges as $badge) {
            $assertion = BadgeAssertion::firstOrCreate(
                ['badge_id' => $badge->id, 'user_id' => $user->id],
                [
                    'uuid' => (string) Str::uuid(),
                    'project_id' => $project?->id,
                    'evidence_url' => $project ? url("/projects/{$project->short_name}/contribute") : url('/leaderboard'),
                    'issued_at' => now(),
                ]
            );

            if ($assertion->wasRecentlyCreated && $user->badge_email_opt_in) {
                $user->notify(
                    (new BadgeAwardedNotification($badge, $assertion))
                        ->locale($user->locale ?: config('app.locale', 'en'))
                );
            }
        }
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

        $badge = Badge::updateOrCreate(
            ['slug' => $meta['slug']],
            [
                'name' => $meta['name'],
                'description' => $meta['description'],
                'criteria' => $meta['description'],
                'icon' => $meta['icon'],
                'threshold_runs' => 0,
            ]
        );

        $assertion = BadgeAssertion::firstOrCreate(
            ['user_id' => $user->id, 'badge_id' => $badge->id],
            [
                'uuid' => (string) \Illuminate\Support\Str::uuid(),
                'evidence_url' => url('/support'),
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
}
