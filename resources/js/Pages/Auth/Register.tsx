import React from 'react';
import { Link, useForm } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import PasswordInput from '../../Components/PasswordInput';
import SocialLoginButtons from './SocialLoginButtons';
import { useTranslation } from '../../hooks/useTranslation';

interface RegisterProps {
    inviteCode?: string;
    inviteOnly?: boolean;
    inviteOnlyMessage?: string;
}

export default function Register({ inviteCode = '', inviteOnly = false, inviteOnlyMessage = '' }: RegisterProps) {
    const { t } = useTranslation();
    const { data, setData, post, processing, errors } = useForm({
        name: '',
        email: '',
        password: '',
        password_confirmation: '',
        marketing_opt_in: false,
        invite_code: inviteCode,
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/register');
    };

    return (
        <AppLayout>
            <div className="max-w-md mx-auto mt-10 p-6 rounded-xl bg-[var(--theme-surface)] border border-current/10 space-y-6">
                <h1 className="text-2xl font-bold">{t("ui.pages.auth.register.create_an_account", "Create an account")}</h1>
                {inviteOnly && (
                    <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-amber-900 text-sm">
                        {inviteOnlyMessage || 'This platform is currently in closed beta. An invite code is required to register.'}
                    </div>
                )}
                <form onSubmit={submit} className="space-y-4">
                    {inviteOnly && (
                        <div>
                            <label htmlFor="invite_code" className="block text-sm font-medium mb-1">{t("ui.pages.auth.register.invite_code", "Invite Code")}</label>
                            <input
                                id="invite_code"
                                name="invite_code"
                                type="text"
                                value={data.invite_code}
                                onChange={(e) => setData('invite_code', e.target.value)}
                                placeholder={t("ui.pages.auth.register.enter_your_beta_invite_code", "Enter your beta invite code")}
                                className="w-full px-3 py-2 rounded-lg border border-current/20 bg-transparent font-mono uppercase"
                                required
                            />
                            {errors.invite_code && <p className="text-sm text-red-600 mt-1">{errors.invite_code}</p>}
                        </div>
                    )}
                    <div>
                        <label htmlFor="name" className="block text-sm font-medium mb-1">{t("badge.admin.name", "Name")}</label>
                        <input
                            id="name"
                            name="name"
                            type="text"
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-current/20 bg-transparent"
                            required
                        />
                        {errors.name && <p className="text-sm text-red-600 mt-1">{errors.name}</p>}
                    </div>
                    <div>
                        <label htmlFor="email" className="block text-sm font-medium mb-1">{t("admin.users.email", "Email")}</label>
                        <input
                            id="email"
                            name="email"
                            type="email"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-current/20 bg-transparent"
                            required
                        />
                        {errors.email && <p className="text-sm text-red-600 mt-1">{errors.email}</p>}
                    </div>
                    <div>
                        <label htmlFor="password" className="block text-sm font-medium mb-1">{t("ui.pages.auth.login.password", "Password")}</label>
                        <PasswordInput
                            id="password"
                            name="password"
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-current/20 bg-transparent"
                            required
                        />
                        {errors.password && <p className="text-sm text-red-600 mt-1">{errors.password}</p>}
                    </div>
                    <div>
                        <label htmlFor="password_confirmation" className="block text-sm font-medium mb-1">{t("ui.pages.auth.register.confirm_password", "Confirm Password")}</label>
                        <PasswordInput
                            id="password_confirmation"
                            name="password_confirmation"
                            value={data.password_confirmation}
                            onChange={(e) => setData('password_confirmation', e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-current/20 bg-transparent"
                            required
                        />
                    </div>
                    <div className="pt-1">
                        <label htmlFor="marketing_opt_in" className="flex items-start gap-2.5 text-xs leading-relaxed cursor-pointer">
                            <input
                                id="marketing_opt_in"
                                name="marketing_opt_in"
                                type="checkbox"
                                checked={data.marketing_opt_in}
                                onChange={(e) => setData('marketing_opt_in', e.target.checked)}
                                className="mt-0.5 rounded border-current/30"
                            />
                            <span className="opacity-80">
                                <strong>{t("ui.pages.auth.register.optional_mailing_list", "Optional mailing list:")}</strong> {t("ui.pages.auth.register.i_would_like_to_receive_occasional_email_u", "I would like to receive occasional email updates about new citizen science projects and research news. You can withdraw consent and unsubscribe at any time in your account settings (GDPR Art. 7).")}</span>
                        </label>
                    </div>
                    <button
                        type="submit"
                        disabled={processing}
                        className="w-full py-2.5 rounded-lg font-medium text-white bg-[var(--theme-accent)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    >
                        {processing ? t("ui.pages.auth.register.creating_account", "Creating account…") : t("ui.pages.auth.register.create_account", "Create account")}
                    </button>
                </form>
                <SocialLoginButtons mode="signup" />
                <p className="text-sm text-center opacity-75">
                    {t("ui.pages.auth.register.already_have_an_account", "Already have an account?")}{' '}
                    <Link href="/login" className="text-[var(--theme-accent)] hover:underline">
                        {t("nav.login", "Sign in")}</Link>
                </p>
            </div>
        </AppLayout>
    );
}
