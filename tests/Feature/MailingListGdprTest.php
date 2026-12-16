<?php

namespace Tests\Feature;

use App\Models\User;
use App\Services\MailchimpSyncService;
use Illuminate\Foundation\Testing\DatabaseTransactions;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class MailingListGdprTest extends TestCase
{
    use DatabaseTransactions;

    public function test_registration_records_explicit_gdpr_opt_in_and_syncs_mailchimp_double_opt_in(): void
    {
        config([
            'services.mailchimp.api_key' => 'test-key-us21',
            'services.mailchimp.list_id' => 'list123',
            'services.mailchimp.double_opt_in' => true,
        ]);

        Http::fake([
            'https://us21.api.mailchimp.com/3.0/lists/list123/members/*' => Http::response(['status' => 'pending'], 200),
        ]);

        $email = 'gdpr-optin-'.uniqid().'@example.org';

        $this->post('/register', [
            'name' => 'Jane Archaeologist',
            'email' => $email,
            'password' => 'StrongPassword123!',
            'password_confirmation' => 'StrongPassword123!',
            'marketing_opt_in' => true,
        ])->assertRedirect(route('dashboard'));

        $user = User::where('email', $email)->firstOrFail();
        $this->assertTrue($user->marketing_opt_in);
        $this->assertNotNull($user->marketing_opt_in_at);
        $this->assertSame('register', $user->marketing_opt_in_source);
        $this->assertSame(MailchimpSyncService::CONSENT_TEXT, $user->marketing_consent_text);
        $this->assertNull($user->marketing_unsubscribed_at);

        Http::assertSent(function ($request) use ($email) {
            return $request->method() === 'PUT'
                && str_contains($request->url(), md5(strtolower($email)))
                && $request['status'] === 'pending';
        });
    }

    public function test_registration_defaults_to_opted_out_when_checkbox_unchecked(): void
    {
        Http::fake();

        $email = 'gdpr-optout-'.uniqid().'@example.org';

        $this->post('/register', [
            'name' => 'No Marketing User',
            'email' => $email,
            'password' => 'StrongPassword123!',
            'password_confirmation' => 'StrongPassword123!',
        ])->assertRedirect(route('dashboard'));

        $user = User::where('email', $email)->firstOrFail();
        $this->assertFalse((bool) $user->marketing_opt_in);
        $this->assertNull($user->marketing_opt_in_at);
        Http::assertNothingSent();
    }

    public function test_user_can_withdraw_consent_in_settings_and_sync_unsubscribed_to_mailchimp(): void
    {
        config([
            'services.mailchimp.api_key' => 'test-key-us21',
            'services.mailchimp.list_id' => 'list123',
        ]);

        Http::fake([
            'https://us21.api.mailchimp.com/3.0/lists/list123/members/*' => Http::response(['status' => 'unsubscribed'], 200),
        ]);

        $user = User::factory()->create();
        $user->forceFill([
            'marketing_opt_in' => true,
            'marketing_opt_in_at' => now()->subDay(),
        ])->save();

        $this->actingAs($user)
            ->post('/settings/marketing-preferences', ['marketing_opt_in' => false])
            ->assertRedirect();

        $user->refresh();
        $this->assertFalse($user->marketing_opt_in);
        $this->assertNotNull($user->marketing_unsubscribed_at);

        Http::assertSent(fn ($request) => $request->method() === 'PUT' && $request['status'] === 'unsubscribed');
    }
}
