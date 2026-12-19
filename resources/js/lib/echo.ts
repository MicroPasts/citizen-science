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
 * a Reverb key is not configured (e.g. in CI or offline dev).
 */
export function getEcho(): Echo<'reverb'> | null {
    if (typeof window === 'undefined') {
        return null;
    }

    const meta = (name: string) => document.querySelector<HTMLMetaElement>(`meta[name="${name}"]`)?.content;
    const key = meta('reverb-key');
    if (!key) {
        return null;
    }

    if (!echoInstance) {
        window.Pusher = Pusher;
        const scheme = meta('reverb-scheme') || window.location.protocol.replace(':', '');
        const port = Number(meta('reverb-port') || (scheme === 'https' ? 443 : 80));

        echoInstance = new Echo({
            broadcaster: 'reverb',
            key,
            wsHost: meta('reverb-host') || window.location.hostname,
            wsPort: port,
            wssPort: port,
            forceTLS: scheme === 'https',
            enabledTransports: ['ws', 'wss'],
        });
    }

    return echoInstance;
}
