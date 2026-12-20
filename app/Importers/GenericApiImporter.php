<?php

namespace App\Importers;

use App\Services\PublicHttpClient;
use Illuminate\Support\Arr;

class GenericApiImporter implements TaskImporter
{
    public function __construct(private PublicHttpClient $http) {}

    public function extract(array $config): iterable
    {
        $url = (string) ($config['url'] ?? '');
        $itemsPath = trim((string) ($config['items_path'] ?? ''));
        $authHeader = trim((string) ($config['auth_header'] ?? ''));
        $question = $config['question'] ?? null;

        if ($url === '') {
            return [];
        }

        $headers = $authHeader !== '' ? ['Authorization' => $authHeader] : [];
        $payload = $this->http->request('GET', $url, headers: $headers)->json();
        if (! is_array($payload)) {
            return [];
        }

        $items = $itemsPath !== '' ? Arr::get($payload, $itemsPath, []) : $payload;
        if (! is_array($items)) {
            return [];
        }

        if (! array_is_list($items)) {
            $items = [$items];
        }

        foreach ($items as $item) {
            $record = is_array($item) ? $item : ['value' => $item];
            if ($question && ! isset($record['question'])) {
                $record['question'] = $question;
            }
            yield $record;
        }
    }
}
