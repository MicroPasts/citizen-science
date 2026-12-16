import { router, usePage } from '@inertiajs/react';

export interface SupportedLocale {
    code: string;
    name: string;
    native: string;
    dir: 'ltr' | 'rtl';
}

export interface SharedI18n {
    locale: string;
    dir: 'ltr' | 'rtl';
    supportedLocales: SupportedLocale[];
    translations: Record<string, string>;
}

export function useTranslation() {
    const page = usePage<{ i18n?: SharedI18n }>();
    const i18n: SharedI18n = page.props.i18n ?? {
        locale: 'en',
        dir: 'ltr',
        supportedLocales: [{ code: 'en', name: 'English', native: 'English', dir: 'ltr' }],
        translations: {},
    };

    const t = (key: string, fallback?: string): string => {
        return i18n.translations[key] ?? fallback ?? key;
    };

    const switchLocale = (nextLocale: string) => {
        router.post(
            '/locale',
            { locale: nextLocale },
            {
                preserveScroll: true,
                preserveState: true,
                onSuccess: () => {
                    const target = i18n.supportedLocales.find((l) => l.code === nextLocale);
                    if (typeof document !== 'undefined') {
                        document.documentElement.lang = nextLocale;
                        document.documentElement.dir = target?.dir ?? 'ltr';
                    }
                },
            }
        );
    };

    return {
        t,
        locale: i18n.locale,
        dir: i18n.dir,
        isRtl: i18n.dir === 'rtl',
        supportedLocales: i18n.supportedLocales,
        switchLocale,
    };
}
