import React from 'react';
import { router } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import AdminSubNav from '../../Components/Admin/AdminSubNav';
import { useTranslation } from '../../hooks/useTranslation';

interface ReverbChannel {
    name: string;
    subscription_count: number | null;
}

interface ReverbStatus {
    configured: boolean;
    reachable: boolean;
    host: string;
    port: number;
    scheme: string;
    channels: ReverbChannel[];
    error: string | null;
}

export default function AdminReverb({ reverb }: { reverb: ReverbStatus }) {
    const { t } = useTranslation();
    return (
        <AppLayout>
            <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
                <AdminSubNav />
                <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-bold text-gray-900">{t("ui.pages.admin.reverb.laravel_reverb", "Laravel Reverb")}</h1>
                        <p className="mt-1 text-sm text-gray-600">
                            {t("ui.pages.admin.reverb.websocket_server_status_and_active_broadca", "WebSocket server status and active broadcast channels (")}{reverb.scheme}://{reverb.host}:{reverb.port}).
                        </p>
                    </div>
                    <button
                        type="button"
                        onClick={() => router.reload({ only: ['reverb'] })}
                        className="rounded-lg border border-gray-300 bg-white px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
                    >
                        {t("ui.pages.admin.reverb.refresh", "Refresh")}</button>
                </div>

                <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-3">
                    <div className="rounded-lg border border-gray-200 bg-white p-4">
                        <div className="text-xs font-medium uppercase tracking-wider text-gray-500">{t("ui.pages.admin.reverb.configuration", "Configuration")}</div>
                        <div className="mt-1 text-lg font-semibold text-gray-900">
                            {reverb.configured ? t("ui.pages.admin.reverb.configured", "Configured") : t("ui.pages.admin.reverb.not_configured", "Not Configured")}
                        </div>
                    </div>
                    <div className="rounded-lg border border-gray-200 bg-white p-4">
                        <div className="text-xs font-medium uppercase tracking-wider text-gray-500">{t("ui.pages.admin.reverb.server_reachability", "Server Reachability")}</div>
                        <div className={`mt-1 text-lg font-semibold ${reverb.reachable ? 'text-emerald-700' : 'text-amber-700'}`}>
                            {reverb.reachable ? t("ui.pages.admin.reverb.online", "Online") : t("ui.pages.admin.reverb.unreachable", "Unreachable")}
                        </div>
                    </div>
                    <div className="rounded-lg border border-gray-200 bg-white p-4">
                        <div className="text-xs font-medium uppercase tracking-wider text-gray-500">{t("ui.pages.admin.reverb.active_channels", "Active Channels")}</div>
                        <div className="mt-1 text-lg font-semibold text-gray-900">{reverb.channels.length}</div>
                    </div>
                </div>

                {reverb.error && (
                    <div className="mb-6 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
                        {reverb.error}
                    </div>
                )}

                <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">
                    <table className="min-w-full divide-y divide-gray-200 text-sm">
                        <thead className="bg-gray-50">
                            <tr>
                                <th className="px-4 py-3 text-left font-medium text-gray-600">{t("ui.pages.admin.reverb.channel", "Channel")}</th>
                                <th className="px-4 py-3 text-right font-medium text-gray-600">{t("ui.pages.admin.reverb.subscribers", "Subscribers")}</th>
                            </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-100">
                            {reverb.channels.length === 0 ? (
                                <tr>
                                    <td colSpan={2} className="px-4 py-6 text-center text-gray-500">
                                        {t("ui.pages.admin.reverb.no_active_channels_reported", "No active channels reported.")}</td>
                                </tr>
                            ) : (
                                reverb.channels.map((ch) => (
                                    <tr key={ch.name}>
                                        <td className="px-4 py-3 font-mono text-gray-900">{ch.name}</td>
                                        <td className="px-4 py-3 text-right text-gray-700">
                                            {ch.subscription_count ?? '—'}
                                        </td>
                                    </tr>
                                ))
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </AppLayout>
    );
}
