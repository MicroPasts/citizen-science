import React, { useState } from 'react';
import { Link, useForm, usePage } from '@inertiajs/react';
import PageHead from '../Components/PageHead';
import { useTranslation } from '../hooks/useTranslation';

export default function ClosedBetaHome({
    inviteOnlyMessage = '',
}: {
    inviteOnlyMessage?: string;
}) {
    const { t } = useTranslation();
    const { props } = usePage<{ flash?: { success?: string; error?: string } }>();
    const [showRequestForm, setShowRequestForm] = useState(false);

    const { data, setData, post, processing, errors, reset } = useForm({
        name: '',
        email: '',
        reason: '',
    });

    const submitRequest = (e: React.FormEvent) => {
        e.preventDefault();
        post('/invite-request', {
            preserveScroll: true,
            onSuccess: () => {
                reset();
                setShowRequestForm(false);
            },
        });
    };

    return (
        <div
            className="min-h-screen relative flex flex-col bg-cover bg-center bg-no-repeat text-[#192036]"
            style={{ backgroundImage: "url('/images/closed-beta-bg.jpg')" }}
        >
            <PageHead />

            {/* Subtle overlay for contrast */}
            <div className="absolute inset-0 bg-slate-950/35 backdrop-blur-[2px]" aria-hidden="true" />

            <main className="relative z-10 flex-1 flex items-center justify-center px-6 py-16">
                <div className="max-w-2xl w-full bg-white/95 backdrop-blur-md border border-white/40 rounded-2xl shadow-2xl p-8 md:p-12 space-y-6 text-center">
                    <div className="flex justify-center">
                        <img
                            src="/themes/micropasts/logo.jpg"
                            alt={t("ui.pages.closed_beta_home.micropasts", "MicroPasts")}
                            className="h-14 w-auto rounded-lg shadow-xs"
                        />
                    </div>

                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#2c1f6d]/10 text-[#2c1f6d] text-xs font-semibold uppercase tracking-wider">
                        {t("ui.pages.closed_beta_home.invite_only_preview", "Invite-Only Preview")}</div>

                    <h1 className="text-3xl md:text-4xl font-bold tracking-tight text-[#192036]">
                        {t("ui.pages.closed_beta_home.community_powered_heritage_and_citizen_sci", "Community-Powered Heritage & Citizen Science")}</h1>

                    <p className="text-base text-slate-600 leading-relaxed">
                        {t("ui.pages.closed_beta_home.micropasts_brings_together_researchers_cur", "MicroPasts brings together researchers, curators, and volunteers to transcribe, annotate, and preserve cultural heritage and scientific collections.")}</p>

                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-sm">
                        {inviteOnlyMessage ||
                            'We are currently in closed beta. Access to projects and community features is restricted to invited contributors.'}
                    </div>

                    {props.flash?.success && (
                        <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900 text-sm font-medium">
                            {props.flash.success}
                        </div>
                    )}

                    <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                        <Link
                            href="/login"
                            className="px-6 py-2.5 rounded-lg text-sm font-semibold bg-[#2c1f6d] text-white hover:bg-[#192036] transition"
                        >
                            {t("ui.pages.closed_beta_home.sign_in", "Sign In")}</Link>
                        <Link
                            href="/register"
                            className="px-6 py-2.5 rounded-lg text-sm font-semibold border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 transition"
                        >
                            {t("ui.pages.closed_beta_home.have_an_invite_code_register", "Have an Invite Code? Register")}</Link>
                        <button
                            type="button"
                            onClick={() => setShowRequestForm((v) => !v)}
                            className="px-6 py-2.5 rounded-lg text-sm font-semibold border border-[#2c1f6d]/30 bg-[#2c1f6d]/5 text-[#2c1f6d] hover:bg-[#2c1f6d]/10 cursor-pointer transition"
                        >
                            {showRequestForm ? t("ui.pages.closed_beta_home.close_request_form", "Close Request Form") : t("ui.pages.closed_beta_home.request_an_invite", "Request an Invite")}
                        </button>
                    </div>

                    {showRequestForm && (
                        <form
                            onSubmit={submitRequest}
                            className="pt-4 border-t border-slate-200 text-left space-y-3"
                        >
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        {t("ui.pages.closed_beta_home.your_name", "Your Name")}</label>
                                    <input
                                        type="text"
                                        value={data.name}
                                        onChange={(e) => setData('name', e.target.value)}
                                        placeholder={t("ui.pages.closed_beta_home.jane_doe", "Jane Doe")}
                                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                                        required
                                    />
                                    {errors.name && <p className="text-xs text-red-600 mt-1">{errors.name}</p>}
                                </div>
                                <div>
                                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                                        {t("ui.pages.auth.forgot_password.email_address", "Email Address")}</label>
                                    <input
                                        type="email"
                                        value={data.email}
                                        onChange={(e) => setData('email', e.target.value)}
                                        placeholder={t("ui.pages.closed_beta_home.jane_example_com", "jane@example.com")}
                                        className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                                        required
                                    />
                                    {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email}</p>}
                                </div>
                            </div>
                            <div>
                                <label className="block text-xs font-semibold text-slate-700 mb-1">
                                    {t("ui.pages.closed_beta_home.affiliation_interest_optional", "Affiliation / Interest (optional)")}</label>
                                <textarea
                                    rows={2}
                                    value={data.reason}
                                    onChange={(e) => setData('reason', e.target.value)}
                                    placeholder={t("ui.pages.closed_beta_home.tell_us_briefly_what_you_d_like_to_contrib", "Tell us briefly what you'd like to contribute to or test.")}
                                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
                                />
                                {errors.reason && <p className="text-xs text-red-600 mt-1">{errors.reason}</p>}
                            </div>
                            <div className="flex justify-end">
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="px-5 py-2 rounded-lg text-sm font-semibold bg-[#2c1f6d] text-white hover:bg-[#192036] disabled:opacity-50 cursor-pointer transition"
                                >
                                    {processing ? t("ui.pages.auth.forgot_password.sending", "Sending…") : t("ui.pages.closed_beta_home.send_invite_request", "Send Invite Request")}
                                </button>
                            </div>
                        </form>
                    )}
                </div>
            </main>

            <footer className="relative z-10 py-6 text-center text-xs text-white/80">
                {t("ui.pages.closed_beta_home.micropasts_citizen_science_platform_middot", "MicroPasts Citizen Science Platform &middot; Closed Beta")}</footer>
        </div>
    );
}
