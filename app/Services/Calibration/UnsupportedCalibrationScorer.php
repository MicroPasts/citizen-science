<?php

namespace App\Services\Calibration;

class UnsupportedCalibrationScorer implements CalibrationScorer
{
    public function __construct(private string $type) {}

    public function score(array $answer, array $gold, array $config = []): array
    {
        return [
            'score' => 0.0,
            'details' => [
                'error' => "Calibration scorer '{$this->type}' is not implemented.",
                'status' => 'unsupported',
            ],
        ];
    }
}
