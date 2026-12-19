import { router } from '@inertiajs/react';
import { useEffect } from 'react';
import { getEcho } from '../lib/echo';

export function useProjectListUpdates(channelName: string | null, privateChannel: boolean, props: string) {
    useEffect(() => {
        const echo = getEcho();
        if (!echo || !channelName) {
            return;
        }

        const channel = privateChannel ? echo.private(channelName) : echo.channel(channelName);
        let timer: ReturnType<typeof setTimeout> | undefined;
        const refresh = () => {
            clearTimeout(timer);
            timer = setTimeout(() => router.reload({ only: props.split(',') }), 300);
        };

        channel.listen('.projects.changed', refresh);
        channel.subscribed(refresh);

        return () => {
            clearTimeout(timer);
            echo.leave(channelName);
        };
    }, [channelName, privateChannel, props]);
}
