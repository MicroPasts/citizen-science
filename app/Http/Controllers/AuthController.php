<?php

namespace App\Http\Controllers;

use App\Models\BetaInvite;
use App\Models\User;
use App\Services\MailchimpSyncService;
use App\Services\SiteSettingsService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Password;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class AuthController extends Controller
{
    public function showLogin(): Response
    {
        return Inertia::render('Auth/Login');
    }

    public function login(Request $request): RedirectResponse
    {
        $credentials = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        if (! Auth::attempt($credentials, $request->boolean('remember'))) {
            return back()->withErrors([
                'email' => 'The provided credentials do not match our records.',
            ])->onlyInput('email');
        }

        $user = Auth::user();
        if ($user && $user->hasEnabledTwoFactorAuthentication()) {
            Auth::logout();
            $request->session()->put('login.id', $user->id);
            $request->session()->put('login.remember', $request->boolean('remember'));

            return redirect()->route('two-factor.login');
        }

        $request->session()->regenerate();

        return redirect()->intended(route('dashboard'));
    }

    public function showRegister(Request $request, SiteSettingsService $settings): Response
    {
        $siteSettings = $settings->all();

        return Inertia::render('Auth/Register', [
            'inviteCode' => (string) $request->query('invite', ''),
            'inviteOnly' => (bool) ($siteSettings['invite_only_enabled'] ?? false),
            'inviteOnlyMessage' => (string) ($siteSettings['invite_only_message'] ?? ''),
        ]);
    }

    public function register(Request $request, SiteSettingsService $settings): RedirectResponse
    {
        $inviteOnly = (bool) ($settings->all()['invite_only_enabled'] ?? false);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
            'marketing_opt_in' => ['sometimes', 'boolean'],
            'invite_code' => $inviteOnly ? ['required', 'string', 'max:32'] : ['nullable', 'string', 'max:32'],
        ]);

        $invite = null;
        if ($inviteOnly) {
            $invite = BetaInvite::findValid((string) $validated['invite_code'], $validated['email']);
            if (! $invite) {
                return back()
                    ->withErrors(['invite_code' => 'Invalid, expired, or already-used invite code.'])
                    ->withInput($request->except('password', 'password_confirmation'));
            }
        }

        $user = DB::transaction(function () use ($validated, $invite) {
            $user = User::create([
                'name' => $validated['name'],
                'email' => $validated['email'],
                'password' => Hash::make($validated['password']),
            ]);

            if ($invite) {
                $invite->consume();
            }

            return $user;
        });

        if ($request->boolean('marketing_opt_in')) {
            app(MailchimpSyncService::class)->updateUserConsent(
                $user,
                true,
                'register',
                $request->ip()
            );
        }

        Auth::login($user);

        return redirect()->route('dashboard');
    }

    public function logout(Request $request): RedirectResponse
    {
        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect()->route('home');
    }

    public function showForgotPassword(): Response
    {
        return Inertia::render('Auth/ForgotPassword');
    }

    public function sendResetLink(Request $request): RedirectResponse
    {
        $request->validate(['email' => ['required', 'email']]);

        Password::sendResetLink($request->only('email'));

        return back()->with('success', 'If an account matches that email, a password reset link has been sent.');
    }

    public function showResetPassword(Request $request, string $token): Response
    {
        return Inertia::render('Auth/ResetPassword', [
            'token' => $token,
            'email' => (string) $request->query('email', ''),
        ]);
    }

    public function resetPassword(Request $request): RedirectResponse
    {
        $request->validate([
            'token' => ['required', 'string'],
            'email' => ['required', 'email'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $status = Password::reset(
            $request->only('email', 'password', 'password_confirmation', 'token'),
            function (User $user, string $password) {
                $user->forceFill([
                    'password' => Hash::make($password),
                    'remember_token' => Str::random(60),
                ])->save();
            }
        );

        if ($status !== Password::PASSWORD_RESET) {
            return back()->withErrors(['email' => __($status)]);
        }

        return redirect()->route('login')->with('success', 'Your password has been reset. You can now sign in.');
    }

    public function changePassword(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'current_password' => ['required', 'string', 'current_password'],
            'password' => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        /** @var User $user */
        $user = $request->user();
        $user->forceFill([
            'password' => Hash::make($validated['password']),
            'remember_token' => Str::random(60),
        ])->save();

        return back()->with('success', 'Your password has been updated.');
    }
}
