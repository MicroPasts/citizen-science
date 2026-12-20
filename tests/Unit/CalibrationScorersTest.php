<?php

namespace Tests\Unit;

use App\Services\Calibration\ExactFieldsScorer;
use App\Services\Calibration\TextSimilarityScorer;
use PHPUnit\Framework\TestCase;

class CalibrationScorersTest extends TestCase
{
    public function test_exact_fields_supports_exact_values_set_matches_weights_and_ignored_fields(): void
    {
        $result = (new ExactFieldsScorer)->score(
            ['type' => 'Axe', 'materials' => ['bronze', 'wood'], 'rating' => 5],
            ['type' => 'axe', 'materials' => ['wood', 'bronze'], 'rating' => 4, 'notes' => 'ignored'],
            [
                'weights' => ['type' => 2, 'materials' => 1, 'rating' => 1],
                'ignored_fields' => ['notes'],
            ],
        );

        $this->assertSame(0.75, $result['score']);
        $this->assertTrue($result['details']['materials']['matched']);
        $this->assertFalse($result['details']['rating']['matched']);
    }

    public function test_text_similarity_normalizes_case_and_whitespace_before_comparing(): void
    {
        $exact = (new TextSimilarityScorer)->score(
            ['transcription' => "  Bronze\n  AXE "],
            ['transcription' => 'bronze axe'],
        );
        $partial = (new TextSimilarityScorer)->score(
            ['transcription' => 'Bronze axe'],
            ['transcription' => 'Bronze adze'],
        );

        $this->assertSame(1.0, $exact['score']);
        $this->assertGreaterThan(0.6, $partial['score']);
        $this->assertLessThan(1.0, $partial['score']);
    }
}
