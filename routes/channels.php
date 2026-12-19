<?php

use App\Models\Project;
use App\Models\User;
use Illuminate\Support\Facades\Broadcast;

Broadcast::channel('project-owner.{userId}', fn (User $user, string $userId): bool => (string) $user->getKey() === $userId);
Broadcast::channel('project-tasks.{projectId}', function (User $user, string $projectId): bool {
    return ctype_digit($projectId) && (Project::find($projectId)?->canBeManagedBy($user) ?? false);
});
