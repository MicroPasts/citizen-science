<?php

namespace App\Services\Calibration;

class CalibrationScorerFactory
{
    public function for(string $type): CalibrationScorer
    {
        return match ($type) {
            'exact_fields' => app(ExactFieldsScorer::class),
            'text_similarity' => app(TextSimilarityScorer::class),
            'w3c_region_iou' => app(W3cRegionIouScorer::class),
            'spatial_distance' => app(SpatialDistanceScorer::class),
            default => new UnsupportedCalibrationScorer($type),
        };
    }
}
