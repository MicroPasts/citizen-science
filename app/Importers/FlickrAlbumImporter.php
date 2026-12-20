<?php

namespace App\Importers;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use RuntimeException;

class FlickrAlbumImporter implements TaskImporter
{
    public function extract(array $config): iterable
    {
        $apiKey = trim((string) ($config['api_key'] ?? config('services.flickr.api_key', '')));
        if ($apiKey === '') {
            throw new RuntimeException('A Flickr API key is required (enter your personal key or set FLICKR_API_KEY in .env).');
        }

        $albumUrl = trim((string) ($config['album_url'] ?? ''));
        $commonsQuery = trim((string) ($config['commons_query'] ?? ''));
        $limit = max(1, min(250, (int) ($config['limit'] ?? 50)));
        $question = trim((string) ($config['question'] ?? ''));

        $params = [
            'api_key' => $apiKey,
            'format' => 'json',
            'nojsoncallback' => 1,
            'per_page' => $limit,
            'extras' => 'url_l,url_o,url_m,license,owner_name,date_taken,description',
        ];

        if ($albumUrl !== '') {
            if (! preg_match('#(?:albums|sets)/(\d+)#', $albumUrl, $m)) {
                if (ctype_digit($albumUrl)) {
                    $photosetId = $albumUrl;
                } else {
                    throw new RuntimeException('Could not parse Flickr album/photoset ID from URL.');
                }
            } else {
                $photosetId = $m[1];
            }

            $params['method'] = 'flickr.photosets.getPhotos';
            $params['photoset_id'] = $photosetId;
        } else {
            $params['method'] = 'flickr.photos.search';
            $params['is_commons'] = 'true';
            if ($commonsQuery !== '') {
                $params['text'] = $commonsQuery;
            }
        }

        try {
            $response = Http::timeout(25)->withoutRedirecting()->get('https://api.flickr.com/services/rest/', $params);
        } catch (ConnectionException) {
            throw new RuntimeException('Flickr API connection failed.');
        }
        if (! $response->successful()) {
            throw new RuntimeException("Flickr API request failed ({$response->status()}).");
        }

        $data = $response->json();
        if (($data['stat'] ?? '') !== 'ok') {
            throw new RuntimeException('Flickr API returned an error.');
        }

        $photos = $data['photoset']['photo'] ?? $data['photos']['photo'] ?? [];
        $ownerFallback = $data['photoset']['owner'] ?? null;

        foreach ($photos as $photo) {
            $id = (string) ($photo['id'] ?? '');
            $owner = (string) ($photo['owner'] ?? $ownerFallback ?? '');
            $imageUrl = $photo['url_l'] ?? $photo['url_o'] ?? $photo['url_m'] ?? null;

            if (! $imageUrl && $id !== '' && ! empty($photo['server']) && ! empty($photo['secret'])) {
                $imageUrl = "https://live.staticflickr.com/{$photo['server']}/{$id}_{$photo['secret']}_b.jpg";
            }

            if (! $imageUrl) {
                continue;
            }

            $sourceUri = ($owner !== '' && $id !== '')
                ? "https://www.flickr.com/photos/{$owner}/{$id}"
                : $imageUrl;

            $info = [
                'title' => (string) ($photo['title'] ?? "Flickr Photo {$id}"),
                'image_url' => $imageUrl,
                'url_b' => $imageUrl,
                'url_m' => $photo['url_m'] ?? $imageUrl,
                'owner_name' => $photo['ownername'] ?? null,
                'date_taken' => $photo['datetaken'] ?? null,
                'license' => 'Flickr Commons / Public Domain',
                'source_uri' => $sourceUri,
                'provider' => 'flickr',
            ];

            if ($question !== '') {
                $info['question'] = $question;
            }

            yield $info;
        }
    }
}
