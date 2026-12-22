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
     * #5: One-time project setup copy helper (volunteer instructions + help tips).
     *
     * @return array{instructions: string, tips: array<int, string>}|null
     */
    public function draftProjectCopy(string $projectName, string $shortDescription, string $template): ?array
    {
        if (! $this->isConfigured()) {
            return null;
        }

        $cacheKey = 'gemini:copy:'.sha1($projectName.'|'.$shortDescription.'|'.$template);

        /** @var array{instructions: string, tips: array<int, string>}|null $result */
        $result = Cache::remember($cacheKey, now()->addDays(7), function () use ($projectName, $shortDescription, $template): ?array {
            $prompt = "Draft concise volunteer instructions and 3 short tips for a citizen-science project.\n"
                ."Project: {$projectName}\n"
                ."Template: {$template}\n"
                ."Description: {$shortDescription}\n"
                .'Respond ONLY with JSON: {"instructions": "...", "tips": ["...", "...", "..."]}.';

            $raw = $this->generateText($prompt, 300);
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

    private function generateText(string $prompt, int $maxOutputTokens = 200): ?string
    {
        $apiKey = (string) config('services.gemini.api_key', '');
        if ($apiKey === '') {
            return null;
        }

        $primaryModel = (string) config('services.gemini.model', 'gemini-3.5-flash');
        $models = array_values(array_unique([
            $primaryModel,
            'gemini-3.5-flash',
            'gemini-3.1-flash-lite',
            'gemini-flash-latest',
        ]));

        foreach ($models as $model) {
            try {
                $response = Http::timeout(10)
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
