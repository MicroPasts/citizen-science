<?php

namespace App\Services;

use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class GeminiTextService
{
    public function isConfigured(): bool
    {
        return (string) config('services.gemini.api_key', '') !== '';
    }

    /**
     * #3: Generate a short, cached coaching hint when a contributor misses a calibration/honeypot task.
     *
     * @param  array<string, mixed>  $taskInfo
     * @param  array<string, mixed>  $expected
     * @param  array<string, mixed>  $submitted
     */
    public function calibrationHint(int $taskId, array $taskInfo, array $expected, array $submitted): ?string
    {
        if (! $this->isConfigured()) {
            return null;
        }

        $cacheKey = 'gemini:cal_hint:'.$taskId.':'.md5((string) json_encode($expected));

        return Cache::remember($cacheKey, now()->addDays(30), function () use ($taskInfo, $expected, $submitted): ?string {
            $prompt = "You are a helpful citizen-science tutor. A volunteer missed a calibration task.\n"
                .'Task context: '.json_encode($taskInfo)."\n"
                .'Expected answer: '.json_encode($expected)."\n"
                .'Submitted answer: '.json_encode($submitted)."\n"
                .'Write 1-2 concise sentences explaining what to look for next time. Do not scold.';

            return $this->generateText($prompt, 120);
        });
    }

    /**
     * #4: Lightweight spam/gibberish triage for suspicious free-text submissions.
     *
     * @return array{is_spam: bool, reason: string}|null
     */
    public function checkSpamOrGibberish(string $text): ?array
    {
        $trimmed = trim($text);
        if ($trimmed === '' || ! $this->isConfigured()) {
            return null;
        }

        $cacheKey = 'gemini:spam:'.sha1($trimmed);

        /** @var array{is_spam: bool, reason: string}|null $result */
        $result = Cache::remember($cacheKey, now()->addDays(7), function () use ($trimmed): ?array {
            $prompt = 'Classify whether the following citizen-science submission is spam, gibberish, or off-topic. '
                .'Respond ONLY with JSON: {"is_spam": true|false, "reason": "short reason"}. '
                ."Submission:\n".$trimmed;

            $raw = $this->generateText($prompt, 80);
            if ($raw === null) {
                return null;
            }

            $cleaned = trim((string) preg_replace('/^```(?:json)?\s*|\s*```$/m', '', $raw));
            $decoded = json_decode($cleaned, true);

            if (! is_array($decoded) || ! array_key_exists('is_spam', $decoded)) {
                return null;
            }

            return [
                'is_spam' => (bool) $decoded['is_spam'],
                'reason' => is_string($decoded['reason'] ?? null) ? $decoded['reason'] : '',
            ];
        });

        return $result;
    }

    /**
     * #5: One-time project setup copy helper (volunteer instructions + help tips), grounded in template & fields.
     *
     * @param  array<int, array<string, mixed>>  $fields
     * @return array{instructions: string, tips: array<int, string>}|null
     */
    public function draftProjectCopy(string $projectName, string $shortDescription, string $template, array $fields = []): ?array
    {
        if (! $this->isConfigured()) {
            return null;
        }

        $fieldSummary = array_map(
            fn (array $f) => ($f['label'] ?? $f['name'] ?? 'field').' ('.($f['type'] ?? 'text').')',
            $fields
        );
        $cacheKey = 'gemini:copy:'.sha1($projectName.'|'.$shortDescription.'|'.$template.'|'.json_encode($fieldSummary));

        /** @var array{instructions: string, tips: array<int, string>}|null $result */
        $result = Cache::remember($cacheKey, now()->addDays(7), function () use ($projectName, $shortDescription, $template, $fieldSummary): ?array {
            $fieldsLine = $fieldSummary !== [] ? 'Fields: '.implode(', ', $fieldSummary)."\n" : '';
            $prompt = "Draft concise volunteer instructions and 3 short tips for a citizen-science project.\n"
                ."Only reference the provided project details and fields; do not invent facts.\n"
                ."Project: {$projectName}\n"
                ."Template: {$template}\n"
                .$fieldsLine
                ."Notes: {$shortDescription}\n"
                .'Respond ONLY with JSON: {"instructions": "...", "tips": ["...", "...", "..."]}.';

            $raw = $this->generateText($prompt, 600);
            if ($raw === null) {
                return null;
            }

            $cleaned = trim((string) preg_replace('/^```(?:json)?\s*|\s*```$/m', '', $raw));
            $decoded = json_decode($cleaned, true);

            if (! is_array($decoded) || ! is_string($decoded['instructions'] ?? null)) {
                return null;
            }

            $tips = is_array($decoded['tips'] ?? null)
                ? array_values(array_filter($decoded['tips'], 'is_string'))
                : [];

            return [
                'instructions' => $decoded['instructions'],
                'tips' => $tips,
            ];
        });

        return $result;
    }

    /**
     * Summarize where contributors disagreed on a conflicted task for QA reviewers.
     *
     * @param  array<int, array<string, mixed>>  $runs
     */
    public function summarizeQaConflict(int $taskId, array $runs): ?string
    {
        if (! $this->isConfigured() || $runs === []) {
            return null;
        }

        $cacheKey = 'gemini:qa_conflict:'.$taskId.':'.md5((string) json_encode($runs));

        return Cache::remember($cacheKey, now()->addDays(7), function () use ($runs): ?string {
            $prompt = "Summarize in 1-2 concise sentences where these citizen-science submissions disagree. Be specific about the differing values.\n"
                .'Submissions: '.json_encode($runs);

            return $this->generateText($prompt, 120);
        });
    }

    private function generateText(string $prompt, int $maxOutputTokens = 200): ?string
    {
        $apiKey = (string) config('services.gemini.api_key', '');
        if ($apiKey === '') {
            return null;
        }

        $models = array_values(array_unique([
            'gemini-2.5-flash',
            'gemini-2.5-flash-lite',
            'gemini-flash-latest',
            (string) config('services.gemini.model', 'gemini-2.5-flash'),
        ]));

        foreach ($models as $model) {
            try {
                $response = Http::timeout(5)
                    ->post("https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent?key={$apiKey}", [
                        'contents' => [
                            ['parts' => [['text' => $prompt]]],
                        ],
                        'generationConfig' => [
                            'maxOutputTokens' => $maxOutputTokens,
                            'temperature' => 0.2,
                        ],
                    ]);

                if ($response->successful()) {
                    $text = $response->json('candidates.0.content.parts.0.text');
                    if (is_string($text) && trim($text) !== '') {
                        return trim($text);
                    }
                } else {
                    Log::warning('GeminiTextService non-2xx response', [
                        'model' => $model,
                        'status' => $response->status(),
                        'body' => mb_substr($response->body(), 0, 500),
                    ]);
                }
            } catch (Throwable $e) {
                Log::warning('GeminiTextService request failed', [
                    'model' => $model,
                    'error' => $e->getMessage(),
                ]);
            }
        }

        return null;
    }
}
