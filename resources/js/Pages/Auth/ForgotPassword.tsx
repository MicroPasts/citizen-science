import React from 'react';
import { Link, useForm } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import { useTranslation } from '../../hooks/useTranslation';

export default function ForgotPassword() {
    const { t } = useTranslation();
    const { data, setData, post, processing, errors } = useForm({ email: '' });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/forgot-password');
    };

    return (
        <AppLayout>
            <div className="max-w-md mx-auto mt-10 p-6 bg-white border border-slate-200 shadow-xs space-y-5">
                <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-[#2c1f6d]">
                        {t("ui.pages.auth.forgot_password.account_recovery", "Account Recovery")}</p>
                    <h1 className="text-2xl font-bold text-[#192036] mt-1">{t("ui.pages.auth.forgot_password.reset_your_password", "Reset your password")}</h1>
                    <p className="text-sm text-slate-600 mt-1">
                        {t("ui.pages.auth.forgot_password.enter_your_email_address_and_we_will_send_", "Enter your email address and we will send you a password reset link.")}</p>
                </div>

                <form onSubmit={submit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                            {t("ui.pages.auth.forgot_password.email_address", "Email Address")}</label>
                        <input
                            type="email"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            className="w-full px-3.5 py-2.5 border border-slate-300 bg-white text-sm"
                            required
                        />
                        {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email}</p>}
                    </div>

                    <button
                        type="submit"
                        disabled={processing}
                        className="w-full py-2.5 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] disabled:opacity-50 cursor-pointer transition"
                    >
                        {processing ? t("ui.pages.auth.forgot_password.sending", "Sending…") : t("ui.pages.auth.forgot_password.send_reset_link", "Send Reset Link")}
                    </button>
                </form>

                <p className="text-xs text-center text-slate-500">
                    {t("ui.pages.auth.forgot_password.remembered_your_password", "Remembered your password?")}{' '}
                    <Link href="/login" className="font-semibold text-[#2c1f6d] hover:underline">
                        {t("ui.pages.auth.forgot_password.back_to_sign_in", "Back to sign in")}</Link>
                </p>
            </div>
        </AppLayout>
    );
}
