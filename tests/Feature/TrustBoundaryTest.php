<?php

namespace Tests\Feature;

use App\Importers\FlickrAlbumImporter;
use App\Importers\GenericApiImporter;
use App\Importers\MuseumApiImporter;
use App\Jobs\RunTaskImporter;
use App\Services\CompositePreEnricher;
use App\Services\PublicHttpClient;
use App\Services\WebhookPreEnricher;
use Illuminate\Http\Client\Request;
use Illuminate\Http\Request as HttpRequest;
use Illuminate\Queue\SyncQueue;
use Illuminate\Session\Middleware\StartSession;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Route;
use PHPUnit\Framework\Attributes\TestWith;
use RuntimeException;
use Tests\TestCase;

class TrustBoundaryTest extends TestCase
{
    #[TestWith(['http://127.0.0.1/secret'])]
    #[TestWith(['http://169.254.169.254/'])]
    #[TestWith(['http://100.64.0.1/'])]
    #[TestWith(['http://224.0.0.1/'])]
    #[TestWith(['http://192.88.99.1/'])]
    #[TestWith(['http://[::1]/'])]
    #[TestWith(['http://[64:ff9b::7f00:1]/'])]
    #[TestWith(['http://127.1/'])]
    #[TestWith(['http://0x7f000001/'])]
    #[TestWith(['http://127.0.0.0x1/'])]
    #[TestWith(['file:///etc/passwd'])]
    #[TestWith(['http://user:password@8.8.8.8/'])]
    public function test_private_reserved_and_invalid_destinations_are_rejected(string $url): void
    {
        Http::preventStrayRequests();

        try {
            (new PublicHttpClient)->request('GET', $url);
            $this->fail('The destination should have been rejected.');
        } catch (RuntimeException $exception) {
            $this->assertStringNotContainsString('password', $exception->getMessage());
        }

        Http::assertNothingSent();
    }

    public function test_public_destination_is_pinned_and_redirect_is_revalidated(): void
    {
        Http::preventStrayRequests();
        $options = null;
        Http::fake([
            'https://public.test/start' => function (Request $request, array $requestOptions) use (&$options) {
                $options = $requestOptions;

                return Http::response('', 302, ['Location' => 'http://127.0.0.1/secret']);
            },
        ]);
        $client = new FixturePublicHttpClient(['public.test' => ['8.8.8.8']]);

        try {
            $client->request('GET', 'https://public.test/start');
            $this->fail('The redirect should have been rejected.');
        } catch (RuntimeException $exception) {
            $this->assertStringContainsString('insecure', $exception->getMessage());
        }

        $this->assertFalse($options['allow_redirects']);
        $this->assertSame('', $options['curl'][CURLOPT_PROXY]);
        $this->assertSame(['public.test:443:8.8.8.8'], $options['curl'][CURLOPT_RESOLVE]);
        Http::assertSentCount(1);
    }

    public function test_mixed_public_and_private_dns_answers_are_rejected(): void
    {
        Http::preventStrayRequests();
        $client = new FixturePublicHttpClient(['mixed.test' => ['8.8.8.8', '127.0.0.1']]);

        try {
            $client->request('GET', 'https://mixed.test/');
            $this->fail('A private DNS answer should have been rejected.');
        } catch (RuntimeException $exception) {
            $this->assertStringContainsString('not a public address', $exception->getMessage());
        }

        Http::assertNothingSent();
    }

    public function test_redirect_to_private_address_is_rejected_before_another_request(): void
    {
        Http::preventStrayRequests();
        Http::fake(['https://8.8.8.8/start' => Http::response('', 302, ['Location' => 'https://127.0.0.1/secret'])]);

        try {
            (new PublicHttpClient)->request('GET', 'https://8.8.8.8/start');
            $this->fail('A private redirect should have been rejected.');
        } catch (RuntimeException $exception) {
            $this->assertStringContainsString('not a public address', $exception->getMessage());
        }

        Http::assertSentCount(1);
    }

    public function test_public_redirect_is_followed(): void
    {
        Http::preventStrayRequests();
        Http::fake([
            'https://8.8.8.8/start' => Http::response('', 302, ['Location' => 'https://1.1.1.1/result']),
            'https://1.1.1.1/result' => Http::response(['ok' => true]),
        ]);

        $response = (new PublicHttpClient)->request('GET', 'https://8.8.8.8/start');

        $this->assertTrue($response->json('ok'));
        Http::assertSentCount(2);
    }

    public function test_credentials_are_not_forwarded_across_redirects(): void
    {
        Http::preventStrayRequests();
        Http::fake(['https://8.8.8.8/start' => Http::response('', 302, ['Location' => 'https://1.1.1.1/'])]);

        try {
            iterator_to_array((new GenericApiImporter(new PublicHttpClient))->extract([
                'url' => 'https://8.8.8.8/start',
                'auth_header' => 'Bearer private-value',
            ]));
            $this->fail('A cross-origin redirect should have been rejected.');
        } catch (RuntimeException $exception) {
            $this->assertStringNotContainsString('private-value', $exception->getMessage());
        }

        Http::assertSentCount(1);
    }

    public function test_configured_webhook_enriches_the_task(): void
    {
        Http::preventStrayRequests();
        Http::fake(['https://8.8.8.8/enrich' => Http::response(['label' => 'enriched'])]);
        $client = new PublicHttpClient;
        $enricher = new CompositePreEnricher(new WebhookPreEnricher($client), $client);

        $result = $enricher->enrich(['title' => 'Example'], ['webhook_url' => 'https://8.8.8.8/enrich']);

        $this->assertSame(['title' => 'Example', 'pre_enrichment' => ['label' => 'enriched']], $result);
        Http::assertSent(fn (Request $request): bool => $request['task_info']['title'] === 'Example');
    }

    public function test_gemini_uses_an_api_key_header_after_fetching_a_public_image(): void
    {
        config(['services.gemini.api_key' => 'private-value', 'services.gemini.model' => 'example-model']);
        Http::preventStrayRequests();
        Http::fake([
            'https://8.8.8.8/image*' => Http::response('image', 200, ['Content-Type' => 'image/jpeg']),
            'https://generativelanguage.googleapis.com/*' => Http::response([
                'candidates' => [['content' => ['parts' => [['text' => 'transcription']]]]],
            ]),
        ]);
        $client = new PublicHttpClient;
        $enricher = new CompositePreEnricher(new WebhookPreEnricher($client), $client);

        $result = $enricher->enrich(['image_url' => 'https://8.8.8.8/image?token=private-value'], ['gemini_htr' => true]);

        $this->assertSame('transcription', $result['ocr_draft']);
        Http::assertSent(fn (Request $request): bool => str_contains($request->url(), 'generativelanguage.googleapis.com')
            && ! str_contains($request->url(), 'private-value')
            && $request->hasHeader('x-goog-api-key', 'private-value'));
    }

    public function test_gemini_does_not_fetch_private_images(): void
    {
        config(['services.gemini.api_key' => 'private-value']);
        Http::preventStrayRequests();
        $client = new PublicHttpClient;
        $enricher = new CompositePreEnricher(new WebhookPreEnricher($client), $client);

        try {
            $enricher->enrich(['image_url' => 'http://127.0.0.1/image'], ['gemini_htr' => true]);
            $this->fail('A private image should have been rejected.');
        } catch (RuntimeException $exception) {
            $this->assertStringContainsString('not a public address', $exception->getMessage());
        }

        Http::assertNothingSent();
    }

    public function test_external_errors_do_not_expose_urls_or_response_bodies(): void
    {
        Http::preventStrayRequests();
        Http::fake(['https://8.8.8.8/*' => Http::response('private-value', 500)]);

        try {
            (new PublicHttpClient)->request('GET', 'https://8.8.8.8/?token=private-value');
            $this->fail('The external request should have failed.');
        } catch (RuntimeException $exception) {
            $this->assertSame('External request failed (HTTP 500).', $exception->getMessage());
        }

        Http::assertSentCount(1);
    }

    public function test_failed_flickr_response_does_not_expose_upstream_secrets(): void
    {
        Http::preventStrayRequests();
        Http::fake(['api.flickr.com/*' => Http::response(['stat' => 'fail', 'message' => 'private-value'])]);

        try {
            iterator_to_array((new FlickrAlbumImporter)->extract(['api_key' => 'private-value']));
            $this->fail('The Flickr request should have failed.');
        } catch (RuntimeException $exception) {
            $this->assertStringNotContainsString('private-value', $exception->getMessage());
        }

        Http::assertSentCount(1);
    }

    public function test_failed_credentialed_museum_response_does_not_expose_upstream_secrets(): void
    {
        Http::preventStrayRequests();
        Http::fake(['api.si.edu/openaccess/api/v1.0/search*' => Http::response('private-value', 500)]);

        try {
            (new MuseumApiImporter)->previewPage(['provider' => 'smithsonian', 'query' => 'bronze', 'api_key' => 'private-value'], 0, 10);
            $this->fail('The museum request should have failed.');
        } catch (RuntimeException $exception) {
            $this->assertSame('Museum API request failed (HTTP 500).', $exception->getMessage());
        }

        Http::assertSentCount(1);
    }

    public function test_import_credentials_are_encrypted_in_the_queue_payload(): void
    {
        config(['app.key' => 'base64:'.base64_encode(str_repeat('a', 32))]);
        $queue = new class extends SyncQueue
        {
            public function payloadFor(object $job): string
            {
                return $this->createPayload($job, 'default');
            }
        };
        $queue->setContainer($this->app);
        $job = new RunTaskImporter(1, FlickrAlbumImporter::class, ['api_key' => 'private-value']);

        $payload = $queue->payloadFor($job);

        $this->assertStringNotContainsString('private-value', $payload);
        $command = json_decode($payload, true, flags: JSON_THROW_ON_ERROR)['data']['command'];
        $this->assertSame('private-value', unserialize(Crypt::decrypt($command))->config['api_key']);
    }

    public function test_application_responses_include_framing_and_content_restrictions(): void
    {
        Route::get('/trust-boundary-test', fn () => response('ok'));

        $this->get('/trust-boundary-test')
            ->assertOk()
            ->assertHeader('Content-Security-Policy', "frame-ancestors 'self'; object-src 'none'; base-uri 'self'")
            ->assertHeader('X-Frame-Options', 'SAMEORIGIN')
            ->assertHeader('X-Content-Type-Options', 'nosniff');
    }

    public function test_validation_failures_do_not_flash_import_credentials(): void
    {
        Route::post('/trust-boundary-validation', function (HttpRequest $request) {
            $request->validate(['required_field' => 'required']);
        })->middleware(StartSession::class);

        $this->from('/')->post('/trust-boundary-validation', [
            'api_key' => 'private-key',
            'auth_header' => 'private-header',
            'access_token' => 'private-token',
            'other' => 'retained',
        ])->assertRedirect('/')
            ->assertSessionMissing('_old_input.api_key')
            ->assertSessionMissing('_old_input.auth_header')
            ->assertSessionMissing('_old_input.access_token')
            ->assertSessionHas('_old_input.other', 'retained');
    }
}

class FixturePublicHttpClient extends PublicHttpClient
{
    /** @param array<string, list<string>> $addresses */
    public function __construct(private array $addresses) {}

    protected function resolveHost(string $host): array
    {
        return $this->addresses[$host] ?? [];
    }
}
