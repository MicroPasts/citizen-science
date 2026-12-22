<?php

namespace Tests\Unit;

use App\Services\GeminiTextService;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Config;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class GeminiTextServiceTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        Cache::flush();
    }

    public function test_returns_null_when_api_key_is_missing(): void
    {
        Config::set('services.gemini.api_key', '');
        Http::fake();

        $service = new GeminiTextService;

        $this->assertFalse($service->isConfigured());
        $this->assertNull($service->calibrationHint(1, [], ['a' => 1], ['a' => 2]));
        $this->assertNull($service->checkSpamOrGibberish('asdfasdf'));
        $this->assertNull($service->draftProjectCopy('Test', 'Desc', 'generic'));
        Http::assertNothingSent();
    }

    public function test_calibration_hint_calls_gemini_and_caches_result(): void
    {
        Config::set('services.gemini.api_key', 'test-key');
        Config::set('services.gemini.model', 'gemini-3.5-flash');

        Http::fake([
            'https://generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [
                    ['content' => ['parts' => [['text' => 'Check the date format in the top-right corner.']]]],
                ],
            ], 200),
        ]);

        $service = new GeminiTextService;

        $first = $service->calibrationHint(10, ['title' => 'Diary'], ['year' => 1914], ['year' => 1941]);
        $second = $service->calibrationHint(10, ['title' => 'Diary'], ['year' => 1914], ['year' => 1941]);

        $this->assertSame('Check the date format in the top-right corner.', $first);
        $this->assertSame($first, $second);
        Http::assertSentCount(1);
    }

    public function test_check_spam_or_gibberish_parses_json_and_caches(): void
    {
        Config::set('services.gemini.api_key', 'test-key');

        Http::fake([
            'https://generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [
                    ['content' => ['parts' => [['text' => '{"is_spam": true, "reason": "Keyboard smash"}']]]],
                ],
            ], 200),
        ]);

        $service = new GeminiTextService;

        $result = $service->checkSpamOrGibberish('asdfjkl;asdfjkl;');

        $this->assertSame(['is_spam' => true, 'reason' => 'Keyboard smash'], $result);
        Http::assertSentCount(1);
    }

    public function test_draft_project_copy_returns_instructions_and_tips(): void
    {
        Config::set('services.gemini.api_key', 'test-key');

        Http::fake([
            'https://generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [
                    ['content' => ['parts' => [['text' => '{"instructions": "Transcribe the visible text.", "tips": ["Zoom in", "Use [unclear]", "Save often"]}']]]],
                ],
            ], 200),
        ]);

        $service = new GeminiTextService;

        $draft = $service->draftProjectCopy('Bronze Age', 'Transcribe index cards', 'transcription');

        $this->assertSame('Transcribe the visible text.', $draft['instructions']);
        $this->assertCount(3, $draft['tips']);
    }
}
