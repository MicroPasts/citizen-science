<?php

namespace App\Importers;

use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Http;

class GenericApiImporter implements TaskImporter
{
    public function extract(array $config): iterable
    {
        $url = (string) ($config['url'] ?? '');
        $itemsPath = trim((string) ($config['items_path'] ?? ''));
        $authHeader = trim((string) ($config['auth_header'] ?? ''));
        $question = $config['question'] ?? null;

        if ($url === '') {
            return [];
        }

        $request = Http::timeout(30)->acceptJson();
        if ($authHeader !== '') {
            $request = $request->withHeaders(['Authorization' => $authHeader]);
        }

        $payload = $request->get($url)->throw()->json();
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
