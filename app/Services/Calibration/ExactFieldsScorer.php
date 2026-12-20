<?php

namespace App\Services\Calibration;

class ExactFieldsScorer implements CalibrationScorer
{
    public function score(array $answer, array $gold, array $config = []): array
    {
        $ignored = array_map('strval', $config['ignored_fields'] ?? []);
        $weights = is_array($config['weights'] ?? null) ? $config['weights'] : [];
        $details = [];
        $earned = 0.0;
        $total = 0.0;

        foreach ($gold as $field => $expected) {
            if (in_array((string) $field, $ignored, true)) {
                continue;
            }

            $weight = max(0.0, (float) ($weights[$field] ?? 1.0));
            $actual = $answer[$field] ?? null;
            $matches = is_array($expected) && is_array($actual)
                ? $this->sameSet($expected, $actual)
                : $this->normalized($expected) === $this->normalized($actual);

            $details[(string) $field] = [
                'expected' => $expected,
                'actual' => $actual,
                'matched' => $matches,
                'weight' => $weight,
            ];
            $total += $weight;
            if ($matches) {
                $earned += $weight;
            }
        }

        return [
            'score' => $total > 0 ? $earned / $total : 0.0,
            'details' => $details,
        ];
    }

    private function normalized(mixed $value): mixed
    {
        return is_string($value) ? mb_strtolower(trim($value), 'UTF-8') : $value;
    }

    /** @param list<mixed> $left @param list<mixed> $right */
    private function sameSet(array $left, array $right): bool
    {
        $left = array_map(fn ($value) => serialize($this->normalized($value)), $left);
        $right = array_map(fn ($value) => serialize($this->normalized($value)), $right);
        $left = array_values(array_unique($left));
        $right = array_values(array_unique($right));
        sort($left);
        sort($right);

        return $left === $right;
    }
}
