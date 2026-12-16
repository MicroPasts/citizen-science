<x-error-layout
    code="429"
    title="Too Many Requests"
    status-label="Query Rate Protection"
    status-tone="amber"
    subtitle="Rate Limit Exceeded"
    heading="Request threshold temporarily reached."
    message="Too many sequential requests were sent in a short window. Please pause briefly before resuming your activity or API queries."
    video="images/minting.mp4"
    :pulse="true"
    system-code="429_TOO_MANY_REQUESTS"
>
    <x-slot:actions>
        <button
            type="button"
            onclick="window.location.reload()"
            class="inline-flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-2.5 text-xs font-semibold tracking-wide transition shadow-sm dark:bg-blue-700 dark:hover:bg-blue-800 cursor-pointer"
        >
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
            </svg>
            <span>Retry Request</span>
        </button>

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
