<?php

use Illuminate\Foundation\Inspiring;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Schedule;


// Critical queue / high-frequency operational guardrails
Schedule::command('citsci:reclaim-task-leases')
    ->everyMinute()
    ->withoutOverlapping()
    ->onOneServer();

Schedule::command('horizon:snapshot')
    ->everyFiveMinutes()
    ->withoutOverlapping()
    ->onOneServer();

// Default queue: Outbox Feed & Citable Snapshot Builder
Schedule::command('citsci:build-outbox-snapshots')
    ->hourly()
    ->withoutOverlapping()
    ->onOneServer();

// Low queue: IIIF Change Discovery Harvester
Schedule::command('citsci:harvest-iiif-changes')
    ->hourly()
    ->withoutOverlapping()
    ->onOneServer();

// Low queue: Museum API Delta Sync (nightly)
Schedule::command('citsci:sync-museum-deltas')
    ->dailyAt('01:30')
    ->withoutOverlapping()
    ->onOneServer();

// Database backup
Schedule::command('citsci:backup-db')
    ->dailyAt('02:30')
    ->withoutOverlapping()
    ->onOneServer();

// Low queue: Orphaned Upload & Temporary Export Pruner (daily)
Schedule::command('citsci:prune-orphaned-artifacts')
    ->dailyAt('03:30')
    ->withoutOverlapping()
    ->onOneServer();
