import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

declare global {
    interface Window {
        Pusher?: typeof Pusher;
    }
}

let echoInstance: Echo<'reverb'> | null = null;

/**
 * Returns a shared Laravel Echo client configured for Reverb, or null when
 * VITE_REVERB_APP_KEY is not configured (e.g. in CI or offline dev).
 */
export function getEcho(): Echo<'reverb'> | null {
    if (typeof window === 'undefined') {
        return null;
    }

    const key = import.meta.env.VITE_REVERB_APP_KEY as string | undefined;
    if (!key) {
        return null;
    }

    if (!echoInstance) {
        window.Pusher = Pusher;
        const scheme = (import.meta.env.VITE_REVERB_SCHEME as string | undefined) ?? 'https';
        const port = Number(import.meta.env.VITE_REVERB_PORT ?? (scheme === 'https' ? 443 : 80));

        echoInstance = new Echo({
            broadcaster: 'reverb',
            key,
            wsHost: (import.meta.env.VITE_REVERB_HOST as string | undefined) ?? window.location.hostname,
            wsPort: port,
            wssPort: port,
            forceTLS: scheme === 'https',
            enabledTransports: ['ws', 'wss'],
        });
    }

    return echoInstance;
}
