import React from 'react';
import { Link, useForm } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import PasswordInput from '../../Components/PasswordInput';
import SocialLoginButtons from './SocialLoginButtons';
import { useTranslation } from '../../hooks/useTranslation';

export default function Login() {
    const { t } = useTranslation();
    const { data, setData, post, processing, errors } = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/login');
    };

    return (
        <AppLayout fullBleed>
            <div className="relative flex-1 w-full flex items-center justify-center overflow-hidden bg-slate-950 px-4 py-16">
                <img
                    src="/images/login-bg.jpg"
                    alt={t("ui.pages.auth.login.archival_bronze_age_index_card", "Archival Bronze Age index card")}
                    className="absolute inset-0 w-full h-full object-cover object-center pointer-events-none select-none"
                />
                <div className="absolute inset-0 bg-slate-950/45 pointer-events-none" />

                <div className="relative z-10 w-full max-w-md p-6 sm:p-8 rounded-xl bg-[var(--theme-surface)]/95 backdrop-blur-md border border-current/15 shadow-2xl space-y-6">
                    <h1 className="text-2xl font-bold">{t("nav.login", "Sign in")}</h1>
                    <form onSubmit={submit} className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium mb-1">{t("admin.users.email", "Email")}</label>
                            <input
                                type="email"
                                value={data.email}
                                onChange={(e) => setData('email', e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-current/20 bg-transparent"
                                required
                            />
                            {errors.email && <p className="text-sm text-red-600 mt-1">{errors.email}</p>}
                        </div>
                        <div>
                            <label className="block text-sm font-medium mb-1">{t("ui.pages.auth.login.password", "Password")}</label>
                            <PasswordInput
                                id="password"
                                name="password"
                                value={data.password}
                                onChange={(e) => setData('password', e.target.value)}
                                className="w-full px-3 py-2 rounded-lg border border-current/20 bg-transparent"
                                required
                            />
                            {errors.password && <p className="text-sm text-red-600 mt-1">{errors.password}</p>}
                            <div className="mt-1.5 text-right">
                                <Link href="/forgot-password" className="text-xs font-medium text-[var(--theme-accent)] hover:underline">
                                    {t("ui.pages.auth.login.forgot_your_password", "Forgot your password?")}</Link>
                            </div>
                        </div>
                        <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={data.remember}
                                onChange={(e) => setData('remember', e.target.checked)}
                                className="rounded border-slate-300 text-[var(--theme-accent)] focus:ring-[var(--theme-accent)]"
                            />
                            <span>{t("ui.pages.auth.login.remember_me", "Remember me")}</span>
                        </label>
                        <button
                            type="submit"
                            disabled={processing}
                            className="w-full py-2.5 rounded-lg font-medium text-white bg-[var(--theme-accent)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                        >
                            {processing ? t("ui.pages.auth.login.signing_in", "Signing in…") : t("nav.login", "Sign in")}
                        </button>
                    </form>
                    <SocialLoginButtons mode="signin" />
                    <p className="text-sm text-center opacity-75">
                        {t("ui.pages.auth.login.need_an_account", "Need an account?")}{' '}
                        <Link href="/register" className="text-[var(--theme-accent)] hover:underline">
                            {t("nav.register", "Register")}</Link>
                    </p>
                </div>
            </div>
        </AppLayout>
    );
}
