<?php

namespace App\Services\Calibration;

class SpatialDistanceScorer extends UnsupportedCalibrationScorer
{
    public function __construct()
    {
        parent::__construct('spatial_distance');
    }

    // TODO: Compare configured latitude/longitude points using geodesic distance.
}
