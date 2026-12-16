@props([
    'code',
    'title',
    'statusLabel',
    'statusTone' => 'amber',
    'subtitle',
    'heading',
    'message',
    'video',
    'pulse' => false,
    'systemCode' => null,
])
@php
    $videoId = 'error-bg-video-' . $code;
    $isRose = $statusTone === 'rose';
    $tagClasses = $isRose
        ? 'bg-rose-500/10 text-rose-900 border-rose-500/20 dark:bg-rose-600/10 dark:text-rose-200 dark:border-rose-700'
        : 'bg-amber-500/10 text-amber-900 border-amber-500/20 dark:bg-amber-600/10 dark:text-amber-200 dark:border-amber-700';
    $dotClasses = $isRose
        ? 'bg-rose-500 dark:bg-rose-400'
        : 'bg-amber-500 dark:bg-amber-400';
    $codeClasses = $isRose
        ? 'text-rose-600 dark:text-rose-400'
        : 'text-amber-600 dark:text-amber-400';
    $appName = config('app.name', 'MicroPasts CitSci');
@endphp
<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}" data-theme="{{ config('citsci.theme', 'default') }}" class="scroll-smooth">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{ $code }} {{ $title }} | {{ $appName }}</title>

    @vite(['resources/css/app.css'])
</head>
<body class="bg-[var(--theme-bg)] text-[var(--theme-fg)] antialiased min-h-screen flex flex-col selection:bg-blue-600 selection:text-white">

    {{-- Header --}}
    <header class="border-b border-slate-200 dark:border-slate-800 bg-white/90 dark:bg-slate-900/90 backdrop-blur-md sticky top-0 z-40 shadow-xs">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
            <a href="{{ url('/') }}" class="flex items-center gap-3">
                <span class="font-bold tracking-tight text-slate-900 dark:text-white text-lg">
                    {{ $appName }}
                </span>
            </a>
            <span class="font-mono text-xs uppercase tracking-widest text-slate-500 dark:text-slate-400">
                HTTP {{ $code }}
            </span>
        </div>
    </header>

    {{-- Main Stage with Full-Bleed Background Video --}}
    <main class="relative flex-1 min-h-[calc(100vh-9rem)] flex flex-col justify-center overflow-hidden bg-slate-950 py-16">
        <video
            id="{{ $videoId }}"
            autoplay
            loop
            muted
            playsinline
            class="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none opacity-55"
        >
            <source src="{{ asset($video) }}" type="video/mp4">
        </video>

        {{-- Subtle left-biased vignette for console legibility --}}
        <div class="absolute inset-0 bg-gradient-to-r from-slate-950/65 via-slate-950/25 to-transparent pointer-events-none"></div>

        {{-- Left-Aligned Overlay Console --}}
        <div class="relative z-10 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div class="max-w-md w-full bg-white/95 backdrop-blur-md border border-slate-200/90 shadow-2xl p-6 sm:p-8 text-left ring-1 ring-black/5 dark:border-slate-800/60 dark:bg-slate-900/95 dark:ring-white/10">

                {{-- Status Tag --}}
                <div class="inline-flex items-center gap-2 px-2.5 py-1 text-[11px] font-medium border mb-3 {{ $tagClasses }}">
                    <span class="w-1.5 h-1.5 rounded-full {{ $dotClasses }} @if($pulse) animate-pulse @endif"></span>
                    <span>{{ $statusLabel }}</span>
                </div>

                <span class="block font-mono text-xs uppercase tracking-widest font-bold mb-1 {{ $codeClasses }}">
                    HTTP Error {{ $code }} • {{ $subtitle }}
                </span>

                <h1 class="text-xl sm:text-2xl font-bold tracking-tight text-slate-900 dark:text-slate-100">
                    {{ $heading }}
                </h1>

                <p class="text-xs sm:text-sm text-slate-600 mt-2.5 leading-relaxed dark:text-slate-400">
                    {{ $message }}
                </p>

                {{-- Action Controls --}}
                <div class="mt-6 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                    {{ $actions }}
                </div>
            </div>
        </div>

        {{-- Video Stage Overlay Control (Pause / Play) --}}
        <button
            type="button"
            data-video-toggle="{{ $videoId }}"
            aria-pressed="false"
            aria-label="Pause background video"
            class="absolute bottom-5 right-5 z-20 inline-flex items-center gap-2 rounded-full bg-slate-950/75 hover:bg-slate-950/95 text-slate-100 border border-white/15 backdrop-blur-md px-3.5 py-2 text-xs font-medium shadow-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 cursor-pointer"
        >
            <svg data-icon="pause" class="w-3.5 h-3.5 text-amber-400" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M6 5h4v14H6V5zm8 0h4v14h-4V5z"/>
            </svg>
            <svg data-icon="play" class="w-3.5 h-3.5 text-emerald-400 hidden" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path d="M8 5v14l11-7z"/>
            </svg>
            <span data-label>Pause Video</span>
        </button>
    </main>

    {{-- Minimal Footer --}}
    <footer class="border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-500 dark:text-slate-400 relative z-20">
        <div class="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row items-center justify-between gap-2">
            <span class="font-semibold text-slate-800 dark:text-slate-200">{{ $appName }}</span>
            @if ($systemCode)
                <span>System Code: <span class="font-mono font-semibold text-slate-700 dark:text-slate-300">{{ $systemCode }}</span></span>
            @endif
        </div>
    </footer>

    <script>
        (function () {
            const btn = document.querySelector('[data-video-toggle="{{ $videoId }}"]');
            const video = document.getElementById('{{ $videoId }}');
            if (!btn || !video) return;

            const pauseIcon = btn.querySelector('[data-icon="pause"]');
            const playIcon = btn.querySelector('[data-icon="play"]');
            const label = btn.querySelector('[data-label]');

            function syncUI(paused) {
                btn.setAttribute('aria-pressed', String(paused));
                btn.setAttribute('aria-label', paused ? 'Play background video' : 'Pause background video');
                pauseIcon.classList.toggle('hidden', paused);
                playIcon.classList.toggle('hidden', !paused);
                label.textContent = paused ? 'Play Video' : 'Pause Video';
            }

            if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
                video.pause();
                syncUI(true);
            }

            btn.addEventListener('click', function () {
                if (video.paused) {
                    video.play();
                    syncUI(false);
                } else {
                    video.pause();
                    syncUI(true);
                }
            });
        })();
    </script>
</body>
</html>
