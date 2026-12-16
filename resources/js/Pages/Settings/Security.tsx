import React from 'react';
import { router, useForm } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import UserAvatar from '../../Components/UserAvatar';
import { useTranslation } from '../../hooks/useTranslation';

interface SecurityProps {
    twoFactorEnabled: boolean;
    twoFactorPending: boolean;
    qrCodeSvg: string | null;
    manualSecret: string | null;
    recoveryCodes: string[];
    oauthProvider: string | null;
    avatarUrl: string | null;
    marketingOptIn?: boolean;
    marketingOptInAt?: string | null;
    marketingUnsubscribedAt?: string | null;
    marketingConsentText?: string;
    badgeEmailOptIn?: boolean;
}

const AVATAR_PRESETS = [
    { label: 'Alfred the Great', url: '/themes/micropasts/avatars/alfred_the_great.jpg' },
    { label: 'Augustus', url: '/themes/micropasts/avatars/augustus.png' },
    { label: 'Boudicca', url: '/themes/micropasts/avatars/boudicca.jpg' },
    { label: 'Claudius', url: '/themes/micropasts/avatars/claudius.jpg' },
    { label: 'Elizabeth I', url: '/themes/micropasts/avatars/elizabeth_I.jpg' },
    { label: 'William the Conqueror', url: '/themes/micropasts/avatars/william_the_conqueror.jpg' },
    { label: 'First Contribution', url: '/themes/micropasts/badges/first-contribution.svg' },
    { label: 'Citizen Scientist', url: '/themes/micropasts/badges/citizen-scientist.svg' },
    { label: 'Heritage Champion', url: '/themes/micropasts/badges/heritage-champion.svg' },
    { label: 'Master Cataloguer', url: '/themes/micropasts/badges/master-cataloguer.svg' },
];

export default function Security({
    twoFactorEnabled,
    twoFactorPending,
    qrCodeSvg,
    manualSecret,
    recoveryCodes,
    oauthProvider,
    avatarUrl,
    marketingOptIn = false,
    marketingOptInAt = null,
    marketingUnsubscribedAt = null,
    marketingConsentText = '',
    badgeEmailOptIn = false,
}: SecurityProps) {
    const { t } = useTranslation();
    const confirmForm = useForm({ code: '' });
    const avatarForm = useForm<{ avatar: File | null }>({ avatar: null });

    return (
        <AppLayout>
            <div className="max-w-3xl mx-auto space-y-6">
                <div className="p-6 bg-white border border-slate-200 shadow-xs">
                    <p className="text-xs font-bold uppercase tracking-widest text-[#2c1f6d]">
                        Account Protection
                    </p>
                    <h1 className="text-2xl font-bold tracking-tight text-[#192036] mt-1">
                        Security &amp; Multi-Factor Authentication
                    </h1>
                    <p className="text-sm text-slate-600 mt-1">
                        Protect your curator and contributor account with a TOTP authenticator app, customize your avatar, and view connected social sign-in providers.
                    </p>
                </div>

                {/* Profile Avatar Card */}
                <div className="p-6 bg-white border border-slate-200 shadow-xs space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                        <div className="flex items-center gap-4">
                            <UserAvatar src={avatarUrl} name="Profile avatar" size="lg" expandable />
                            <div>
                                <h2 className="text-lg font-bold text-[#192036]">Profile Avatar</h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    Upload a safe JPG, PNG, or WebP image (max 2 MB, 2048×2048px) or choose a curated heritage emblem.
                                </p>
                            </div>
                        </div>
                        {avatarUrl && (
                            <button
                                type="button"
                                onClick={() => router.delete('/settings/avatar', { preserveScroll: true })}
                                className="px-3.5 py-2 text-xs uppercase tracking-wider font-semibold bg-white text-slate-600 border border-slate-300 hover:border-red-400 hover:text-red-600 cursor-pointer transition"
                            >
                                Remove Avatar
                            </button>
                        )}
                    </div>

                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            if (!avatarForm.data.avatar) return;
                            avatarForm.post('/settings/avatar', {
                                forceFormData: true,
                                preserveScroll: true,
                                onSuccess: () => avatarForm.reset(),
                            });
                        }}
                        className="flex flex-wrap items-center gap-3"
                    >
                        <input
                            type="file"
                            accept="image/png,image/jpeg,image/webp"
                            onChange={(e) => avatarForm.setData('avatar', e.target.files?.[0] ?? null)}
                            className="text-xs text-slate-600 file:mr-3 file:px-3.5 file:py-2 file:border file:border-slate-300 file:bg-slate-50 file:text-xs file:font-semibold file:text-[#192036] hover:file:bg-slate-100 file:cursor-pointer"
                        />
                        <button
                            type="submit"
                            disabled={avatarForm.processing || !avatarForm.data.avatar}
                            className="px-4 py-2 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] disabled:opacity-50 cursor-pointer transition"
                        >
                            {avatarForm.processing ? 'Uploading…' : 'Upload Avatar'}
                        </button>
                        {avatarForm.errors.avatar && (
                            <p className="w-full text-xs text-red-600">{avatarForm.errors.avatar}</p>
                        )}
                    </form>

                    <div className="space-y-2 pt-2 border-t border-slate-100">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            Or pick a curated heritage emblem
                        </p>
                        <div className="flex flex-wrap gap-2.5">
                            {AVATAR_PRESETS.map((preset) => (
                                <button
                                    key={preset.url}
                                    type="button"
                                    onClick={() =>
                                        router.post(
                                            '/settings/avatar',
                                            { preset: preset.url },
                                            { preserveScroll: true }
                                        )
                                    }
                                    className={`flex items-center gap-2 px-3 py-1.5 border text-xs font-semibold cursor-pointer transition ${
                                        avatarUrl === preset.url
                                            ? 'border-[#2c1f6d] bg-[#2c1f6d]/5 text-[#2c1f6d]'
                                            : 'border-slate-200 bg-white text-slate-700 hover:border-slate-400'
                                    }`}
                                >
                                    <img
                                        src={preset.url}
                                        alt={preset.label}
                                        style={{ borderRadius: '9999px' }}
                                        className="w-7 h-7 object-cover border border-slate-200 bg-white"
                                    />
                                    <span>{preset.label}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                </div>

                {/* Two-Factor Authentication Card */}
                <div className="p-6 bg-white border border-slate-200 shadow-xs space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                        <div>
                            <h2 className="text-lg font-bold text-[#192036]">
                                Authenticator App (TOTP MFA)
                            </h2>
                            <p className="text-xs text-slate-500 mt-0.5">
                                Compatible with Google Authenticator, 1Password, Apple Passwords, and Authy.
                            </p>
                        </div>
                        <span
                            className={`px-3 py-1 text-xs font-bold uppercase tracking-wider border ${
                                twoFactorEnabled
                                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                                    : twoFactorPending
                                      ? 'bg-amber-50 text-amber-800 border-amber-200'
                                      : 'bg-slate-50 text-slate-600 border-slate-200'
                            }`}
                        >
                            {twoFactorEnabled ? 'Enabled' : twoFactorPending ? 'Awaiting Confirmation' : 'Disabled'}
                        </span>
                    </div>

                    {!twoFactorEnabled && !twoFactorPending && (
                        <div className="space-y-3">
                            <p className="text-sm text-slate-600">
                                When MFA is enabled, you will be prompted for a 6-digit rotating code from your authenticator app each time you sign in.
                            </p>
                            <button
                                type="button"
                                onClick={() => router.post('/settings/two-factor/enable')}
                                className="px-5 py-2.5 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] cursor-pointer transition"
                            >
                                Enable Multi-Factor Authentication
                            </button>
                        </div>
                    )}

                    {twoFactorPending && qrCodeSvg && (
                        <div className="grid sm:grid-cols-2 gap-6 items-start">
                            <div className="p-4 bg-slate-50 border border-slate-200 flex flex-col items-center space-y-3">
                                <div
                                    className="bg-white p-3 border border-slate-200"
                                    dangerouslySetInnerHTML={{ __html: qrCodeSvg }}
                                />
                                {manualSecret && (
                                    <div className="text-center">
                                        <p className="text-[11px] uppercase tracking-wider font-semibold text-slate-500">
                                            Manual Setup Key
                                        </p>
                                        <code className="text-xs font-mono font-bold text-[#192036] select-all">
                                            {manualSecret}
                                        </code>
                                    </div>
                                )}
                            </div>

                            <form
                                onSubmit={(e) => {
                                    e.preventDefault();
                                    confirmForm.post('/settings/two-factor/confirm', {
                                        onSuccess: () => confirmForm.reset(),
                                    });
                                }}
                                className="space-y-4"
                            >
                                <p className="text-sm text-slate-600">
                                    Scan the QR code with your authenticator app, then enter the 6-digit code below to activate MFA.
                                </p>
                                <div>
                                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                                        6-Digit Confirmation Code
                                    </label>
                                    <input
                                        type="text"
                                        inputMode="numeric"
                                        maxLength={6}
                                        value={confirmForm.data.code}
                                        onChange={(e) =>
                                            confirmForm.setData('code', e.target.value.replace(/\D/g, ''))
                                        }
                                        placeholder="123456"
                                        className="w-full px-3.5 py-2.5 border border-slate-300 bg-white font-mono text-lg tracking-[0.3em] text-center"
                                        required
                                    />
                                    {confirmForm.errors.code && (
                                        <p className="text-xs text-red-600 mt-1">{confirmForm.errors.code}</p>
                                    )}
                                </div>
                                <div className="flex items-center gap-2">
                                    <button
                                        type="submit"
                                        disabled={confirmForm.processing}
                                        className="px-5 py-2.5 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] cursor-pointer transition"
                                    >
                                        Confirm &amp; Activate
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => router.delete('/settings/two-factor')}
                                        className="px-4 py-2.5 text-xs uppercase tracking-wider font-semibold bg-white text-slate-600 border border-slate-300 hover:border-red-400 hover:text-red-600 cursor-pointer transition"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </form>
                        </div>
                    )}

                    {twoFactorEnabled && (
                        <div className="space-y-4">
                            {recoveryCodes.length > 0 && (
                                <div className="p-4 bg-slate-50 border border-slate-200 space-y-2">
                                    <p className="text-xs font-bold uppercase tracking-wider text-[#192036]">
                                        Emergency Recovery Codes
                                    </p>
                                    <p className="text-xs text-slate-600">
                                        Store these single-use codes in a password manager in case you lose access to your authenticator device.
                                    </p>
                                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2">
                                        {recoveryCodes.map((c) => (
                                            <code
                                                key={c}
                                                className="px-2.5 py-1.5 bg-white border border-slate-200 text-xs font-mono text-center text-[#192036] select-all"
                                            >
                                                {c}
                                            </code>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <div className="flex flex-wrap items-center gap-3">
                                <button
                                    type="button"
                                    onClick={() => router.post('/settings/two-factor/recovery-codes')}
                                    className="px-4 py-2 text-xs uppercase tracking-wider font-semibold bg-white text-[#192036] border border-slate-300 hover:border-[#2c1f6d] hover:text-[#2c1f6d] cursor-pointer transition"
                                >
                                    Regenerate Recovery Codes
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (confirm('Disable multi-factor authentication on your account?')) {
                                            router.delete('/settings/two-factor');
                                        }
                                    }}
                                    className="px-4 py-2 text-xs uppercase tracking-wider font-semibold bg-red-50 text-red-700 border border-red-200 hover:bg-red-600 hover:text-white cursor-pointer transition"
                                >
                                    Disable MFA
                                </button>
                            </div>
                        </div>
                    )}
                </div>

                {/* Achievement & OpenBadges Email Notifications */}
                <div className="p-6 bg-white border border-slate-200 shadow-xs space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-base font-bold text-[#192036]">
                            {t('settings.badge_emails.title', 'Achievement & OpenBadges Emails')}
                        </h2>
                        <span
                            className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                                badgeEmailOptIn
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                        >
                            {badgeEmailOptIn
                                ? t('settings.badge_emails.status_on', 'Opted in')
                                : t('settings.badge_emails.status_off', 'Opted out')}
                        </span>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed">
                        {t(
                            'settings.badge_emails.description',
                            'Receive an email notification when you earn a new achievement or OpenBadges 2.0 digital badge. All users are opted out by default and can opt in or out at any time.'
                        )}
                    </p>
                    <div>
                        <button
                            type="button"
                            onClick={() =>
                                router.post(
                                    '/settings/notification-preferences',
                                    { badge_email_opt_in: !badgeEmailOptIn },
                                    { preserveScroll: true }
                                )
                            }
                            className={`px-4 py-2 text-xs uppercase tracking-wider font-semibold border cursor-pointer transition ${
                                badgeEmailOptIn
                                    ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-600 hover:text-white'
                                    : 'bg-[#2c1f6d] text-white border-[#2c1f6d] hover:bg-[#192036]'
                            }`}
                        >
                            {badgeEmailOptIn
                                ? t('settings.badge_emails.disable', 'Opt Out of Badge Emails')
                                : t('settings.badge_emails.enable', 'Opt In to Badge Emails')}
                        </button>
                    </div>
                </div>

                {/* Mailing List & GDPR Consent Preferences */}
                <div className="p-6 bg-white border border-slate-200 shadow-xs space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <h2 className="text-base font-bold text-[#192036]">Mailing List &amp; GDPR Consent</h2>
                        <span
                            className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                                marketingOptIn
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                        >
                            {marketingOptIn ? 'Subscribed' : 'Not subscribed'}
                        </span>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed">
                        {marketingConsentText ||
                            'Receive occasional email updates about new citizen science projects, research findings, and community news. You can withdraw your consent at any time.'}
                    </p>
                    {marketingOptIn && marketingOptInAt && (
                        <p className="text-xs text-slate-500">
                            Consent recorded on <span className="font-mono">{marketingOptInAt}</span>.
                        </p>
                    )}
                    {!marketingOptIn && marketingUnsubscribedAt && (
                        <p className="text-xs text-slate-500">
                            Consent withdrawn on <span className="font-mono">{marketingUnsubscribedAt}</span>.
                        </p>
                    )}
                    <div>
                        <button
                            type="button"
                            onClick={() =>
                                router.post(
                                    '/settings/marketing-preferences',
                                    { marketing_opt_in: !marketingOptIn },
                                    { preserveScroll: true }
                                )
                            }
                            className={`px-4 py-2 text-xs uppercase tracking-wider font-semibold border cursor-pointer transition ${
                                marketingOptIn
                                    ? 'bg-red-50 text-red-700 border-red-200 hover:bg-red-600 hover:text-white'
                                    : 'bg-[#2c1f6d] text-white border-[#2c1f6d] hover:bg-[#192036]'
                            }`}
                        >
                            {marketingOptIn ? 'Withdraw Consent & Unsubscribe' : 'Opt In to Mailing List'}
                        </button>
                    </div>
                </div>

                {/* Connected Social Login */}
                <div className="p-6 bg-white border border-slate-200 shadow-xs space-y-2">
                    <h2 className="text-base font-bold text-[#192036]">Connected Social Sign-In</h2>
                    <p className="text-sm text-slate-600">
                        {oauthProvider ? (
                            <>
                                Signed in via{' '}
                                <strong className="capitalize text-[#2c1f6d]">{oauthProvider}</strong>.
                            </>
                        ) : (
                            'No social provider linked yet. You can sign in with GitHub or Google using the same email address to link your account automatically.'
                        )}
                    </p>
                </div>
            </div>
        </AppLayout>
    );
}
