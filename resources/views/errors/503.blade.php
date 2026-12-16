<x-error-layout
    code="503"
    title="Service Unavailable"
    status-label="Scheduled Maintenance"
    status-tone="amber"
    subtitle="Service Maintenance"
    heading="Platform temporarily offline for maintenance."
    message="The application is currently undergoing scheduled maintenance or schema updates. Access to projects and tasks will be restored shortly."
    video="images/soldiers.mp4"
    :pulse="true"
    system-code="503_SERVICE_UNAVAILABLE"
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
            <span>Check Status</span>
        </button>
    </x-slot:actions>
</x-error-layout>
