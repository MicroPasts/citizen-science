<?php

namespace App\Jobs;

use App\Models\Project;
use App\Models\Task;
use Illuminate\Contracts\Queue\ShouldBeEncrypted;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use League\Csv\Reader;

class ImportTasksFromGoogle implements ShouldBeEncrypted, ShouldQueue
{
    use Queueable;

    /**
     * @param  'sheet'|'doc'  $sourceType
     */
    public function __construct(
        public int $projectId,
        public string $sourceType,
        public string $documentId,
        public ?string $accessToken = null,
        public ?string $gid = null,
        public ?int $nAnswers = null,
        public ?int $maxRecords = null,
    ) {}

    public function handle(): void
    {
        $project = Project::findOrFail($this->projectId);
        $nAnswers = $this->nAnswers ?? $project->n_answers_default;

        $records = match ($this->sourceType) {
            'sheet' => $this->fetchSheetRecords(),
            'doc' => $this->fetchDocRecords(),
            default => [],
        };

        $now = now();

        $maxRecords = min(
            (int) config('imports.hard_max_records'),
            $this->maxRecords ?? (int) config('imports.default_max_records')
        );
        foreach (array_chunk(array_slice($records, 0, $maxRecords), 500) as $chunk) {
            $batch = array_map(fn (array $info) => [
                'project_id' => $project->id,
                'state' => 'ongoing',
                'n_answers' => $nAnswers,
                'priority_0' => 0.0,
                'info' => json_encode($info, JSON_THROW_ON_ERROR),
                'created_at' => $now,
                'updated_at' => $now,
            ], $chunk);

            Task::insert($batch);
            $project->broadcastTaskCountsChanged();
        }
    }

    /**
     * Fetches a Google Sheet as CSV (public or OAuth-authenticated) and parses rows.
     *
     * @return list<array<string, mixed>>
     */
    private function fetchSheetRecords(): array
    {
        $url = "https://docs.google.com/spreadsheets/d/{$this->documentId}/export?format=csv";
        if ($this->gid !== null) {
            $url .= '&gid='.urlencode($this->gid);
        }

        $response = $this->fetch($url);

        $csv = Reader::createFromString($response->body());
        $csv->setHeaderOffset(0);

        return iterator_to_array($csv->getRecords(), false);
    }

    /**
     * Fetches a Google Doc as plain text and splits non-empty paragraphs into tasks.
     *
     * @return list<array<string, mixed>>
     */
    private function fetchDocRecords(): array
    {
        $url = "https://docs.google.com/document/d/{$this->documentId}/export?format=txt";

        $response = $this->fetch($url);

        $paragraphs = preg_split('/\R{2,}/', trim($response->body())) ?: [];
        $records = [];

        foreach ($paragraphs as $index => $text) {
            $clean = trim($text);
            if ($clean === '') {
                continue;
            }
            $records[] = [
                'paragraph_index' => $index + 1,
                'text' => $clean,
                'source_doc_id' => $this->documentId,
            ];
        }

        return $records;
    }

    private function fetch(string $url): Response
    {
        $request = Http::timeout(30);
        if ($this->accessToken) {
            $request = $request->withToken($this->accessToken);
        }

        try {
            return $request->get($url)->throw();
        } catch (RequestException $exception) {
            throw new \RuntimeException("Google import failed (HTTP {$exception->response->status()}).");
        } catch (ConnectionException) {
            throw new \RuntimeException('Google import connection failed.');
        }
    }
}
