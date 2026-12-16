<x-error-layout
    code="401"
    title="Unauthorized"
    status-label="Access Restriction"
    status-tone="rose"
    subtitle="Authentication Required"
    heading="Sign-in required to view this resource."
    message="Access to this project, task, or administrative view requires valid credentials. Please sign in with an authorized account to continue."
    video="images/stonehenge.mp4"
    system-code="401_UNAUTHORIZED"
>
    <x-slot:actions>
        @if (Route::has('login'))
            <a
                href="{{ route('login') }}"
                class="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 text-xs font-semibold tracking-wide transition shadow-sm dark:bg-blue-700 dark:hover:bg-blue-800 cursor-pointer"
            >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1" />
                </svg>
                <span>Sign In</span>
            </a>
        @endif

        <a
            href="{{ url('/') }}"
            class="inline-flex items-center justify-center gap-2 border border-slate-300 hover:border-slate-400 bg-white hover:bg-slate-50 text-slate-700 px-4 py-2.5 text-xs font-semibold tracking-wide transition shadow-xs dark:border-slate-800/60 dark:hover:border-slate-700 dark:hover:bg-slate-800/60 dark:text-slate-300 dark:bg-slate-900"
        >
            <svg class="w-4 h-4 text-slate-500 dark:text-slate-400" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"/>
            </svg>
            <span>Return Home</span>
        </a>
    </x-slot:actions>
</x-error-layout>
