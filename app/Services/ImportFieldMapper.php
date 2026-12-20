<?php

namespace App\Services;

use Illuminate\Support\Arr;

class ImportFieldMapper
{
    /**
     * @param  array<string, mixed>  $record
     * @param  array<string, string>  $fieldMap
     * @return array<string, mixed>
     */
    public function map(array $record, array $fieldMap, ?string $imagePath = null, ?string $question = null): array
    {
        $mapped = $fieldMap === []
            ? $record
            : $this->mapSelectedFields($record, $fieldMap);

        if ($imagePath !== null && $imagePath !== '') {
            $image = Arr::get($record, $imagePath);
            if ($this->validImageUrl($image)) {
                $mapped['image_url'] = $image;
            }
        }
        if ($question && ! isset($mapped['question'])) {
            $mapped['question'] = $question;
        }

        return $mapped;
    }

    /** @param array<string, string> $fieldMap */
    private function mapSelectedFields(array $record, array $fieldMap): array
    {
        $mapped = [];
        foreach ($fieldMap as $target => $source) {
            $value = Arr::get($record, $source);
            if ($value !== null) {
                Arr::set($mapped, $target, $value);
            }
        }

        return $mapped;
    }

    private function validImageUrl(mixed $value): bool
    {
        return is_string($value) && $value !== '' && filter_var($value, FILTER_VALIDATE_URL);
    }
}
