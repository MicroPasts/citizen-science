import React from 'react';
import { router, usePage } from '@inertiajs/react';

export default function ImpersonationBanner() {
    const { auth } = usePage<{
        auth?: {
            user?: { name: string; email: string; role?: string } | null;
            impersonating?: boolean;
            impersonator_name?: string | null;
        };
    }>().props;

    if (!auth?.impersonating || !auth?.user) {
        return null;
    }

    return (
        <div
            role="status"
            className="w-full bg-amber-500 text-slate-950 text-xs font-medium px-4 py-2 flex flex-wrap items-center justify-between gap-2 z-50"
        >
            <div className="flex items-center gap-2">
                <span className="inline-block h-2 w-2 rounded-full bg-slate-950 animate-pulse" aria-hidden="true" />
                <span>
                    Impersonating <strong>{auth.user.name}</strong> ({auth.user.email} · {auth.user.role ?? 'volunteer'})
                    {auth.impersonator_name ? ` — signed in as admin ${auth.impersonator_name}` : ''}
                </span>
            </div>
            <button
                type="button"
                onClick={() => router.post('/impersonate/leave')}
                className="px-3 py-1 rounded bg-slate-950 text-amber-300 hover:bg-slate-800 font-semibold transition cursor-pointer"
            >
                Stop Impersonating
            </button>
        </div>
    );
}
