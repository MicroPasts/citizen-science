<?php

namespace App\Http\Controllers;

use App\Models\AuditLog;
use App\Models\User;
use App\Services\OpenBadgesService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Log;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class AdminUserController extends Controller
{
    public function index(Request $request): Response
    {
        $this->ensureAdmin($request);

        $search = trim((string) $request->query('search', ''));
        $role = trim((string) $request->query('role', ''));

        $users = User::query()
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('name', 'ilike', "%{$search}%")
                        ->orWhere('email', 'ilike', "%{$search}%");
                });
            })
            ->when($role !== '', fn ($q) => $q->where('role', $role))
            ->select(['id', 'name', 'email', 'role', 'is_admin', 'is_active', 'api_rate_limit_per_minute', 'leaderboard_opt_in', 'two_factor_secret', 'two_factor_confirmed_at', 'oauth_provider', 'created_at'])
            ->orderByDesc('id')
            ->paginate(15)
            ->withQueryString();

        $userIds = $users->getCollection()->pluck('id')->all();
        $projectCounts = DB::table('projects')
            ->whereIn('owner_id', $userIds)
            ->select('owner_id', DB::raw('COUNT(*) as cnt'))
            ->groupBy('owner_id')
            ->pluck('cnt', 'owner_id');

        $runCounts = DB::table('task_runs')
            ->where('is_calibration', false)
            ->whereIn('user_id', $userIds)
            ->select('user_id', DB::raw('COUNT(*) as cnt'))
            ->groupBy('user_id')
            ->pluck('cnt', 'user_id');

        $users->getCollection()->transform(function (User $u) use ($projectCounts, $runCounts) {
            return [
                'id' => $u->id,
                'name' => $u->name,
                'email' => $u->email,
                'role' => $u->role ?? ($u->is_admin ? 'admin' : 'volunteer'),
                'is_active' => (bool) ($u->is_active ?? true),
                'api_rate_limit_per_minute' => $u->api_rate_limit_per_minute,
                'leaderboard_opt_in' => (bool) $u->leaderboard_opt_in,
                'mfa_enabled' => $u->hasEnabledTwoFactorAuthentication(),
                'mfa_pending' => ! empty($u->two_factor_secret) && is_null($u->two_factor_confirmed_at),
                'oauth_provider' => $u->oauth_provider,
                'projects_count' => (int) ($projectCounts[$u->id] ?? 0),
                'runs_count' => (int) ($runCounts[$u->id] ?? 0),
                'created_at' => $u->created_at?->toDateString(),
            ];
        });

        $roleCounts = User::select('role', DB::raw('COUNT(*) as cnt'))
            ->groupBy('role')
            ->pluck('cnt', 'role');

        return Inertia::render('Admin/Users', [
            'users' => $users,
            'filters' => [
                'search' => $search,
                'role' => $role,
            ],
            'roleCounts' => [
                'admin' => (int) ($roleCounts['admin'] ?? 0),
                'curator' => (int) ($roleCounts['curator'] ?? 0),
                'moderator' => (int) ($roleCounts['moderator'] ?? 0),
                'volunteer' => (int) ($roleCounts['volunteer'] ?? 0),
            ],
            'exportAuditLogs' => AuditLog::with('actor:id,name,email')
                ->where('action', 'like', 'users.export.%')
                ->latest('created_at')
                ->limit(20)
                ->get()
                ->map(fn (AuditLog $log) => [
                    'id' => $log->id,
                    'action' => $log->action,
                    'format' => $log->format,
                    'record_count' => $log->record_count,
                    'ip_address' => $log->ip_address,
                    'actor_name' => $log->actor?->name ?? 'System',
                    'actor_email' => $log->actor?->email ?? '',
                    'created_at' => $log->created_at?->toDateTimeString(),
                ]),
        ]);
    }

    public function export(Request $request, string $format): StreamedResponse|JsonResponse
    {
        $this->ensureAdmin($request);

        $format = strtolower($format);
        abort_unless(in_array($format, ['csv', 'json'], true), 400, 'Unsupported export format.');

        $search = trim((string) $request->query('search', ''));
        $role = trim((string) $request->query('role', ''));

        $users = User::query()
            ->when($search !== '', function ($q) use ($search) {
                $q->where(function ($sub) use ($search) {
                    $sub->where('name', 'ilike', "%{$search}%")
                        ->orWhere('email', 'ilike', "%{$search}%");
                });
            })
            ->when($role !== '', fn ($q) => $q->where('role', $role))
            ->select([
                'id', 'name', 'email', 'role', 'is_admin', 'is_active',
                'leaderboard_opt_in', 'two_factor_secret', 'two_factor_confirmed_at',
                'oauth_provider', 'created_at',
            ])
            ->orderBy('id')
            ->get();

        $userIds = $users->pluck('id')->all();
        $projectCounts = DB::table('projects')
            ->whereIn('owner_id', $userIds)
            ->select('owner_id', DB::raw('COUNT(*) as cnt'))
            ->groupBy('owner_id')
            ->pluck('cnt', 'owner_id');
        $runCounts = DB::table('task_runs')
            ->where('is_calibration', false)
            ->whereIn('user_id', $userIds)
            ->select('user_id', DB::raw('COUNT(*) as cnt'))
            ->groupBy('user_id')
            ->pluck('cnt', 'user_id');

        $rows = $users->map(fn (User $u) => [
            'id' => $u->id,
            'name' => $u->name,
            'email' => $u->email,
            'role' => $u->role ?? ($u->is_admin ? 'admin' : 'volunteer'),
            'is_active' => (bool) ($u->is_active ?? true),
            'mfa_enabled' => $u->hasEnabledTwoFactorAuthentication(),
            'oauth_provider' => $u->oauth_provider,
            'leaderboard_opt_in' => (bool) $u->leaderboard_opt_in,
            'projects_count' => (int) ($projectCounts[$u->id] ?? 0),
            'runs_count' => (int) ($runCounts[$u->id] ?? 0),
            'created_at' => $u->created_at?->toIso8601String(),
        ])->values()->all();

        AuditLog::create([
            'actor_id' => $request->user()->id,
            'action' => "users.export.{$format}",
            'format' => strtoupper($format),
            'record_count' => count($rows),
            'metadata' => ['search' => $search ?: null, 'role' => $role ?: null],
            'ip_address' => $request->ip(),
            'user_agent' => substr((string) $request->userAgent(), 0, 512),
            'created_at' => now(),
        ]);

        Log::info('ADMIN_USER_DATA_EXPORT', [
            'actor_id' => $request->user()->id,
            'actor_email' => $request->user()->email,
            'format' => $format,
            'record_count' => count($rows),
            'ip_address' => $request->ip(),
        ]);

        $filename = 'users-export-'.now()->format('Ymd-His').".{$format}";

        if ($format === 'json') {
            return response()->json([
                'exported_at' => now()->toIso8601String(),
                'exported_by' => $request->user()->email,
                'count' => count($rows),
                'users' => $rows,
            ], 200, [
                'Content-Disposition' => "attachment; filename=\"{$filename}\"",
            ]);
        }

        return response()->streamDownload(function () use ($rows) {
            $out = fopen('php://output', 'w');
            fputcsv($out, [
                'id', 'name', 'email', 'role', 'is_active', 'mfa_enabled',
                'oauth_provider', 'leaderboard_opt_in', 'projects_count', 'runs_count', 'created_at',
            ]);
            foreach ($rows as $row) {
                fputcsv($out, [
                    $row['id'],
                    $row['name'],
                    $row['email'],
                    $row['role'],
                    $row['is_active'] ? 'true' : 'false',
                    $row['mfa_enabled'] ? 'true' : 'false',
                    $row['oauth_provider'] ?? '',
                    $row['leaderboard_opt_in'] ? 'true' : 'false',
                    $row['projects_count'],
                    $row['runs_count'],
                    $row['created_at'] ?? '',
                ]);
            }
            fclose($out);
        }, $filename, ['Content-Type' => 'text/csv; charset=UTF-8']);
    }

    public function update(Request $request, User $user): RedirectResponse
    {
        $this->ensureAdmin($request);

        $validated = $request->validate([
            'role' => ['required', 'in:admin,curator,moderator,volunteer'],
            'is_active' => ['required', 'boolean'],
        ]);

        if ($user->id === $request->user()->id && ($validated['role'] !== 'admin' || ! $validated['is_active'])) {
            return back()->with('error', 'You cannot demote or suspend your own admin account.');
        }

        $user->role = $validated['role'];
        $user->is_admin = $validated['role'] === 'admin';
        $user->is_active = $validated['is_active'];
        $user->save();

        return back()->with('success', "Updated {$user->name} ({$user->role}).");
    }

    public function updateApiRateLimit(Request $request, User $user): RedirectResponse
    {
        $this->ensureAdmin($request);

        $validated = $request->validate([
            'api_rate_limit_per_minute' => ['present', 'nullable', 'integer', 'min:1', 'max:100000'],
        ]);

        $user->api_rate_limit_per_minute = $validated['api_rate_limit_per_minute'];
        $user->save();

        return back()->with('success', "Updated the API rate limit for {$user->name}.");
    }

    public function revokeMfa(Request $request, User $user): RedirectResponse
    {
        $this->ensureAdmin($request);

        $user->forceFill([
            'two_factor_secret' => null,
            'two_factor_recovery_codes' => null,
            'two_factor_confirmed_at' => null,
        ])->save();

        return back()->with('success', "Revoked MFA authenticator device and recovery codes for {$user->name}.");
    }

    public function impersonate(Request $request, User $user): RedirectResponse
    {
        $this->ensureAdmin($request);

        $admin = $request->user();
        if ($user->id === $admin->id) {
            return back()->with('error', 'You are already signed in as this account.');
        }

        if ($request->session()->has('impersonator_id')) {
            return back()->with('error', 'Stop your current impersonation session before switching to another user.');
        }

        AuditLog::create([
            'actor_id' => $admin->id,
            'action' => 'users.impersonate.start',
            'format' => null,
            'record_count' => 1,
            'ip_address' => $request->ip(),
            'metadata' => [
                'target_user_id' => $user->id,
                'target_email' => $user->email,
                'target_role' => $user->role ?? ($user->is_admin ? 'admin' : 'volunteer'),
            ],
        ]);

        Auth::login($user);
        $request->session()->regenerate();
        $request->session()->put('impersonator_id', $admin->id);
        $request->session()->put('impersonator_name', $admin->name);

        return redirect()
            ->route('dashboard')
            ->with('success', "Now impersonating {$user->name} ({$user->role}).");
    }

    public function leaveImpersonation(Request $request): RedirectResponse
    {
        $impersonatorId = $request->session()->pull('impersonator_id');
        $request->session()->forget('impersonator_name');

        if (! $impersonatorId) {
            return redirect()->route('dashboard');
        }

        $impersonatedUser = $request->user();
        $admin = User::find($impersonatorId);
        abort_unless($admin && $admin->isAdmin(), 403);

        AuditLog::create([
            'actor_id' => $admin->id,
            'action' => 'users.impersonate.stop',
            'format' => null,
            'record_count' => 1,
            'ip_address' => $request->ip(),
            'metadata' => [
                'target_user_id' => $impersonatedUser?->id,
                'target_email' => $impersonatedUser?->email,
            ],
        ]);

        Auth::login($admin);
        $request->session()->regenerate();

        return redirect()
            ->route('admin.users.index')
            ->with('success', "Returned to your admin account ({$admin->name}).");
    }

    public function destroy(Request $request, User $user): RedirectResponse
    {
        $this->ensureAdmin($request);

        if ($user->id === $request->user()->id) {
            return back()->with('error', 'You cannot delete your own admin account.');
        }

        $name = $user->name;
        $user->delete();

        return back()->with('success', "Deleted user account: {$name}.");
    }

    public function store(Request $request): RedirectResponse
    {
        $this->ensureAdmin($request);

        $validated = $request->validate([
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'email', 'max:255', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8'],
            'role' => ['required', 'in:admin,curator,moderator,volunteer'],
        ]);

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
            'role' => $validated['role'],
            'is_admin' => $validated['role'] === 'admin',
            'is_active' => true,
            'email_verified_at' => now(),
        ]);

        return back()->with('success', "Created user account: {$user->name}.");
    }

    public function awardSupporterBadge(Request $request, User $user, OpenBadgesService $badges): RedirectResponse
    {
        $this->ensureAdmin($request);

        $validated = $request->validate([
            'tier' => ['required', 'in:friend,gemini,hosting,patron'],
        ]);

        $badges->awardSupporterBadge($user, $validated['tier']);

        return back()->with('success', "Awarded {$validated['tier']} supporter badge to {$user->name}.");
    }

    private function ensureAdmin(Request $request): void
    {
        $u = $request->user();
        abort_unless($u && ($u->is_admin || $u->role === 'admin'), 403);
    }
}
