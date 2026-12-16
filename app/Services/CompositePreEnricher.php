<?php

namespace App\Services;

use App\Contracts\TaskPreEnricher;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;

class CompositePreEnricher implements TaskPreEnricher
{
    public function __construct(private readonly WebhookPreEnricher $webhookEnricher) {}

    public function enrich(array $taskInfo, array $options = []): array
    {
        $imageUrl = $this->resolveOptimalImageUrl($taskInfo);

        // 1. Opt-in Gemini Vision HTR / OCR Draft
        if (! empty($options['gemini_htr']) && empty($taskInfo['ocr_draft']) && is_string($imageUrl) && $imageUrl !== '') {
            $prompt = trim((string) ($options['htr_prompt'] ?? ''))
                ?: 'Transcribe all visible handwritten or printed text in this archival document image line by line, preserving original spelling and line breaks. Output only the transcription text.';

            $text = $this->callGeminiVision($imageUrl, $prompt);
            if ($text !== null) {
                $taskInfo['ocr_draft'] = $text;
                $taskInfo['pre_enriched_by'] = 'gemini-vision-htr';
            }
        }

        // 2. Opt-in Gemini Vision Archival Tagging & Captioning
        if (! empty($options['gemini_vision_tags']) && is_string($imageUrl) && $imageUrl !== '') {
            $prompt = 'Provide a concise 1-sentence archival description of this image followed by a new line starting with "TAGS:" and 5-8 comma-separated subject keywords.';
            $result = $this->callGeminiVision($imageUrl, $prompt);
            if ($result !== null) {
                $parts = preg_split('/\R*TAGS:\s*/i', $result, 2);
                $taskInfo['ai_caption'] = trim($parts[0] ?? $result);
                if (! empty($parts[1])) {
                    $taskInfo['ai_tags'] = array_values(array_filter(array_map('trim', explode(',', $parts[1]))));
                }
            }
        }

        // 3. Opt-in External Webhook Pre-Enricher (e.g. Transkribus / eScriptorium / Python CV)
        if (! empty($options['webhook_url'])) {
            $taskInfo = $this->webhookEnricher->enrich($taskInfo, [
                'pre_enrich_url' => $options['webhook_url'],
            ]);
        }

        return $taskInfo;
    }

    private function resolveOptimalImageUrl(array $taskInfo): ?string
    {
        $iiifService = trim((string) ($taskInfo['iiif_service'] ?? ''));
        if ($iiifService !== '') {
            return rtrim($iiifService, '/').'/full/1000,/0/default.jpg';
        }

        $fallback = $taskInfo['image_url'] ?? $taskInfo['url_b'] ?? null;

        return is_string($fallback) && $fallback !== '' ? $fallback : null;
    }

    private function callGeminiVision(string $imageUrl, string $prompt): ?string
    {
        $apiKey = (string) config('services.gemini.api_key', '');
        if ($apiKey === '') {
            Log::warning('Gemini pre-enrichment opted in, but GEMINI_API_KEY is not configured.');

            return null;
        }

        $primaryModel = (string) config('services.gemini.model', 'gemini-3.5-flash');
        $fallbackModels = array_values(array_unique(array_filter([
            $primaryModel,
            'gemini-3.1-flash-lite',
            'gemini-flash-latest',
        ])));

        try {
            $imgRes = Http::timeout(20)->get($imageUrl);
            if (! $imgRes->successful()) {
                return null;
            }

            $mime = explode(';', (string) ($imgRes->header('Content-Type') ?: 'image/jpeg'))[0];
            $base64 = base64_encode($imgRes->body());

            foreach ($fallbackModels as $model) {
                Log::info('Gemini Vision pre-enrichment request', [
                    'model' => $model,
                    'image_url' => $imageUrl,
                    'mime_type' => $mime,
                    'bytes' => strlen($imgRes->body()),
                ]);

                $endpoint = "https://generativelanguage.googleapis.com/v1beta/models/{$model}:generateContent?key={$apiKey}";

                $res = Http::timeout(60)
                    ->withOptions(['force_ip_resolve' => 'v4', 'version' => '1.1'])
                    ->withHeaders(['Expect' => ''])
                    ->post($endpoint, [
                        'contents' => [[
                            'parts' => [
                                ['text' => $prompt],
                                [
                                    'inline_data' => [
                                        'mime_type' => $mime,
                                        'data' => $base64,
                                    ],
                                ],
                            ],
                        ]],
                    ]);

                if ($res->successful()) {
                    $text = $res->json('candidates.0.content.parts.0.text');

                    return is_string($text) && trim($text) !== '' ? trim($text) : null;
                }

                Log::warning('Gemini Vision pre-enrichment failed', [
                    'status' => $res->status(),
                    'model' => $model,
                    'image_url' => $imageUrl,
                    'body' => substr($res->body(), 0, 500),
                ]);

                if (! in_array($res->status(), [429, 503], true)) {
                    return null;
                }
            }

            return null;
        } catch (\Throwable $e) {
            Log::warning('Gemini Vision pre-enrichment exception', [
                'error' => $e->getMessage(),
                'image_url' => $imageUrl,
            ]);

            return null;
        }
    }
}
