import React from 'react';
import { useForm } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import PasswordInput from '../../Components/PasswordInput';
import { useTranslation } from '../../hooks/useTranslation';

export default function ResetPassword({ token, email }: { token: string; email: string }) {
    const { t } = useTranslation();
    const { data, setData, post, processing, errors } = useForm({
        token,
        email,
        password: '',
        password_confirmation: '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/reset-password');
    };

    return (
        <AppLayout>
            <div className="max-w-md mx-auto mt-10 p-6 bg-white border border-slate-200 shadow-xs space-y-5">
                <div>
                    <p className="text-xs font-bold uppercase tracking-widest text-[#2c1f6d]">
                        {t("ui.pages.auth.forgot_password.account_recovery", "Account Recovery")}</p>
                    <h1 className="text-2xl font-bold text-[#192036] mt-1">{t("ui.pages.auth.reset_password.choose_a_new_password", "Choose a new password")}</h1>
                </div>

                <form onSubmit={submit} className="space-y-4">
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                            {t("admin.users.email", "Email")}</label>
                        <input
                            type="email"
                            value={data.email}
                            onChange={(e) => setData('email', e.target.value)}
                            className="w-full px-3.5 py-2.5 border border-slate-300 bg-white text-sm"
                            required
                        />
                        {errors.email && <p className="text-xs text-red-600 mt-1">{errors.email}</p>}
                    </div>
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                            {t("ui.pages.auth.reset_password.new_password", "New Password")}</label>
                        <PasswordInput
                            id="password"
                            name="password"
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            className="w-full px-3.5 py-2.5 border border-slate-300 bg-white text-sm"
                            required
                        />
                        {errors.password && <p className="text-xs text-red-600 mt-1">{errors.password}</p>}
                    </div>
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                            {t("ui.pages.auth.reset_password.confirm_new_password", "Confirm New Password")}</label>
                        <PasswordInput
                            id="password_confirmation"
                            name="password_confirmation"
                            value={data.password_confirmation}
                            onChange={(e) => setData('password_confirmation', e.target.value)}
                            className="w-full px-3.5 py-2.5 border border-slate-300 bg-white text-sm"
                            required
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={processing}
                        className="w-full py-2.5 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] disabled:opacity-50 cursor-pointer transition"
                    >
                        {processing ? t("ui.pages.auth.reset_password.resetting", "Resetting…") : t("ui.pages.auth.reset_password.reset_password", "Reset Password")}
                    </button>
                </form>
            </div>
        </AppLayout>
    );
}
