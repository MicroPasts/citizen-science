<?php

namespace App\Services\Calibration;

class W3cRegionIouScorer extends UnsupportedCalibrationScorer
{
    public function __construct()
    {
        parent::__construct('w3c_region_iou');
    }

    // TODO: Parse W3C selector regions and compute polygon intersection-over-union.
}
