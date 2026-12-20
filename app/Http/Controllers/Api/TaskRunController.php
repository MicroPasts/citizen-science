<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Project;
use App\Models\Task;
use App\Services\TaskScheduler;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class TaskRunController extends Controller
{
    public function store(Request $request, TaskScheduler $scheduler): JsonResponse
    {
        $validated = $request->validate([
            'project_id' => ['required', 'integer', 'exists:projects,id'],
            'task_id' => ['required', 'integer', 'exists:tasks,id'],
            'info' => ['required', 'array'],
        ]);

        $project = Project::findOrFail($validated['project_id']);
        $user = $request->user('sanctum') ?? $request->user();

        if (! $project->allow_anonymous_contributors && ! $user) {
            return response()->json(['message' => 'Authentication required for this project.'], 401);
        }

        $task = Task::where('project_id', $project->id)
            ->findOrFail($validated['task_id']);

        $sanitizedInfo = $this->sanitizePayload($validated['info']);

        $errors = $this->validateAgainstSchema($project, $sanitizedInfo);
        if (! empty($errors)) {
            return response()->json([
                'message' => 'Validation failed for submitted answer.',
                'errors' => $errors,
            ], 422);
        }

        $taskRun = $scheduler->submitRun(
            $project,
            $task,
            $sanitizedInfo,
            $user,
            $request->ip()
        );

        $trainingCalibration = $task->taskCalibration()
            ->where('is_honeypot', true)
            ->where('mode', 'training')
            ->first();

        if ($trainingCalibration) {
            return response()->json([
                ...$taskRun->fresh()->toArray(),
                'calibration_feedback' => [
                    'score' => $taskRun->fresh()->calibration_score,
                    'reference' => $trainingCalibration->gold_payload,
                ],
            ], 201);
        }

        return response()->json($taskRun, 201);
    }

    /**
     * Recursively strip HTML/script tags, null bytes, and dangerous control chars.
     */
    private function sanitizePayload(mixed $value, int $depth = 0): mixed
    {
        if ($depth > 10) {
            return null;
        }

        if (is_string($value)) {
            $clean = str_replace("\0", '', $value);
            $clean = preg_replace('/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/u', '', $clean) ?? '';
            $clean = strip_tags($clean);

            return mb_substr(trim($clean), 0, 10000);
        }

        if (is_array($value)) {
            $out = [];
            foreach (array_slice($value, 0, 200, true) as $k => $v) {
                $cleanKey = is_string($k) ? preg_replace('/[^a-zA-Z0-9_\-\.\:]/', '', $k) : $k;
                $out[$cleanKey] = $this->sanitizePayload($v, $depth + 1);
            }

            return $out;
        }

        if (is_int($value) || is_float($value) || is_bool($value) || is_null($value)) {
            return $value;
        }

        return null;
    }

    /**
     * Enforce required fields, option allowlists, geopoint bounds, and max lengths.
     *
     * @return array<string, string>
     */
    private function validateAgainstSchema(Project $project, array $info): array
    {
        $schema = $project->presenter_config['schema'] ?? null;
        if (! is_array($schema) || empty($schema)) {
            return [];
        }

        $errors = [];

        foreach ($schema as $field) {
            if (! is_array($field) || empty($field['key'])) {
                continue;
            }

            $key = (string) $field['key'];
            $label = (string) ($field['label'] ?? $key);
            $type = (string) ($field['type'] ?? 'text');
            $required = (bool) ($field['required'] ?? false);
            $val = $info[$key] ?? null;

            $isEmpty = match ($type) {
                'multiselect' => ! is_array($val) || count($val) === 0,
                'geopoint' => ! is_array($val) || trim((string) ($val['lat'] ?? '')) === '' || trim((string) ($val['lon'] ?? '')) === '',
                default => is_null($val) || (is_string($val) && trim($val) === ''),
            };

            if ($required && $isEmpty) {
                $errors[$key] = "{$label} is required.";

                continue;
            }

            if ($isEmpty) {
                continue;
            }

            if (in_array($type, ['select', 'radio'], true) && ! empty($field['options']) && is_array($field['options'])) {
                if (! in_array((string) $val, $field['options'], true)) {
                    $errors[$key] = "{$label} contains an invalid selection.";
                }
            } elseif ($type === 'multiselect' && ! empty($field['options']) && is_array($field['options'])) {
                if (! is_array($val) || array_diff($val, $field['options']) !== []) {
                    $errors[$key] = "{$label} contains one or more invalid options.";
                }
            } elseif ($type === 'geopoint' && is_array($val)) {
                $lat = filter_var($val['lat'] ?? null, FILTER_VALIDATE_FLOAT);
                $lon = filter_var($val['lon'] ?? null, FILTER_VALIDATE_FLOAT);
                if ($lat === false || $lon === false || $lat < -90 || $lat > 90 || $lon < -180 || $lon > 180) {
                    $errors[$key] = "{$label} must have valid latitude (-90..90) and longitude (-180..180).";
                }
            } elseif (is_string($val)) {
                $maxLen = (int) ($field['maxLength'] ?? ($type === 'textarea' ? 5000 : 500));
                if (mb_strlen($val) > $maxLen) {
                    $errors[$key] = "{$label} exceeds maximum length of {$maxLen} characters.";
                }
            }
        }

        return $errors;
    }
}
