<?php

namespace App\Importers;

use Illuminate\Support\Facades\Http;
use InvalidArgumentException;
use RuntimeException;

class NhleImporter implements TaskImporter
{
    private const SERVER = 'https://services-eu1.arcgis.com/ZOdPfBS3aqqDYPUQ/ArcGIS/rest/services/National_Heritage_List_for_England_NHLE_v02_VIEW/FeatureServer';

    public const LAYERS = [0 => 'Listed Building', 6 => 'Scheduled Monument', 7 => 'Park or Garden', 8 => 'Battlefield', 9 => 'Protected Wreck', 10 => 'World Heritage Site'];

    public function extract(array $config): iterable
    {
        $limit = (int) $config['limit'];
        $seen = [];
        foreach (array_keys(self::LAYERS) as $layer) {
            $offset = 0;
            do {
                $page = $this->page($config, $layer, $offset, $limit);
                foreach ($page['records'] as $record) {
                    if (isset($seen[$record['source_uri']])) {
                        continue;
                    }
                    $seen[$record['source_uri']] = true;
                    yield $record;
                    if (count($seen) >= $limit) {
                        return;
                    }
                }
                $offset += $page['count'];
            } while ($page['more']);
        }
    }

    /**
     * @return array{records: list<array<string, mixed>>, count: int, more: bool}
     */
    public function page(array $config, int $layer, int $offset, int $pageSize = 100): array
    {
        if (! isset(self::LAYERS[$layer]) || $offset < 0 || $pageSize < 1) {
            throw new InvalidArgumentException('Invalid NHLE layer or page.');
        }

        $params = [
            'where' => $config['mode'] === 'search' ? $this->searchWhere($config['query']) : '1=1',
            'outFields' => '*',
            'returnGeometry' => 'false',
            'orderByFields' => 'ListEntry ASC, OBJECTID ASC',
            'f' => 'json',
            'resultOffset' => $offset,
            'resultRecordCount' => $pageSize,
        ];

        if ($config['mode'] === 'area') {
            $params['inSR'] = 4326;
            $params['spatialRel'] = 'esriSpatialRelIntersects';
            if (! empty($config['boundary'])) {
                $params['geometryType'] = 'esriGeometryPolygon';
                $params['geometry'] = json_encode(self::polygon($config['boundary']), JSON_THROW_ON_ERROR);
            } else {
                $params['geometryType'] = 'esriGeometryEnvelope';
                $params['geometry'] = implode(',', [$config['west'], $config['south'], $config['east'], $config['north']]);
            }
        }

        $response = Http::connectTimeout(5)->timeout(15)->asForm()->post(self::SERVER."/{$layer}/query", $params)->throw()->json();
        if (! is_array($response) || isset($response['error']) || ! is_array($response['features'] ?? null)) {
            throw new RuntimeException('Historic England NHLE returned an invalid response: '.json_encode($response['error'] ?? null));
        }
        $count = count($response['features']);
        $more = $response['exceededTransferLimit'] ?? ($count === $pageSize);
        if (! is_bool($more) || ($count === 0 && $more)) {
            throw new RuntimeException('Historic England NHLE returned an invalid pagination response.');
        }

        $records = [];
        foreach ($response['features'] as $feature) {
            $attributes = $feature['attributes'] ?? [];
            $id = (string) ($attributes['ListEntry'] ?? '');
            if (! ctype_digit($id)) {
                continue;
            }
            $category = self::LAYERS[$layer];
            $title = (string) ($attributes['Name'] ?? '');
            $grade = (string) ($attributes['Grade'] ?? '');
            $ngr = (string) ($attributes['NGR'] ?? '');
            $records[] = array_filter([
                'provider' => 'nhle',
                'title' => $title,
                'text' => implode("\n", array_filter([$title, $category, 'List entry: '.$id, $grade !== '' ? 'Grade: '.$grade : '', $ngr !== '' ? 'Grid reference: '.$ngr : ''])),
                'list_entry' => $id,
                'category' => $category,
                'grade' => $grade,
                'ngr' => $ngr,
                'source_uri' => 'https://historicengland.org.uk/listing/the-list/list-entry/'.$id,
                'license' => 'OGL-UK-3.0',
                'attribution' => '© Crown copyright. Contains Ordnance Survey data © Crown copyright and database right. Released under the Open Government Licence.',
                'question' => $config['question'] ?? null,
            ], static fn ($value): bool => $value !== null && $value !== '');
        }

        return ['records' => $records, 'count' => $count, 'more' => $more];
    }

    private function searchWhere(string $query): string
    {
        $query = trim($query);
        if (preg_match('/^\d{3,8}$/', $query)) {
            return 'ListEntry = '.(int) $query;
        }
        if (preg_match('/^([A-Za-z]{2})\s*(\d{2,10})$/', $query, $matches)) {
            $prefix = strtoupper($matches[1]);
            $digits = $matches[2];

            return "UPPER(NGR) LIKE '%{$prefix}{$digits}%' OR UPPER(NGR) LIKE '%{$prefix} {$digits}%'";
        }
        $tokens = array_slice(preg_split('/\s+/', mb_strtoupper($query), -1, PREG_SPLIT_NO_EMPTY), 0, 4);

        return implode(' AND ', array_map(fn (string $token): string => "UPPER(Name) LIKE '%".str_replace(["'", '%', '_'], ["''", '', ''], $token)."%'", $tokens));
    }

    /**
     * Convert GeoJSON exterior and interior rings to Esri's opposite winding convention.
     *
     * @return array{rings: list<array>, spatialReference: array{wkid: int}}
     */
    public static function polygon(string $boundary): array
    {
        $geo = json_decode($boundary, true);
        $polygons = match ($geo['type'] ?? null) {
            'Polygon' => [$geo['coordinates'] ?? null],
            'MultiPolygon' => $geo['coordinates'] ?? null,
            default => null,
        };
        if (! is_array($polygons) || $polygons === []) {
            throw new InvalidArgumentException('The selected place has no polygon boundary.');
        }
        $rings = [];
        $points = 0;
        foreach ($polygons as $polygon) {
            if (! is_array($polygon) || $polygon === []) {
                throw new InvalidArgumentException('Invalid place boundary.');
            }
            foreach ($polygon as $index => $ring) {
                if (! is_array($ring) || count($ring) < 4 || $ring[0] !== end($ring)) {
                    throw new InvalidArgumentException('Invalid place boundary ring.');
                }
                $area = 0.0;
                foreach ($ring as $i => $point) {
                    if (! is_array($point) || count($point) !== 2 || ! is_numeric($point[0]) || ! is_numeric($point[1])
                        || abs((float) $point[0]) > 180 || abs((float) $point[1]) > 90 || ++$points > 100000) {
                        throw new InvalidArgumentException('Invalid or excessively large place boundary.');
                    }
                    if ($i > 0) {
                        $area += ((float) $ring[$i - 1][0] * (float) $point[1]) - ((float) $point[0] * (float) $ring[$i - 1][1]);
                    }
                }
                if ($area == 0.0) {
                    throw new InvalidArgumentException('Invalid place boundary ring.');
                }
                $rings[] = (($index === 0 && $area > 0) || ($index !== 0 && $area < 0)) ? array_reverse($ring) : $ring;
            }
        }

        return ['rings' => $rings, 'spatialReference' => ['wkid' => 4326]];
    }
}
