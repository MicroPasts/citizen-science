@props([
    'title' => config('app.name', 'MicroPasts CitSci'),
    'theme' => config('citsci.theme', 'default'),
    'lang' => str_replace('_', '-', app()->getLocale()),
])
<!DOCTYPE html>
<html lang="{{ $lang }}" data-theme="{{ $theme }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title inertia>{{ $title }}</title>
    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/app.tsx'])
    {{ $head ?? '' }}
</head>
<body {{ $attributes->merge(['class' => 'bg-[var(--theme-bg)] text-[var(--theme-fg)] antialiased']) }}>
    {{ $slot }}
</body>
</html>
