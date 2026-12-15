<?php

namespace App\Importers;

interface TaskImporter
{
    /**
     * Extract task `info` payloads from the given configuration.
     *
     * @param  array<string, mixed>  $config
     * @return iterable<array<string, mixed>>
     */
    public function extract(array $config): iterable;
}
