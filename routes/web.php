<?php

use App\Http\Controllers\AdminApiUsageExportController;
use App\Http\Controllers\AdminBadgeController;
use App\Http\Controllers\AdminContentTranslationController;
use App\Http\Controllers\AdminImportController;
use App\Http\Controllers\AdminInviteController;
use App\Http\Controllers\AdminLocaleController;
use App\Http\Controllers\AdminReverbController;
use App\Http\Controllers\AdminSiteSettingsController;
use App\Http\Controllers\AdminTemplateController;
use App\Http\Controllers\AdminUserController;
use App\Http\Controllers\ApiTokenController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\BadgeController;
use App\Http\Controllers\ClassroomController;
use App\Http\Controllers\CommunityController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DiscoverController;
use App\Http\Controllers\HealthController;
use App\Http\Controllers\InviteRequestController;
use App\Http\Controllers\LocaleController;
use App\Http\Controllers\ProjectBadgeController;
use App\Http\Controllers\ProjectExportController;
use App\Http\Controllers\ProjectPresenterTemplateController;
use App\Http\Controllers\ProjectShareCardController;
use App\Http\Controllers\ProjectSurveyController;
use App\Http\Controllers\ProjectWebController;
use App\Http\Controllers\QaReviewController;
use App\Http\Controllers\SetupController;
use App\Http\Controllers\SocialAuthController;
use App\Http\Controllers\SupportWebhookController;
use App\Http\Controllers\TwoFactorController;
use App\Http\Controllers\VolunteerProfileController;
use App\Http\Middleware\CheckInviteOnlyMode;
use App\Http\Middleware\CheckMaintenanceMode;
use App\Http\Middleware\EnsureInstanceInstalled;
use App\Services\SiteSettingsService;
use Illuminate\Foundation\Http\Middleware\VerifyCsrfToken;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/health/ready', [HealthController::class, 'ready'])
    ->withoutMiddleware([
        EnsureInstanceInstalled::class,
        CheckMaintenanceMode::class,
        CheckInviteOnlyMode::class,
    ])
    ->name('health.ready');

Route::get('/setup', [SetupController::class, 'show'])->name('setup.show');
Route::post('/setup', [SetupController::class, 'store'])->name('setup.store');

Route::get('/', [DashboardController::class, 'home'])->name('home');
Route::post('/invite-request', [InviteRequestController::class, 'store'])
    ->middleware('throttle:5,1')
    ->name('invite.request');
Route::get('/discover', [DiscoverController::class, 'index'])->name('discover');
Route::get('/docs', fn () => Inertia::render('Docs'))->name('docs');
Route::post('/webhooks/support', [SupportWebhookController::class, 'handle'])
    ->withoutMiddleware([VerifyCsrfToken::class])
    ->name('webhooks.support');
Route::get('/support', function () {
    $settings = app(SiteSettingsService::class)->all();
    abort_unless((bool) ($settings['support_enabled'] ?? false), 404);

    return Inertia::render('Support');
})->name('support');
Route::get('/leaderboard', [CommunityController::class, 'leaderboard'])->name('leaderboard');
Route::get('/badges', [BadgeController::class, 'index'])->name('badges.index');
Route::post('/leaderboard/opt-in', [CommunityController::class, 'toggleOptIn'])
    ->middleware('auth')
    ->name('leaderboard.opt_in');
Route::get('/analytics', [CommunityController::class, 'analytics'])->name('analytics');
Route::get('/u/{user}', [VolunteerProfileController::class, 'show'])->name('profile.show');

Route::middleware('guest')->group(function () {
    Route::get('/login', [AuthController::class, 'showLogin'])->name('login');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:10,1');
    Route::get('/register', [AuthController::class, 'showRegister'])->name('register');
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:10,1');
    Route::get('/forgot-password', [AuthController::class, 'showForgotPassword'])->name('password.request');
    Route::post('/forgot-password', [AuthController::class, 'sendResetLink'])->middleware('throttle:5,1')->name('password.email');
    Route::get('/reset-password/{token}', [AuthController::class, 'showResetPassword'])->name('password.reset');
    Route::post('/reset-password', [AuthController::class, 'resetPassword'])->middleware('throttle:10,1')->name('password.update');
    Route::get('/two-factor-challenge', [TwoFactorController::class, 'showChallenge'])->name('two-factor.login');
    Route::post('/two-factor-challenge', [TwoFactorController::class, 'verifyChallenge'])->middleware('throttle:10,1');
    Route::get('/auth/{provider}/redirect', [SocialAuthController::class, 'redirect'])->name('social.redirect');
    Route::get('/auth/{provider}/callback', [SocialAuthController::class, 'callback'])->name('social.callback');
});

Route::post('/logout', [AuthController::class, 'logout'])
    ->middleware('auth')
    ->name('logout');

Route::middleware('auth')->group(function () {
    Route::get('/dashboard', [DashboardController::class, 'index'])->name('dashboard');
    Route::get('/settings/security', [TwoFactorController::class, 'showSettings'])->name('settings.security');
    Route::post('/settings/password', [AuthController::class, 'changePassword'])->middleware('throttle:10,1')->name('settings.password.update');
    Route::post('/settings/api-tokens', [ApiTokenController::class, 'store'])->middleware('throttle:10,1')->name('settings.api-tokens.store');
    Route::delete('/settings/api-tokens/{token}', [ApiTokenController::class, 'destroy'])->whereNumber('token')->name('settings.api-tokens.destroy');
    Route::post('/settings/avatar', [TwoFactorController::class, 'updateAvatar'])->name('settings.avatar.update');
    Route::delete('/settings/avatar', [TwoFactorController::class, 'deleteAvatar'])->name('settings.avatar.delete');
    Route::post('/settings/marketing-preferences', [TwoFactorController::class, 'updateMarketingPreferences'])->name('settings.marketing.update');
    Route::post('/settings/notification-preferences', [TwoFactorController::class, 'updateNotificationPreferences'])->name('settings.notifications.update');
    Route::post('/settings/two-factor/enable', [TwoFactorController::class, 'enable'])->name('two-factor.enable');
    Route::post('/settings/two-factor/confirm', [TwoFactorController::class, 'confirm'])->name('two-factor.confirm');
    Route::post('/settings/two-factor/recovery-codes', [TwoFactorController::class, 'regenerateRecoveryCodes'])->name('two-factor.recovery-codes');
    Route::delete('/settings/two-factor', [TwoFactorController::class, 'disable'])->name('two-factor.disable');
    Route::get('/projects/create', [ProjectWebController::class, 'create'])->name('projects.create');
    Route::post('/projects', [ProjectWebController::class, 'store'])->name('projects.store');
    Route::get('/projects/{project:short_name}/manage', [ProjectWebController::class, 'manage'])->name('projects.manage');
    Route::post('/projects/{project:short_name}/badges', [ProjectBadgeController::class, 'store'])->name('projects.badges.store');
    Route::patch('/projects/{project:short_name}/badges/{badge}', [ProjectBadgeController::class, 'update'])->name('projects.badges.update');
    Route::post('/projects/{project:short_name}/badges/{badge}/awards', [ProjectBadgeController::class, 'award'])->name('projects.badges.award');
    Route::post('/projects/{project:short_name}/presenter-templates', [ProjectPresenterTemplateController::class, 'store'])->name('projects.presenter_templates.store');
    Route::get('/projects/{project:short_name}/qa', [QaReviewController::class, 'index'])->name('projects.qa');
    Route::post('/projects/{project:short_name}/qa/{task}/approve', [QaReviewController::class, 'approve'])->name('projects.qa.approve');
    Route::post('/projects/{project:short_name}/qa/{task}/promote', [QaReviewController::class, 'promote'])->name('projects.qa.promote');
    Route::delete('/projects/{project:short_name}/qa/{task}/honeypot', [QaReviewController::class, 'unpromote'])->name('projects.qa.unpromote');
    Route::get('/projects/{project:short_name}/dashboard', [CommunityController::class, 'projectDashboard'])->name('projects.dashboard');

    // Classroom & Service-Learning Mode
    Route::get('/classrooms', [ClassroomController::class, 'index'])->name('classrooms.index');
    Route::post('/classrooms', [ClassroomController::class, 'store'])->name('classrooms.store');
    Route::post('/classrooms/join', [ClassroomController::class, 'join'])->name('classrooms.join');
    Route::get('/classrooms/{classroom}', [ClassroomController::class, 'show'])->name('classrooms.show');
    Route::get('/classrooms/{classroom}/export', [ClassroomController::class, 'exportCsv'])->name('classrooms.export');
    Route::patch('/projects/{project:short_name}', [ProjectWebController::class, 'update'])->name('projects.update');
    Route::post('/projects/{project:short_name}/logo', [ProjectWebController::class, 'uploadLogo'])->name('projects.logo.upload');
    Route::post('/projects/{project:short_name}/feature-image', [ProjectWebController::class, 'uploadFeatureImage'])->name('projects.feature_image.upload');
    Route::delete('/projects/{project:short_name}/feature-image', [ProjectWebController::class, 'deleteFeatureImage'])->name('projects.feature_image.delete');
    Route::delete('/projects/{project:short_name}/logo', [ProjectWebController::class, 'deleteLogo'])->name('projects.logo.delete');
    Route::delete('/projects/{project:short_name}', [ProjectWebController::class, 'destroy'])->name('projects.destroy');
    Route::delete('/projects/{project:short_name}/tasks', [ProjectWebController::class, 'destroyAllTasks'])->name('projects.tasks.destroy_all');
    Route::delete('/projects/{project:short_name}/task-runs/reset', [ProjectWebController::class, 'resetTaskRuns'])->name('projects.task_runs.reset');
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
    Route::post('/projects/{project:short_name}/import/museum-api/preview', [ProjectWebController::class, 'previewMuseumApi'])->name('projects.import.museum_api.preview')->block(60, 10);
    Route::post('/projects/{project:short_name}/import/museum-api/all', [ProjectWebController::class, 'importAllMuseumApi'])->name('projects.import.museum_api.all')->block(60, 10);
    Route::post('/projects/{project:short_name}/import/museum-api', [ProjectWebController::class, 'importMuseumApi'])->name('projects.import.museum_api')->block(60, 10);
    Route::post('/projects/{project:short_name}/import/nhle', [ProjectWebController::class, 'importNhle'])->name('projects.import.nhle');
    Route::post('/projects/{project:short_name}/import/change-discovery', [ProjectWebController::class, 'importChangeDiscovery'])->name('projects.import.change_discovery');
    Route::post('/projects/{project:short_name}/import/flickr', [ProjectWebController::class, 'importFlickr'])->name('projects.import.flickr');

    Route::get('/projects/{project:short_name}/export/tasks/{format}', [ProjectExportController::class, 'tasks'])->name('projects.export.tasks');
    Route::get('/projects/{project:short_name}/export/task-runs/{format}', [ProjectExportController::class, 'taskRuns'])->name('projects.export.task_runs');
    Route::get('/projects/{project:short_name}/export/results/{format}', [ProjectExportController::class, 'results'])->name('projects.export.results');
    Route::put('/projects/{project:short_name}/survey', [ProjectSurveyController::class, 'update'])->name('projects.survey.update');
    Route::get('/projects/{project:short_name}/survey/export/{format}', [ProjectSurveyController::class, 'export'])->name('projects.survey.export');

    // Project Internationalisation
    Route::put('/projects/{project:short_name}/translations', [LocaleController::class, 'updateProjectTranslations'])
        ->name('projects.translations.update');

    // Admin RBAC Console
    Route::get('/admin/api-usage/export', AdminApiUsageExportController::class)->name('admin.api_usage.export');
    Route::get('/admin/badges', [AdminBadgeController::class, 'index'])->name('admin.badges.index');
    Route::post('/admin/badges', [AdminBadgeController::class, 'store'])->name('admin.badges.store');
    Route::post('/admin/badges/starters', [AdminBadgeController::class, 'starters'])->name('admin.badges.starters');
    Route::patch('/admin/badges/{badge}', [AdminBadgeController::class, 'update'])->name('admin.badges.update');
    Route::post('/admin/badges/{badge}/awards', [AdminBadgeController::class, 'award'])->name('admin.badges.award');
    Route::get('/admin/users', [AdminUserController::class, 'index'])->name('admin.users.index');
    Route::post('/admin/users', [AdminUserController::class, 'store'])->name('admin.users.store');
    Route::get('/admin/users/export/{format}', [AdminUserController::class, 'export'])->name('admin.users.export');
    Route::patch('/admin/users/{user}', [AdminUserController::class, 'update'])->name('admin.users.update');
    Route::patch('/admin/users/{user}/api-rate-limit', [AdminUserController::class, 'updateApiRateLimit'])->name('admin.users.api_rate_limit');
    Route::post('/admin/users/{user}/revoke-mfa', [AdminUserController::class, 'revokeMfa'])->name('admin.users.revoke_mfa');
    Route::post('/admin/users/{user}/impersonate', [AdminUserController::class, 'impersonate'])->name('admin.users.impersonate');
    Route::post('/admin/users/{user}/supporter-badge', [AdminUserController::class, 'awardSupporterBadge'])->name('admin.users.supporter_badge');
    Route::post('/impersonate/leave', [AdminUserController::class, 'leaveImpersonation'])->name('impersonate.leave');
    Route::delete('/admin/users/{user}', [AdminUserController::class, 'destroy'])->name('admin.users.destroy');

    // Admin Presenter Template Auto-Discovery & Governance
    Route::get('/admin/templates', [AdminTemplateController::class, 'index'])->name('admin.templates.index');
    Route::post('/admin/templates/{template}/toggle', [AdminTemplateController::class, 'toggle'])->name('admin.templates.toggle');
    Route::post('/admin/templates/policy', [AdminTemplateController::class, 'updatePolicy'])->name('admin.templates.policy');

    // Admin Interface Languages
    Route::get('/admin/locales', [AdminLocaleController::class, 'index'])->name('admin.locales.index');
    Route::post('/admin/locales', [AdminLocaleController::class, 'update'])->name('admin.locales.update');

    // Admin Global Site Settings (Announcements, Maintenance Mode, Beta Banner)
    Route::get('/admin/site-settings', [AdminSiteSettingsController::class, 'index'])->name('admin.site_settings.index');
    Route::post('/admin/site-settings', [AdminSiteSettingsController::class, 'update'])->name('admin.site_settings.update');
    Route::get('/admin/content-translations', [AdminContentTranslationController::class, 'index'])->name('admin.content_translations.index');
    Route::post('/admin/content-translations', [AdminContentTranslationController::class, 'update'])->name('admin.content_translations.update');

    // Admin Closed Beta Invites
    Route::get('/admin/invites', [AdminInviteController::class, 'index'])->name('admin.invites.index');
    Route::post('/admin/invites/settings', [AdminInviteController::class, 'updateSettings'])->name('admin.invites.settings');
    Route::post('/admin/invites', [AdminInviteController::class, 'store'])->name('admin.invites.store');
    Route::post('/admin/invites/{invite}/revoke', [AdminInviteController::class, 'revoke'])->name('admin.invites.revoke');
    Route::delete('/admin/invites/{invite}', [AdminInviteController::class, 'destroy'])->name('admin.invites.destroy');

    // Admin Legacy Task Imports
    Route::get('/admin/imports', [AdminImportController::class, 'index'])->name('admin.imports.index');
    Route::post('/admin/imports/upload', [AdminImportController::class, 'upload'])->name('admin.imports.upload');
    Route::post('/admin/imports/run', [AdminImportController::class, 'run'])->name('admin.imports.run');
    Route::post('/admin/imports/task-runs', [AdminImportController::class, 'runTaskRuns'])->name('admin.imports.task_runs');

    // Reverb WebSocket status
    Route::get('/admin/reverb', [AdminReverbController::class, 'index'])->name('admin.reverb.index');
});

Route::post('/locale', [LocaleController::class, 'update'])
    ->name('locale.update');

Route::get('/projects/{project:short_name}/contribute', [ProjectWebController::class, 'contribute'])
    ->name('projects.contribute');
Route::get('/projects/{project:short_name}/share-card', [ProjectShareCardController::class, 'show'])
    ->name('projects.share_card');
Route::get('/projects/{project:short_name}/share-card/qr.svg', [ProjectShareCardController::class, 'downloadQr'])
    ->name('projects.share_card.qr');
