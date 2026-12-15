<?php

namespace App\Contracts;

interface PythonReducerClient
{
    /**
     * Align multi-volunteer HTR text transcriptions (e.g. poly_line_text_reducer).
     *
     * @param  list<string>  $transcriptions
     * @return array<string, mixed>
     */
    public function reduceTextLines(array $transcriptions): array;

    /**
     * Composite multiple volunteer alpha masks into a consensus mask.
     *
     * @param  list<array<string, mixed>>  $masks
     * @return array<string, mixed>
     */
    public function compositeMasks(array $masks): array;
}
