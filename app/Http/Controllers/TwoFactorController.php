<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\MailchimpSyncService;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;
use PragmaRX\Google2FA\Google2FA;

class TwoFactorController extends Controller
{
    public function showSettings(Request $request): Response
    {
        $user = $request->user();
        $google2fa = new Google2FA;

        $qrCodeSvg = null;
        $manualSecret = null;
        $recoveryCodes = [];

        if (! empty($user->two_factor_secret)) {
            $secret = Crypt::decryptString($user->two_factor_secret);
            if (is_null($user->two_factor_confirmed_at)) {
                $manualSecret = $secret;
                $otpUrl = $google2fa->getQRCodeUrl(
                    config('app.name', 'MicroPasts'),
                    $user->email,
                    $secret
                );
                $renderer = new ImageRenderer(new RendererStyle(200), new SvgImageBackEnd);
                $qrCodeSvg = (new Writer($renderer))->writeString($otpUrl);
            }
        }

        if (! empty($user->two_factor_recovery_codes) && ! is_null($user->two_factor_confirmed_at)) {
            $recoveryCodes = json_decode(Crypt::decryptString($user->two_factor_recovery_codes), true) ?? [];
        }

        return Inertia::render('Settings/Security', [
            'twoFactorEnabled' => $user->hasEnabledTwoFactorAuthentication(),
            'twoFactorPending' => ! empty($user->two_factor_secret) && is_null($user->two_factor_confirmed_at),
            'qrCodeSvg' => $qrCodeSvg,
            'manualSecret' => $manualSecret,
            'recoveryCodes' => $recoveryCodes,
            'oauthProvider' => $user->oauth_provider,
            'avatarUrl' => $user->avatar_url,
            'apiTokens' => $user->tokens()->latest()->get(['id', 'name', 'created_at', 'expires_at', 'last_used_at']),
            'marketingOptIn' => (bool) $user->marketing_opt_in,
            'marketingOptInAt' => $user->marketing_opt_in_at?->toDateTimeString(),
            'marketingUnsubscribedAt' => $user->marketing_unsubscribed_at?->toDateTimeString(),
            'marketingConsentText' => MailchimpSyncService::CONSENT_TEXT,
            'badgeEmailOptIn' => (bool) $user->badge_email_opt_in,
        ]);
    }

    public function updateMarketingPreferences(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'marketing_opt_in' => ['required', 'boolean'],
        ]);

        $optIn = (bool) $validated['marketing_opt_in'];
        app(MailchimpSyncService::class)->updateUserConsent(
            $request->user(),
            $optIn,
            'settings',
            $request->ip()
        );

        return back()->with(
            'success',
            $optIn
                ? 'You have opted in to mailing list updates. If double opt-in is enabled, please check your inbox to confirm.'
                : 'You have been unsubscribed from the mailing list and your consent withdrawal has been recorded.'
        );
    }

    public function updateNotificationPreferences(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'badge_email_opt_in' => ['required', 'boolean'],
        ]);

        $optIn = (bool) $validated['badge_email_opt_in'];
        $request->user()->forceFill(['badge_email_opt_in' => $optIn])->save();

        return back()->with(
            'success',
            $optIn
                ? __('settings.badge_emails.enabled_flash')
                : __('settings.badge_emails.disabled_flash')
        );
    }

    public function updateAvatar(Request $request): RedirectResponse
    {
        $allowedPresets = [
            '/themes/micropasts/avatars/alfred_the_great.jpg',
            '/themes/micropasts/avatars/augustus.png',
            '/themes/micropasts/avatars/boudicca.jpg',
            '/themes/micropasts/avatars/claudius.jpg',
            '/themes/micropasts/avatars/elizabeth_I.jpg',
            '/themes/micropasts/avatars/william_the_conqueror.jpg',
            '/themes/micropasts/badges/first-contribution.svg',
            '/themes/micropasts/badges/citizen-scientist.svg',
            '/themes/micropasts/badges/heritage-champion.svg',
            '/themes/micropasts/badges/master-cataloguer.svg',
        ];

        $user = $request->user();

        if ($request->filled('preset')) {
            $preset = (string) $request->input('preset');
            if (! in_array($preset, $allowedPresets, true)) {
                return back()->withErrors(['avatar' => 'Invalid avatar preset selected.']);
            }
            $this->deleteStoredAvatar($user);
            $user->forceFill(['avatar_url' => $preset])->save();

            return back()->with('success', 'Profile avatar updated.');
        }

        $request->validate([
            'avatar' => [
                'required',
                'file',
                'image',
                'mimes:jpg,jpeg,png,webp',
                'max:2048',
                'dimensions:max_width=2048,max_height=2048',
            ],
        ]);

        $disk = (string) env('AVATAR_DISK', 'public');
        $file = $request->file('avatar');
        $ext = strtolower($file->extension() ?: 'png');
        $filename = Str::uuid()->toString().'.'.$ext;
        $path = $file->storeAs('avatars', $filename, $disk);

        $this->deleteStoredAvatar($user);
        $url = $disk === 'public' ? '/storage/'.$path : Storage::disk($disk)->url($path);
        $user->forceFill(['avatar_url' => $url])->save();

        return back()->with('success', 'Custom avatar uploaded safely.');
    }

    public function deleteAvatar(Request $request): RedirectResponse
    {
        $user = $request->user();
        $this->deleteStoredAvatar($user);
        $user->forceFill(['avatar_url' => null])->save();

        return back()->with('success', 'Avatar removed.');
    }

    private function deleteStoredAvatar(User $user): void
    {
        if ($user->avatar_url && str_starts_with($user->avatar_url, '/storage/avatars/')) {
            $relative = ltrim(Str::after($user->avatar_url, '/storage/'), '/');
            Storage::disk('public')->delete($relative);
        }
    }

    public function enable(Request $request): RedirectResponse
    {
        $user = $request->user();
        $google2fa = new Google2FA;
        $secret = $google2fa->generateSecretKey();

        $codes = collect(range(1, 8))
            ->map(fn () => Str::upper(Str::random(5)).'-'.Str::upper(Str::random(5)))
            ->all();

        $user->forceFill([
            'two_factor_secret' => Crypt::encryptString($secret),
            'two_factor_recovery_codes' => Crypt::encryptString(json_encode($codes)),
            'two_factor_confirmed_at' => null,
        ])->save();

        return back()->with('success', 'Scan the QR code with your authenticator app and enter the 6-digit code to confirm.');
    }

    public function confirm(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'code' => ['required', 'string', 'size:6'],
        ]);

        $user = $request->user();
        if (empty($user->two_factor_secret)) {
            return back()->withErrors(['code' => 'Two-factor authentication has not been initiated.']);
        }

        $secret = Crypt::decryptString($user->two_factor_secret);
        $google2fa = new Google2FA;

        if (! $google2fa->verifyKey($secret, $validated['code'])) {
            return back()->withErrors(['code' => 'Invalid authenticator code. Please try again.']);
        }

        $user->forceFill(['two_factor_confirmed_at' => now()])->save();

        return back()->with('success', 'Multi-factor authentication is now enabled on your account.');
    }

    public function regenerateRecoveryCodes(Request $request): RedirectResponse
    {
        $user = $request->user();
        $codes = collect(range(1, 8))
            ->map(fn () => Str::upper(Str::random(5)).'-'.Str::upper(Str::random(5)))
            ->all();

        $user->forceFill([
            'two_factor_recovery_codes' => Crypt::encryptString(json_encode($codes)),
        ])->save();

        return back()->with('success', 'New recovery codes generated. Store them in a safe place.');
    }

    public function disable(Request $request): RedirectResponse
    {
        $request->user()->forceFill([
            'two_factor_secret' => null,
            'two_factor_recovery_codes' => null,
            'two_factor_confirmed_at' => null,
        ])->save();

        return back()->with('success', 'Multi-factor authentication has been disabled.');
    }

    public function showChallenge(Request $request): Response|RedirectResponse
    {
        if (! $request->session()->has('login.id')) {
            return redirect()->route('login');
        }

        return Inertia::render('Auth/TwoFactorChallenge');
    }

    public function verifyChallenge(Request $request): RedirectResponse
    {
        $userId = $request->session()->get('login.id');
        if (! $userId || ! ($user = User::find($userId))) {
            return redirect()->route('login');
        }

        $code = trim((string) $request->input('code', ''));
        $recoveryCode = strtoupper(trim((string) $request->input('recovery_code', '')));

        $verified = false;

        if ($code !== '') {
            $secret = Crypt::decryptString($user->two_factor_secret);
            $google2fa = new Google2FA;
            $verified = (bool) $google2fa->verifyKey($secret, $code);
        } elseif ($recoveryCode !== '' && ! empty($user->two_factor_recovery_codes)) {
            $codes = json_decode(Crypt::decryptString($user->two_factor_recovery_codes), true) ?? [];
            if (in_array($recoveryCode, $codes, true)) {
                $verified = true;
                $remaining = array_values(array_diff($codes, [$recoveryCode]));
                $user->forceFill([
                    'two_factor_recovery_codes' => Crypt::encryptString(json_encode($remaining)),
                ])->save();
            }
        }

        if (! $verified) {
            return back()->withErrors([
                'code' => 'The provided authentication or recovery code was invalid.',
            ]);
        }

        $remember = (bool) $request->session()->pull('login.remember', false);
        $request->session()->forget('login.id');

        Auth::login($user, $remember);
        $request->session()->regenerate();

        return redirect()->intended(route('dashboard'));
    }
}
