<?php

namespace App\Contracts;

interface TaskPreEnricher
{
    /**
     * Optionally enrich a task `info` payload (e.g. HTR draft or region proposals)
     * before persisting the Task.
     *
     * @param  array<string, mixed>  $taskInfo
     * @param  array<string, mixed>  $options
     * @return array<string, mixed>
     */
    public function enrich(array $taskInfo, array $options = []): array;
}
