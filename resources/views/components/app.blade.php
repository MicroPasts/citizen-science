@props([
    'theme' => config('citsci.theme', 'default'),
    'lang' => str_replace('_', '-', app()->getLocale()),
    'seo',
])
<!DOCTYPE html>
<html lang="{{ $lang }}" data-theme="{{ $theme }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="csrf-token" content="{{ csrf_token() }}">
    <meta name="reverb-key" content="{{ config('broadcasting.frontend.key') }}">
    <meta name="reverb-host" content="{{ config('broadcasting.frontend.host') }}">
    <meta name="reverb-port" content="{{ config('broadcasting.frontend.port') }}">
    <meta name="reverb-scheme" content="{{ config('broadcasting.frontend.scheme') }}">
    <title inertia>{{ $seo['title'] }}</title>
    <meta inertia="" name="description" content="{{ $seo['description'] }}">
    @if ($seo['url'])
        <link inertia="" rel="canonical" href="{{ $seo['url'] }}">
    @endif
    {!! app(\App\Services\PageMetadata::class)->socialTags($seo) !!}
    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/app.tsx'])
    {{ $head ?? '' }}
</head>
<body {{ $attributes->merge(['class' => 'bg-[var(--theme-bg)] text-[var(--theme-fg)] antialiased']) }}>
    {{ $slot }}
</body>
</html>
