<?php

use App\Http\Controllers\Api\AiAssistantController;
use App\Http\Controllers\Api\DataOutController;
use App\Http\Controllers\Api\ExternalLookupController;
use App\Http\Controllers\Api\OpenBadgesController;
use App\Http\Controllers\Api\ProjectController;
use App\Http\Controllers\Api\TaskCommentController;
use App\Http\Controllers\Api\TaskImportController;
use App\Http\Controllers\Api\TaskRunController;
use App\Http\Controllers\Api\TemplateController;
use App\Http\Controllers\DiscoverController;
use App\Http\Controllers\ProjectSurveyController;
use App\Http\Controllers\WebhookDeliveryController;
use App\Http\Middleware\ThrottleApiV1;
use Illuminate\Support\Facades\Route;

Route::prefix('v1')->middleware(ThrottleApiV1::class)->group(function () {
    Route::get('/templates', [TemplateController::class, 'index']);
    Route::get('/discover', [DiscoverController::class, 'api']);
    Route::get('/lookups/geonames', [ExternalLookupController::class, 'geonames'])->middleware('throttle:60,1');
    Route::get('/lookups/nhle', [ExternalLookupController::class, 'nhle'])->middleware('throttle:60,1');
    Route::get('/lookups/places', [ExternalLookupController::class, 'places'])->middleware('throttle:60,1');
    Route::get('/projects', [ProjectController::class, 'index']);
    Route::get('/projects/{project:short_name}', [ProjectController::class, 'show']);
    Route::get('/projects/{project:short_name}/newtask', [ProjectController::class, 'newTask']);
    Route::get('/projects/{project:short_name}/task-search', [ProjectController::class, 'searchTasks']);
    Route::post('/projects/{project:short_name}/task-search/{taskId}', [ProjectController::class, 'selectTask'])->whereNumber('taskId');
    Route::get('/projects/{project:short_name}/userprogress', [ProjectController::class, 'userProgress']);
    Route::get('/projects/{project:short_name}/survey/check', [ProjectSurveyController::class, 'check']);
    Route::post('/projects/{project:short_name}/survey/responses', [ProjectSurveyController::class, 'storeResponse'])->middleware('throttle:30,1');

    Route::post('/taskruns', [TaskRunController::class, 'store'])->middleware('throttle:60,1');
    Route::post('/taskrun', [TaskRunController::class, 'store'])->middleware('throttle:60,1');

    // Auditing & Standards-Native Data Out endpoints
    Route::get('/projects/{project:short_name}/tasks.json', [DataOutController::class, 'tasks']);
    Route::get('/projects/{project:short_name}/task_runs.json', [DataOutController::class, 'taskRuns']);
    Route::get('/projects/{project:short_name}/annotations.jsonld', [DataOutController::class, 'annotationsJsonLd']);
    Route::get('/projects/{project:short_name}/consensus-geojson', [DataOutController::class, 'consensusGeoJson']);
    Route::get('/projects/{project:short_name}/citation.json', [DataOutController::class, 'citation']);

    // Contextual Talk discussion threads per task/canvas
    Route::get('/tasks/{task}/comments', [TaskCommentController::class, 'index']);
    Route::post('/tasks/{task}/comments', [TaskCommentController::class, 'store']);

    // Open Badges v2 JSON-LD Publishing
    Route::get('/openbadges/issuer.json', [OpenBadgesController::class, 'issuer']);
    Route::get('/openbadges/badges/{badge:slug}.json', [OpenBadgesController::class, 'badgeClass']);
    Route::get('/openbadges/assertions/{uuid}.json', [OpenBadgesController::class, 'assertion']);

    Route::middleware('auth:sanctum')->group(function () {
        Route::post('/ai/draft-project-copy', [AiAssistantController::class, 'draftProjectCopy'])->middleware('throttle:10,1');
        Route::post('/ai/summarize-qa-conflict', [AiAssistantController::class, 'summarizeQaConflict'])->middleware('throttle:20,1');
        Route::get('/projects/{project:short_name}/webhook-deliveries', [WebhookDeliveryController::class, 'index']);
        Route::post('/projects/{project:short_name}/webhook-deliveries/{delivery}/replay', [WebhookDeliveryController::class, 'replay']);
        Route::post('/projects/{project:short_name}/import/csv', [TaskImportController::class, 'importCsv']);
        Route::post('/projects/{project:short_name}/import/json', [TaskImportController::class, 'importJson']);
        Route::post('/projects/{project:short_name}/import/google', [TaskImportController::class, 'importGoogle']);
    });
});
