<?php

namespace App\Http\Controllers;

use App\Models\BetaInvite;
use App\Models\User;
use App\Services\SiteSettingsService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;
use Laravel\Socialite\Facades\Socialite;

class SocialAuthController extends Controller
{
    private const PROVIDERS = ['github', 'google', 'azure'];

    public function redirect(Request $request, string $provider): RedirectResponse
    {
        if (! in_array($provider, self::PROVIDERS, true)) {
            abort(404);
        }

        if ($request->filled('invite')) {
            $request->session()->put('beta_invite_code', (string) $request->query('invite'));
        }

        $config = config("services.{$provider}");
        if (empty($config['client_id']) || empty($config['client_secret'])) {
            $upper = strtoupper($provider);
            return redirect()
                ->route('login')
                ->with('error', ucfirst($provider) . " OAuth is not configured yet. Set {$upper}_CLIENT_ID and {$upper}_CLIENT_SECRET in .env.");
        }

        return Socialite::driver($provider)->redirect();
    }

    public function callback(Request $request, string $provider, SiteSettingsService $settings): RedirectResponse
    {
        if (! in_array($provider, self::PROVIDERS, true)) {
            abort(404);
        }

        try {
            $socialUser = Socialite::driver($provider)->user();
        } catch (\Throwable $e) {
            return redirect()
                ->route('login')
                ->with('error', 'Unable to complete ' . ucfirst($provider) . ' sign-in. Please try again.');
        }

        $email = $socialUser->getEmail();
        if (! $email) {
            return redirect()
                ->route('login')
                ->with('error', 'Your ' . ucfirst($provider) . ' account did not provide an email address.');
        }

        $user = User::where('oauth_provider', $provider)
            ->where('oauth_provider_id', (string) $socialUser->getId())
            ->first();

        if (! $user) {
            $user = User::where('email', $email)->first();
        }

        if (! $user) {
            $inviteOnly = (bool) ($settings->all()['invite_only_enabled'] ?? false);
            $invite = null;

            if ($inviteOnly) {
                $inviteCode = (string) $request->session()->pull('beta_invite_code', '');
                $invite = $inviteCode !== '' ? BetaInvite::findValid($inviteCode, $email) : null;

                if (! $invite) {
                    return redirect()
                        ->route('register')
                        ->with('error', 'This platform is currently in closed beta. Please register with a valid invite code.');
                }
            }

            $user = User::create([
                'name' => $socialUser->getName() ?: $socialUser->getNickname() ?: Str::before($email, '@'),
                'email' => $email,
                'password' => Hash::make(Str::random(32)),
                'oauth_provider' => $provider,
                'oauth_provider_id' => (string) $socialUser->getId(),
                'avatar_url' => $socialUser->getAvatar(),
            ]);
            $user->forceFill(['email_verified_at' => now()])->save();

            if ($invite) {
                $invite->consume();
            }
        } else {
            $user->forceFill([
                'oauth_provider' => $provider,
                'oauth_provider_id' => (string) $socialUser->getId(),
                'avatar_url' => $socialUser->getAvatar() ?: $user->avatar_url,
            ])->save();
        }

        if ($user->hasEnabledTwoFactorAuthentication()) {
            $request->session()->put('login.id', $user->id);
            $request->session()->put('login.remember', true);

            return redirect()->route('two-factor.login');
        }

        Auth::login($user, true);
        $request->session()->regenerate();

        return redirect()->intended(route('dashboard'));
    }
}
