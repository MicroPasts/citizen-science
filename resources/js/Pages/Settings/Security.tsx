import React, { useState } from 'react';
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
    apiTokens: ApiToken[];
}

interface ApiToken {
    id: number;
    name: string;
    created_at: string;
    expires_at: string | null;
    last_used_at: string | null;
}

function csrfHeaders(): Record<string, string> {
    const cookie = document.cookie.split('; ').find((value) => value.startsWith('XSRF-TOKEN='));
    return cookie ? { 'X-XSRF-TOKEN': decodeURIComponent(cookie.slice('XSRF-TOKEN='.length)) } : {};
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
    apiTokens,
}: SecurityProps) {
    const { t } = useTranslation();
    const confirmForm = useForm({ code: '' });
    const avatarForm = useForm<{ avatar: File | null }>({ avatar: null });
    const passwordForm = useForm({
        current_password: '',
        password: '',
        password_confirmation: '',
    });
    const [tokens, setTokens] = useState(apiTokens);
    const [tokenName, setTokenName] = useState('');
    const [newToken, setNewToken] = useState<string | null>(null);
    const [tokenError, setTokenError] = useState<string | null>(null);
    const [tokenProcessing, setTokenProcessing] = useState(false);

    async function createToken(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setTokenProcessing(true);
        setTokenError(null);
        try {
            const response = await fetch('/settings/api-tokens', {
                method: 'POST',
                headers: { Accept: 'application/json', 'Content-Type': 'application/json', ...csrfHeaders() },
                body: JSON.stringify({ name: tokenName }),
            });
            if (!response.ok) {
                let message = `Token creation failed (${response.status}).`;
                if (response.headers.get('content-type')?.includes('application/json')) {
                    const error: { message?: string } = await response.json();
                    message = error.message || message;
                }
                throw new Error(message);
            }
            const data: ApiToken & { token: string } = await response.json();
            setTokens((current) => [{
                id: data.id,
                name: data.name,
                created_at: data.created_at,
                expires_at: data.expires_at,
                last_used_at: data.last_used_at,
            }, ...current]);
            setNewToken(data.token);
            setTokenName('');
        } catch (error) {
            setTokenError(error instanceof Error ? error.message : 'Unable to create the token.');
        } finally {
            setTokenProcessing(false);
        }
    }

    async function revokeToken(id: number) {
        if (!confirm('Revoke this API token? Applications using it will lose access.')) return;
        setTokenProcessing(true);
        setTokenError(null);
        try {
            const response = await fetch(`/settings/api-tokens/${id}`, {
                method: 'DELETE',
                headers: { Accept: 'application/json', ...csrfHeaders() },
            });
            if (!response.ok) throw new Error(`Token revocation failed (${response.status}).`);
            setTokens((current) => current.filter((token) => token.id !== id));
        } catch (error) {
            setTokenError(error instanceof Error ? error.message : 'Unable to revoke the token.');
        } finally {
            setTokenProcessing(false);
        }
    }

    return (
        <AppLayout>
            <div className="max-w-3xl mx-auto space-y-6">
                <div className="p-6 bg-white border border-slate-200 shadow-xs">
                    <p className="text-xs font-bold uppercase tracking-widest text-[#2c1f6d]">
                        {t("ui.pages.settings.security.account_protection", "Account Protection")}</p>
                    <h1 className="text-2xl font-bold tracking-tight text-[#192036] mt-1">
                        {t("ui.pages.settings.security.security_and_multi_factor_authentication", "Security & Multi-Factor Authentication")}</h1>
                    <p className="text-sm text-slate-600 mt-1">
                        {t("ui.pages.settings.security.protect_your_curator_and_contributor_accou", "Protect your curator and contributor account with a TOTP authenticator app, customize your avatar, and view connected social sign-in providers.")}</p>
                </div>

                {/* Profile Avatar Card */}
                <div className="p-6 bg-white border border-slate-200 shadow-xs space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
                        <div className="flex items-center gap-4">
                            <UserAvatar src={avatarUrl} name="Profile avatar" size="lg" expandable />
                            <div>
                                <h2 className="text-lg font-bold text-[#192036]">{t("ui.pages.settings.security.profile_avatar", "Profile Avatar")}</h2>
                                <p className="text-xs text-slate-500 mt-0.5">
                                    {t("ui.pages.settings.security.upload_a_safe_jpg_png_or_webp_image_max_2_", "Upload a safe JPG, PNG, or WebP image (max 2 MB, 2048×2048px) or choose a curated heritage emblem.")}</p>
                            </div>
                        </div>
                        {avatarUrl && (
                            <button
                                type="button"
                                onClick={() => router.delete('/settings/avatar', { preserveScroll: true })}
                                className="px-3.5 py-2 text-xs uppercase tracking-wider font-semibold bg-white text-slate-600 border border-slate-300 hover:border-red-400 hover:text-red-600 cursor-pointer transition"
                            >
                                {t("ui.pages.settings.security.remove_avatar", "Remove Avatar")}</button>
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
                            {avatarForm.processing ? t("ui.pages.admin.imports.uploading", "Uploading…") : t("ui.pages.settings.security.upload_avatar", "Upload Avatar")}
                        </button>
                        {avatarForm.errors.avatar && (
                            <p className="w-full text-xs text-red-600">{avatarForm.errors.avatar}</p>
                        )}
                    </form>

                    <div className="space-y-2 pt-2 border-t border-slate-100">
                        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                            {t("ui.pages.settings.security.or_pick_a_curated_heritage_emblem", "Or pick a curated heritage emblem")}</p>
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

                {/* Change Password Card */}
                <div className="p-6 bg-white border border-slate-200 shadow-xs space-y-5">
                    <div className="border-b border-slate-100 pb-4">
                        <h2 className="text-lg font-bold text-[#192036]">
                            {t('ui.pages.settings.security.change_password', 'Change Password')}
                        </h2>
                        <p className="text-xs text-slate-500 mt-0.5">
                            {t('ui.pages.settings.security.change_password_desc', 'Update your account password using your current password.')}
                        </p>
                    </div>
                    <form
                        onSubmit={(e) => {
                            e.preventDefault();
                            passwordForm.post('/settings/password', {
                                preserveScroll: true,
                                onSuccess: () => passwordForm.reset(),
                            });
                        }}
                        className="space-y-4 max-w-md"
                    >
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                {t('ui.pages.settings.security.current_password', 'Current Password')}
                            </label>
                            <input
                                type="password"
                                value={passwordForm.data.current_password}
                                onChange={(e) => passwordForm.setData('current_password', e.target.value)}
                                required
                                autoComplete="current-password"
                                className="w-full px-3 py-2 text-sm border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500"
                            />
                            {passwordForm.errors.current_password && (
                                <p className="text-xs text-red-600 mt-1">{passwordForm.errors.current_password}</p>
                            )}
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                {t('ui.pages.settings.security.new_password', 'New Password')}
                            </label>
                            <input
                                type="password"
                                value={passwordForm.data.password}
                                onChange={(e) => passwordForm.setData('password', e.target.value)}
                                required
                                minLength={8}
                                autoComplete="new-password"
                                className="w-full px-3 py-2 text-sm border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500"
                            />
                            {passwordForm.errors.password && (
                                <p className="text-xs text-red-600 mt-1">{passwordForm.errors.password}</p>
                            )}
                        </div>
                        <div>
                            <label className="block text-xs font-semibold text-slate-700 mb-1">
                                {t('ui.pages.settings.security.confirm_password', 'Confirm New Password')}
                            </label>
                            <input
                                type="password"
                                value={passwordForm.data.password_confirmation}
                                onChange={(e) => passwordForm.setData('password_confirmation', e.target.value)}
                                required
                                minLength={8}
                                autoComplete="new-password"
                                className="w-full px-3 py-2 text-sm border border-slate-300 focus:outline-none focus:ring-2 focus:ring-amber-500"
                            />
                        </div>
                        <button
                            type="submit"
                            disabled={passwordForm.processing}
                            className="px-4 py-2 text-sm font-semibold text-white bg-[#192036] hover:bg-slate-800 disabled:opacity-50"
                        >
                            {passwordForm.processing
                                ? t('ui.pages.settings.security.updating_password', 'Updating...')
                                : t('ui.pages.settings.security.update_password', 'Update Password')}
                        </button>
                    </form>
                </div>

                {/* Two-Factor Authentication Card */}
                <div className="p-6 bg-white border border-slate-200 shadow-xs space-y-5">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
                        <div>
                            <h2 className="text-lg font-bold text-[#192036]">
                                {t("ui.pages.settings.security.authenticator_app_totp_mfa", "Authenticator App (TOTP MFA)")}</h2>
                            <p className="text-xs text-slate-500 mt-0.5">
                                {t("ui.pages.settings.security.compatible_with_google_authenticator_1pass", "Compatible with Google Authenticator, 1Password, Apple Passwords, and Authy.")}</p>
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
                            {twoFactorEnabled ? t("admin.templates.enabled", "Enabled") : twoFactorPending ? t("ui.pages.settings.security.awaiting_confirmation", "Awaiting Confirmation") : t("admin.templates.disabled", "Disabled")}
                        </span>
                    </div>

                    {!twoFactorEnabled && !twoFactorPending && (
                        <div className="space-y-3">
                            <p className="text-sm text-slate-600">
                                {t("ui.pages.settings.security.when_mfa_is_enabled_you_will_be_prompted_f", "When MFA is enabled, you will be prompted for a 6-digit rotating code from your authenticator app each time you sign in.")}</p>
                            <button
                                type="button"
                                onClick={() => router.post('/settings/two-factor/enable')}
                                className="px-5 py-2.5 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] cursor-pointer transition"
                            >
                                {t("ui.pages.settings.security.enable_multi_factor_authentication", "Enable Multi-Factor Authentication")}</button>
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
                                            {t("ui.pages.settings.security.manual_setup_key", "Manual Setup Key")}</p>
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
                                    {t("ui.pages.settings.security.scan_the_qr_code_with_your_authenticator_a", "Scan the QR code with your authenticator app, then enter the 6-digit code below to activate MFA.")}</p>
                                <div>
                                    <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1">
                                        {t("ui.pages.settings.security.6_digit_confirmation_code", "6-Digit Confirmation Code")}</label>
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
                                        {t("ui.pages.settings.security.confirm_and_activate", "Confirm & Activate")}</button>
                                    <button
                                        type="button"
                                        onClick={() => router.delete('/settings/two-factor')}
                                        className="px-4 py-2.5 text-xs uppercase tracking-wider font-semibold bg-white text-slate-600 border border-slate-300 hover:border-red-400 hover:text-red-600 cursor-pointer transition"
                                    >
                                        {t("admin.users.cancel", "Cancel")}</button>
                                </div>
                            </form>
                        </div>
                    )}

                    {twoFactorEnabled && (
                        <div className="space-y-4">
                            {recoveryCodes.length > 0 && (
                                <div className="p-4 bg-slate-50 border border-slate-200 space-y-2">
                                    <p className="text-xs font-bold uppercase tracking-wider text-[#192036]">
                                        {t("ui.pages.settings.security.emergency_recovery_codes", "Emergency Recovery Codes")}</p>
                                    <p className="text-xs text-slate-600">
                                        {t("ui.pages.settings.security.store_these_single_use_codes_in_a_password", "Store these single-use codes in a password manager in case you lose access to your authenticator device.")}</p>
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
                                    {t("ui.pages.settings.security.regenerate_recovery_codes", "Regenerate Recovery Codes")}</button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        if (confirm('Disable multi-factor authentication on your account?')) {
                                            router.delete('/settings/two-factor');
                                        }
                                    }}
                                    className="px-4 py-2 text-xs uppercase tracking-wider font-semibold bg-red-50 text-red-700 border border-red-200 hover:bg-red-600 hover:text-white cursor-pointer transition"
                                >
                                    {t("ui.pages.settings.security.disable_mfa", "Disable MFA")}</button>
                            </div>
                        </div>
                    )}
                </div>

                <section className="p-6 bg-white border border-slate-200 shadow-xs space-y-4">
                    <h2 className="text-base font-bold text-[#192036]">{t("ui.pages.settings.security.api_tokens", "API tokens")}</h2>
                    <p className="text-sm text-slate-600">
                        {t("ui.pages.settings.security.tokens_inherit_your_api_permissions_and_ex", "Tokens inherit your API permissions and expire after 90 days. Treat them like passwords.")}</p>
                    {newToken && (
                        <div className="p-4 border border-amber-300 bg-amber-50 space-y-2" role="status">
                            <p className="text-sm font-semibold">{t("ui.pages.settings.security.copy_this_token_now_it_will_not_be_shown_a", "Copy this token now. It will not be shown again.")}</p>
                            <code className="block break-all select-all text-sm">{newToken}</code>
                            <button type="button" className="text-sm underline" onClick={() => setNewToken(null)}>{t("ui.pages.settings.security.done", "Done")}</button>
                        </div>
                    )}
                    <form onSubmit={createToken} className="flex flex-wrap gap-2">
                        <label htmlFor="api-token-name" className="sr-only">{t("ui.pages.settings.security.token_name", "Token name")}</label>
                        <input
                            id="api-token-name"
                            value={tokenName}
                            onChange={(event) => setTokenName(event.target.value)}
                            placeholder={t("ui.pages.settings.security.token_name", "Token name")}
                            maxLength={100}
                            required
                            className="border border-slate-300 px-3 py-2 text-sm"
                        />
                        <button type="submit" disabled={tokenProcessing || newToken !== null} className="px-4 py-2 text-xs font-semibold bg-[#2c1f6d] text-white disabled:opacity-50">
                            {t("ui.pages.settings.security.create_token", "Create token")}</button>
                    </form>
                    {tokenError && <p role="alert" className="text-sm text-red-700">{tokenError}</p>}
                    {tokens.length === 0 ? <p className="text-sm text-slate-500">{t("ui.pages.settings.security.no_api_tokens_yet", "No API tokens yet.")}</p> : (
                        <ul className="divide-y divide-slate-200">
                            {tokens.map((token) => (
                                <li key={token.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                                    <div>
                                        <p className="text-sm font-semibold">{token.name}</p>
                                        <p className="text-xs text-slate-500">
                                            {t("ui.pages.settings.security.expires", "Expires:")}{token.expires_at ? new Date(token.expires_at).toLocaleDateString() : t("ui.pages.admin.invites.never", "Never")}
                                            {' · '}{t("ui.pages.settings.security.last_used", "Last used:")}{token.last_used_at ? new Date(token.last_used_at).toLocaleDateString() : t("ui.pages.admin.invites.never", "Never")}
                                        </p>
                                    </div>
                                    <button type="button" disabled={tokenProcessing} onClick={() => revokeToken(token.id)} className="text-sm text-red-700 underline disabled:opacity-50">
                                        {t("ui.pages.admin.invites.revoke", "Revoke")}</button>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>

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
                        <h2 className="text-base font-bold text-[#192036]">{t("ui.pages.settings.security.mailing_list_and_gdpr_consent", "Mailing List & GDPR Consent")}</h2>
                        <span
                            className={`px-2.5 py-0.5 text-xs font-semibold rounded-full ${
                                marketingOptIn
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-slate-100 text-slate-600 border border-slate-200'
                            }`}
                        >
                            {marketingOptIn ? t("ui.pages.settings.security.subscribed", "Subscribed") : t("ui.pages.settings.security.not_subscribed", "Not subscribed")}
                        </span>
                    </div>
                    <p className="text-sm text-slate-600 leading-relaxed">
                        {marketingConsentText ||
                            'Receive occasional email updates about new citizen science projects, research findings, and community news. You can withdraw your consent at any time.'}
                    </p>
                    {marketingOptIn && marketingOptInAt && (
                        <p className="text-xs text-slate-500">
                            {t("ui.pages.settings.security.consent_recorded_on", "Consent recorded on")}<span className="font-mono">{marketingOptInAt}</span>.
                        </p>
                    )}
                    {!marketingOptIn && marketingUnsubscribedAt && (
                        <p className="text-xs text-slate-500">
                            {t("ui.pages.settings.security.consent_withdrawn_on", "Consent withdrawn on")}<span className="font-mono">{marketingUnsubscribedAt}</span>.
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
                            {marketingOptIn ? t("ui.pages.settings.security.withdraw_consent_unsubscribe", "Withdraw Consent & Unsubscribe") : t("ui.pages.settings.security.opt_in_to_mailing_list", "Opt In to Mailing List")}
                        </button>
                    </div>
                </div>

                {/* Connected Social Login */}
                <div className="p-6 bg-white border border-slate-200 shadow-xs space-y-2">
                    <h2 className="text-base font-bold text-[#192036]">{t("ui.pages.settings.security.connected_social_sign_in", "Connected Social Sign-In")}</h2>
                    <p className="text-sm text-slate-600">
                        {oauthProvider ? (
                            <>
                                {t("ui.pages.settings.security.signed_in_via", "Signed in via")}{' '}
                                <strong className="capitalize text-[#2c1f6d]">{oauthProvider}</strong>.
                            </>
                        ) : (
                            t("ui.pages.settings.security.no_social_provider_linked_yet_you_can_sign", "No social provider linked yet. You can sign in with GitHub or Google using the same email address to link your account automatically.")
                        )}
                    </p>
                </div>
            </div>
        </AppLayout>
    );
}
