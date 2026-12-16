import { useEffect } from 'react';
import 'vanilla-cookieconsent/dist/cookieconsent.css';
import * as CookieConsent from 'vanilla-cookieconsent';

let initialized = false;

export function showCookiePreferences() {
    CookieConsent.showPreferences();
}

export default function CookieConsentBanner() {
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
                            title: 'We use cookies',
                            description:
                                'Essential cookies keep your session, language preference, and task progress working. Optional analytics cookies help us improve the platform.',
                            acceptAllBtn: 'Accept all',
                            acceptNecessaryBtn: 'Reject optional',
                            showPreferencesBtn: 'Manage preferences',
                        },
                        preferencesModal: {
                            title: 'Cookie preferences',
                            acceptAllBtn: 'Accept all',
                            acceptNecessaryBtn: 'Reject optional',
                            savePreferencesBtn: 'Save preferences',
                            closeIconLabel: 'Close',
                            sections: [
                                {
                                    title: 'Strictly necessary cookies',
                                    description:
                                        'Required for authentication, CSRF security, language selection, and saving your crowdsourcing contributions.',
                                    linkedCategory: 'necessary',
                                },
                                {
                                    title: 'Analytics cookies',
                                    description:
                                        'Optional aggregated usage metrics to help us understand how researchers and volunteers use the platform.',
                                    linkedCategory: 'analytics',
                                },
                            ],
                        },
                    },
                },
            },
        });
    }, []);

    return null;
}
