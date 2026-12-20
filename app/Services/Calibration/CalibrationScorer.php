<?php

namespace App\Services\Calibration;

interface CalibrationScorer
{
    /**
     * @param  array<string, mixed>  $answer
     * @param  array<string, mixed>  $gold
     * @param  array<string, mixed>  $config
     * @return array{score: float, details: array<string, mixed>}
     */
    public function score(array $answer, array $gold, array $config = []): array;
}
