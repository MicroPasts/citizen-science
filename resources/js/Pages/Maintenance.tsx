import React from 'react';
import { Link } from '@inertiajs/react';
import PageHead from '../Components/PageHead';
import { useTranslation } from '../hooks/useTranslation';

export default function Maintenance({ message }: { message: string }) {
    const { t } = useTranslation();
    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
            <PageHead />
            <div className="max-w-lg w-full bg-slate-900 border border-slate-800 rounded-2xl p-8 text-center space-y-5 shadow-xl">
                <div className="inline-flex items-center justify-center w-14 h-14 rounded-full bg-amber-400/15 text-amber-400 text-2xl font-bold">
                    ⚙
                </div>
                <h1 className="text-2xl font-bold tracking-tight text-white">
                    {t("ui.pages.maintenance.scheduled_maintenance", "Scheduled Maintenance")}</h1>
                <p className="text-sm text-slate-300 leading-relaxed">
                    {message || 'We are currently performing scheduled maintenance. Please check back shortly.'}
                </p>
                <div className="pt-4 border-t border-slate-800">
                    <Link
                        href="/login"
                        className="text-xs text-slate-400 hover:text-white underline transition"
                    >
                        {t("ui.pages.maintenance.administrator_sign_in", "Administrator Sign In")}</Link>
                </div>
            </div>
        </div>
    );
}
