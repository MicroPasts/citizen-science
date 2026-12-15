<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\Process\Process;

class BackupDatabase extends Command
{
    protected $signature = 'citsci:backup-db {--disk= : Target filesystem disk (defaults to BACKUP_DISK or local)}';

    protected $description = 'Create a gzipped PostgreSQL pg_dump backup and store it on local or S3/R2 storage.';

    public function handle(): int
    {
        $diskName = (string) ($this->option('disk') ?: env('BACKUP_DISK', 'local'));
        $db = config('database.connections.pgsql');

        $filename = 'backups/db-' . now()->format('Ymd-His') . '.sql.gz';
        $tmpPath = storage_path('app/' . basename($filename));

        $process = Process::fromShellCommandline(
            'pg_dump -h "$PGHOST" -p "$PGPORT" -U "$PGUSER" "$PGDATABASE" | gzip -9 > "$OUTFILE"',
            null,
            [
                'PGHOST' => (string) ($db['host'] ?? 'postgres'),
                'PGPORT' => (string) ($db['port'] ?? '5432'),
                'PGUSER' => (string) ($db['username'] ?? ''),
                'PGPASSWORD' => (string) ($db['password'] ?? ''),
                'PGDATABASE' => (string) ($db['database'] ?? ''),
                'OUTFILE' => $tmpPath,
            ],
            null,
            300
        );

        $process->run();

        if (! $process->isSuccessful() || ! file_exists($tmpPath)) {
            $this->error('pg_dump failed: ' . $process->getErrorOutput());

            return self::FAILURE;
        }

        $stream = fopen($tmpPath, 'r');
        Storage::disk($diskName)->put($filename, $stream);
        if (is_resource($stream)) {
            fclose($stream);
        }
        @unlink($tmpPath);

        $this->info("Database backup stored at [{$diskName}] {$filename}");

        return self::SUCCESS;
    }
}
