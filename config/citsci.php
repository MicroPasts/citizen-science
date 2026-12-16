<?php

return [
    'theme' => env('CITSCI_THEME', env('PYBOSSA_THEME', 'default')),
    'themes_path' => base_path('themes'),

    'default_locale' => env('APP_LOCALE', 'en'),

    'geonames_username' => env('GEONAMES_USERNAME', ''),

    'locales' => [
        'en' => ['code' => 'en', 'name' => 'English', 'native' => 'English', 'dir' => 'ltr'],
        'es' => ['code' => 'es', 'name' => 'Spanish', 'native' => 'Español', 'dir' => 'ltr'],
        'fr' => ['code' => 'fr', 'name' => 'French', 'native' => 'Français', 'dir' => 'ltr'],
        'de' => ['code' => 'de', 'name' => 'German', 'native' => 'Deutsch', 'dir' => 'ltr'],
        'it' => ['code' => 'it', 'name' => 'Italian', 'native' => 'Italiano', 'dir' => 'ltr'],
        'el' => ['code' => 'el', 'name' => 'Greek', 'native' => 'Ελληνικά', 'dir' => 'ltr'],
        'ar' => ['code' => 'ar', 'name' => 'Arabic', 'native' => 'العربية', 'dir' => 'rtl'],
    ],
];
