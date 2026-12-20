<?php

namespace App\Services\Calibration;

class TextSimilarityScorer implements CalibrationScorer
{
    public function score(array $answer, array $gold, array $config = []): array
    {
        $ignored = array_map('strval', $config['ignored_fields'] ?? []);
        $details = [];
        $scores = [];

        foreach ($gold as $field => $expected) {
            if (in_array((string) $field, $ignored, true) || ! is_scalar($expected)) {
                continue;
            }

            $reference = $this->normalize((string) $expected);
            $candidate = $this->normalize((string) ($answer[$field] ?? ''));
            $length = max(mb_strlen($reference), mb_strlen($candidate));
            $distance = $length === 0 ? 0 : $this->editDistance($reference, $candidate);
            $score = $length === 0 ? 1.0 : max(0.0, 1 - ($distance / $length));
            $scores[] = $score;
            $details[(string) $field] = compact('reference', 'candidate', 'distance', 'score');
        }

        return [
            'score' => $scores === [] ? 0.0 : (float) (array_sum($scores) / count($scores)),
            'details' => $details,
        ];
    }

    private function normalize(string $value): string
    {
        $value = mb_strtolower(trim($value), 'UTF-8');

        return preg_replace('/\s+/u', ' ', $value) ?? $value;
    }

    private function editDistance(string $left, string $right): int
    {
        $leftChars = mb_str_split($left);
        $rightChars = mb_str_split($right);
        $previous = range(0, count($rightChars));

        foreach ($leftChars as $i => $leftChar) {
            $current = [$i + 1];
            foreach ($rightChars as $j => $rightChar) {
                $current[$j + 1] = min(
                    $current[$j] + 1,
                    $previous[$j + 1] + 1,
                    $previous[$j] + ($leftChar === $rightChar ? 0 : 1),
                );
            }
            $previous = $current;
        }

        return $previous[count($rightChars)];
    }
}
