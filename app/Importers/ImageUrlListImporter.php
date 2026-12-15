<?php

namespace App\Importers;

class ImageUrlListImporter implements TaskImporter
{
    public function extract(array $config): iterable
    {
        $rawUrls = (string) ($config['urls'] ?? '');
        $question = $config['question'] ?? null;

        $lines = preg_split('/\R+/', trim($rawUrls)) ?: [];

        foreach ($lines as $index => $line) {
            $url = trim($line);
            if ($url === '' || ! filter_var($url, FILTER_VALIDATE_URL)) {
                continue;
            }

            yield array_filter([
                'question' => $question,
                'image_url' => $url,
                'index' => $index + 1,
            ], fn ($v) => $v !== null);
        }
    }
}
