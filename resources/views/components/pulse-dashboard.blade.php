@props(['cols' => 12, 'fullWidth' => false])
<x-layouts.pulse>
    <div class="min-h-screen">
        <header class="px-5">
            <div class="{{ $fullWidth ? '' : 'container' }} py-3 sm:py-5 mx-auto border-b border-gray-200 dark:border-gray-900">
                <div class="flex items-center justify-between">
                    <div class="flex items-center">
                        <x-pulse::icons.no-pulse class="w-8 h-8 text-purple-500" />
                        <span class="ml-2 text-lg sm:text-2xl text-gray-700 dark:text-gray-300 font-medium"><b class="font-bold">Laravel</b> Pulse</span>
                    </div>
                    <div class="flex items-center gap-3 sm:gap-6">
                        <livewire:pulse.period-selector />
                        <x-pulse::theme-switcher />
                    </div>
                </div>
            </div>
        </header>
        <main class="pt-6 px-6 pb-12">
            <div {{ $attributes->merge(['class' => "mx-auto grid default:grid-cols-{$cols} default:gap-6".($fullWidth ? '' : ' container')]) }}>
                {{ $slot }}
            </div>
        </main>
    </div>
</x-layouts.pulse>
