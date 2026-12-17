import React from 'react';
import { Head, Link } from '@inertiajs/react';

export default function ClosedBetaHome({
    inviteOnlyMessage = '',
}: {
    inviteOnlyMessage?: string;
}) {
    return (
        <div
            className="min-h-screen relative flex flex-col bg-cover bg-center bg-no-repeat text-[#192036]"
            style={{ backgroundImage: "url('/images/closed-beta-bg.jpg')" }}
        >
            <Head title="Closed Beta — MicroPasts" />

            {/* Subtle overlay for contrast */}
            <div className="absolute inset-0 bg-slate-950/35 backdrop-blur-[2px]" aria-hidden="true" />

            <main className="relative z-10 flex-1 flex items-center justify-center px-6 py-16">
                <div className="max-w-2xl w-full bg-white/95 backdrop-blur-md border border-white/40 rounded-2xl shadow-2xl p-8 md:p-12 space-y-6 text-center">
                    <div className="flex justify-center">
                        <img
                            src="/themes/micropasts/logo.jpg"
                            alt="MicroPasts"
                            className="h-14 w-auto rounded-lg shadow-xs"
                        />
                    </div>

                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#2c1f6d]/10 text-[#2c1f6d] text-xs font-semibold uppercase tracking-wider">
                        Invite-Only Preview
                    </div>

                    <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-[#192036]">
                        Community-Powered Heritage &amp; Citizen Science
                    </h1>

                    <p className="text-base text-slate-600 leading-relaxed">
                        MicroPasts brings together researchers, curators, and volunteers to transcribe,
                        annotate, and preserve cultural heritage and scientific collections.
                    </p>

                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
                        {inviteOnlyMessage ||
                            'We are currently in closed beta. Access to projects and community features is restricted to invited contributors.'}
                    </div>

                    <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                        <Link
                            href="/login"
                            className="px-6 py-2.5 rounded-lg text-sm font-semibold bg-[#2c1f6d] text-white hover:bg-[#192036] transition"
                        >
                            Sign In
                        </Link>
                        <Link
                            href="/register"
                            className="px-6 py-2.5 rounded-lg text-sm font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition"
                        >
                            Have an Invite Code? Register
                        </Link>
                    </div>
                </div>
            </main>

            <footer className="relative z-10 py-6 text-center text-xs text-white/80">
                MicroPasts Citizen Science Platform &middot; Closed Beta
            </footer>
        </div>
    );
}
