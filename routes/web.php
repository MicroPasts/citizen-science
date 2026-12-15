<?php

use App\Http\Controllers\AdminUserController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CommunityController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\ProjectExportController;
use App\Http\Controllers\ProjectWebController;
use App\Http\Controllers\SocialAuthController;
use App\Http\Controllers\TwoFactorController;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', [DashboardController::class, 'home'])->name('home');
Route::get('/docs', fn () => Inertia::render('Docs'))->name('docs');
Route::get('/leaderboard', [CommunityController::class, 'leaderboard'])->name('leaderboard');
Route::post('/leaderboard/opt-in', [CommunityController::class, 'toggleOptIn'])
    ->middleware('auth')
    ->name('leaderboard.opt_in');
Route::get('/analytics', [CommunityController::class, 'analytics'])->name('analytics');

Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthController::class, 'showLogin'])->name('login');
    Route::post('/login', [AuthController::class, 'login']);
    Route::get('/register', [AuthController::class, 'showRegister'])->name('register');
    Route::post('/register', [AuthController::class, 'register']);
    Route::get('/two-factor-challenge', [TwoFactorController::class, 'showChallenge'])->name('two-factor.login');
    Route::post('/two-factor-challenge', [TwoFactorController::class, 'verifyChallenge']);
    Route::get('/auth/{provider}/redirect', [SocialAuthController::class, 'redirect'])->name('social.redirect');
    Route::get('/auth/{provider}/callback', [SocialAuthController::class, 'callback'])->name('social.callback');
});

Route::post('/logout', [AuthController::class, 'logout'])
    ->middleware('auth')
    ->name('logout');

Route::middleware('auth')->group(function () {
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');
    Route::get('/settings/security', [TwoFactorController::class, 'showSettings'])->name('settings.security');
    Route::post('/settings/avatar', [TwoFactorController::class, 'updateAvatar'])->name('settings.avatar.update');
    Route::delete('/settings/avatar', [TwoFactorController::class, 'deleteAvatar'])->name('settings.avatar.delete');
    Route::post('/settings/two-factor/enable', [TwoFactorController::class, 'enable'])->name('two-factor.enable');
    Route::post('/settings/two-factor/confirm', [TwoFactorController::class, 'confirm'])->name('two-factor.confirm');
    Route::post('/settings/two-factor/recovery-codes', [TwoFactorController::class, 'regenerateRecoveryCodes'])->name('two-factor.recovery-codes');
    Route::delete('/settings/two-factor', [TwoFactorController::class, 'disable'])->name('two-factor.disable');
    Route::get('/projects/create', [ProjectWebController::class, 'create'])->name('projects.create');
    Route::post('/projects', [ProjectWebController::class, 'store'])->name('projects.store');
    Route::get('/projects/{project:short_name}/manage', [ProjectWebController::class, 'manage'])->name('projects.manage');
    Route::get('/projects/{project:short_name}/dashboard', [CommunityController::class, 'projectDashboard'])->name('projects.dashboard');
    Route::patch('/projects/{project:short_name}', [ProjectWebController::class, 'update'])->name('projects.update');
    Route::delete('/projects/{project:short_name}', [ProjectWebController::class, 'destroy'])->name('projects.destroy');
    Route::post('/projects/{project:short_name}/invitations', [ProjectWebController::class, 'inviteUser'])->name('projects.invitations.store');
    Route::delete('/projects/{project:short_name}/invitations/{invitation}', [ProjectWebController::class, 'revokeInvitation'])->name('projects.invitations.destroy');
    Route::post('/projects/{project:short_name}/collaborators', [ProjectWebController::class, 'addCollaborator'])->name('projects.collaborators.store');
    Route::delete('/projects/{project:short_name}/collaborators/{user}', [ProjectWebController::class, 'removeCollaborator'])->name('projects.collaborators.destroy');

    Route::post('/projects/{project:short_name}/import/csv', [ProjectWebController::class, 'importCsv'])->name('projects.import.csv');
    Route::post('/projects/{project:short_name}/import/json', [ProjectWebController::class, 'importJson'])->name('projects.import.json');
    Route::post('/projects/{project:short_name}/import/google', [ProjectWebController::class, 'importGoogle'])->name('projects.import.google');
    Route::post('/projects/{project:short_name}/import/iiif', [ProjectWebController::class, 'importIiif'])->name('projects.import.iiif');
    Route::post('/projects/{project:short_name}/import/linked-art', [ProjectWebController::class, 'importLinkedArt'])->name('projects.import.linked_art');
    Route::post('/projects/{project:short_name}/import/url-list', [ProjectWebController::class, 'importUrlList'])->name('projects.import.url_list');
    Route::post('/projects/{project:short_name}/import/api', [ProjectWebController::class, 'importApi'])->name('projects.import.api');
    Route::post('/projects/{project:short_name}/import/museum-api', [ProjectWebController::class, 'importMuseumApi'])->name('projects.import.museum_api');
    Route::post('/projects/{project:short_name}/import/change-discovery', [ProjectWebController::class, 'importChangeDiscovery'])->name('projects.import.change_discovery');
    Route::post('/projects/{project:short_name}/import/flickr', [ProjectWebController::class, 'importFlickr'])->name('projects.import.flickr');

    Route::get('/projects/{project:short_name}/export/tasks/{format}', [ProjectExportController::class, 'tasks'])->name('projects.export.tasks');
    Route::get('/projects/{project:short_name}/export/task-runs/{format}', [ProjectExportController::class, 'taskRuns'])->name('projects.export.task_runs');
    Route::get('/projects/{project:short_name}/export/results/{format}', [ProjectExportController::class, 'results'])->name('projects.export.results');

    // Admin RBAC Console
    Route::get('/admin/users', [AdminUserController::class, 'index'])->name('admin.users.index');
    Route::get('/admin/users/export/{format}', [AdminUserController::class, 'export'])->name('admin.users.export');
    Route::patch('/admin/users/{user}', [AdminUserController::class, 'update'])->name('admin.users.update');
    Route::post('/admin/users/{user}/revoke-mfa', [AdminUserController::class, 'revokeMfa'])->name('admin.users.revoke_mfa');
    Route::delete('/admin/users/{user}', [AdminUserController::class, 'destroy'])->name('admin.users.destroy');
});

Route::get('/projects/{project:short_name}/contribute', [ProjectWebController::class, 'contribute'])
    ->name('projects.contribute');
