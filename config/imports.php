<?php

return [
    'default_max_records' => (int) env('IMPORT_MAX_RECORDS', 500),
    'hard_max_records' => 100000,
];
