<?php

namespace Tests\Feature;

use Tests\TestCase;

class AzureConfigurationTest extends TestCase
{
    public function test_azure_blob_storage_disk_and_entra_id_service_are_configured(): void
    {
        $disk = config('filesystems.disks.azure');
        $this->assertIsArray($disk);
        $this->assertSame('azure-storage-blob', $disk['driver']);
        $this->assertArrayHasKey('connection_string', $disk);
        $this->assertArrayHasKey('container', $disk);

        $service = config('services.azure');
        $this->assertIsArray($service);
        $this->assertArrayHasKey('client_id', $service);
        $this->assertArrayHasKey('client_secret', $service);
        $this->assertArrayHasKey('tenant', $service);
        $this->assertStringEndsWith('/auth/azure/callback', (string) $service['redirect']);
    }

    public function test_azure_oauth_redirect_handles_unconfigured_credentials_gracefully(): void
    {
        config([
            'services.azure.client_id' => null,
            'services.azure.client_secret' => null,
        ]);

        $this->get('/auth/azure/redirect')
            ->assertRedirect(route('login'))
            ->assertSessionHas('error');
    }
}
