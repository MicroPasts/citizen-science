@use('Laravel\Pulse\Facades\Pulse')
<!DOCTYPE html>
<html lang="{{ str_replace('_', '-', app()->getLocale()) }}">
<head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>Laravel Pulse</title>
    <link rel="preconnect" href="https://fonts.bunny.net">
    <link href="https://fonts.bunny.net/css?family=figtree:300,400,500,600" rel="stylesheet">
    {!! Pulse::css() !!}
    @livewireStyles
    {!! Pulse::js() !!}
    @livewireScriptConfig
</head>
<body class="bg-gray-50 dark:bg-gray-950 font-sans antialiased">
    {{ $slot }}
</body>
</html>
