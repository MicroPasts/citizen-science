import { useEffect } from 'react';
import 'vanilla-cookieconsent/dist/cookieconsent.css';
import * as CookieConsent from 'vanilla-cookieconsent';
import { useTranslation } from '../hooks/useTranslation';

let initialized = false;

export function showCookiePreferences() {
    CookieConsent.showPreferences();
}

export default function CookieConsentBanner() {
    const { t } = useTranslation();

    useEffect(() => {
        if (initialized) {
            return;
        }
        initialized = true;

        CookieConsent.run({
            guiOptions: {
                consentModal: {
                    layout: 'box inline',
                    position: 'bottom right',
                },
                preferencesModal: {
                    layout: 'box',
                },
            },
            categories: {
                necessary: {
                    enabled: true,
                    readOnly: true,
                },
                analytics: {
                    enabled: false,
                    readOnly: false,
                },
            },
            language: {
                default: 'en',
                translations: {
                    en: {
                        consentModal: {
                            title: t('common.cookie_title', 'We use cookies'),
                            description:
                                t('common.cookie_description', 'Essential cookies keep your session, language preference, and task progress working. Optional analytics cookies help us improve the platform.'),
                            acceptAllBtn: t('common.accept_all', 'Accept all'),
                            acceptNecessaryBtn: t('common.reject_optional', 'Reject optional'),
                            showPreferencesBtn: t('common.manage_preferences', 'Manage preferences'),
                        },
                        preferencesModal: {
                            title: t('footer.cookie_preferences', 'Cookie preferences'),
                            acceptAllBtn: t('common.accept_all', 'Accept all'),
                            acceptNecessaryBtn: t('common.reject_optional', 'Reject optional'),
                            savePreferencesBtn: t('common.save_preferences', 'Save preferences'),
                            closeIconLabel: t('common.close', 'Close'),
                            sections: [
                                {
                                    title: t('common.necessary_cookies', 'Strictly necessary cookies'),
                                    description:
                                        t('common.necessary_cookies_description', 'Required for authentication, CSRF security, language selection, and saving your crowdsourcing contributions.'),
                                    linkedCategory: 'necessary',
                                },
                                {
                                    title: t('common.analytics_cookies', 'Analytics cookies'),
                                    description:
                                        t('common.analytics_cookies_description', 'Optional aggregated usage metrics to help us understand how researchers and volunteers use the platform.'),
                                    linkedCategory: 'analytics',
                                },
                            ],
                        },
                    },
                },
            },
        });
    }, [t]);

    return null;
}
