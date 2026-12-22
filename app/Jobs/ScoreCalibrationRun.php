<?php

namespace App\Jobs;

use App\Models\ContributorReliability;
use App\Models\TaskRun;
use App\Services\Calibration\CalibrationScorerFactory;
use App\Services\GeminiTextService;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Facades\DB;

class ScoreCalibrationRun implements ShouldBeUnique, ShouldQueue
{
    use Queueable;

    public int $tries = 3;

    public int $uniqueFor = 300;

    public function __construct(public int $taskRunId)
    {
        $this->onQueue('default');
    }

    public function uniqueId(): string
    {
        return "score-calibration-run:{$this->taskRunId}";
    }

    public function handle(CalibrationScorerFactory $scorers, GeminiTextService $gemini): void
    {
        $run = TaskRun::with(['task.taskCalibration'])->find($this->taskRunId);
        $calibration = $run?->task?->taskCalibration;
        if (! $run || ! $run->is_calibration || $run->calibration_score !== null || ! $calibration?->is_honeypot || ! is_array($run->info)) {
            return;
        }

        $result = $scorers
            ->for((string) ($calibration->scorer_type ?? 'exact_fields'))
            ->score($run->info, $calibration->gold_payload ?? [], $calibration->scorer_config ?? []);
        $score = max(0.0, min(1.0, (float) $result['score']));

        $details = is_array($result['details']) ? $result['details'] : [];
        if ($score < 0.7) {
            $hint = $gemini->calibrationHint(
                $run->task_id,
                is_array($run->task?->info) ? $run->task->info : [],
                is_array($calibration->gold_payload) ? $calibration->gold_payload : [],
                $run->info
            );
            if ($hint !== null) {
                $details['ai_hint'] = $hint;
            }
        }

        DB::transaction(function () use ($run, $score, $details) {
            $run->update([
                'calibration_score' => $score,
                'calibration_details' => $details,
            ]);

            if (! $run->user_id) {
                return;
            }

            $category = $run->template_category ?: '__all__';
            $reliability = ContributorReliability::firstOrCreate([
                'project_id' => $run->project_id,
                'user_id' => $run->user_id,
                'template_category' => $category,
            ], [
                'score' => 0.5,
                'sample_count' => 0,
            ]);

            $newCount = $reliability->sample_count + 1;
            $newScore = $reliability->sample_count === 0
                ? $score
                : (0.2 * $score) + (0.8 * $reliability->score);

            $reliability->update([
                'score' => max(0.0, min(1.0, $newScore)),
                'sample_count' => $newCount,
            ]);
        });
    }
}
