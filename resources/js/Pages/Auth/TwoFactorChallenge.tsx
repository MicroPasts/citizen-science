import React, { useState } from 'react';
import { useForm, Link } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';

export default function TwoFactorChallenge() {
    const [useRecovery, setUseRecovery] = useState(false);
    const { data, setData, post, processing, errors } = useForm({
        code: '',
        recovery_code: '',
    });

    const handleSubmit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/two-factor-challenge');
    };

    return (
        <AppLayout>
            <div className="max-w-md mx-auto py-8">
                <div className="p-7 bg-white border border-slate-200 shadow-xs space-y-6">
                    <div>
                        <p className="text-xs font-bold uppercase tracking-widest text-[#2c1f6d]">
                            Multi-Factor Authentication
                        </p>
                        <h1 className="text-2xl font-bold tracking-tight text-[#192036] mt-1">
                            Verify Your Identity
                        </h1>
                        <p className="text-sm text-slate-600 mt-1">
                            {useRecovery
                                ? 'Enter one of your single-use emergency recovery codes.'
                                : 'Enter the 6-digit code from your authenticator app (Google Authenticator, 1Password, Authy, etc.).'}
                        </p>
                    </div>

                    <form onSubmit={handleSubmit} className="space-y-4">
                        {!useRecovery ? (
                            <div>
                                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                                    Authenticator Code
                                </label>
                                <input
                                    type="text"
                                    inputMode="numeric"
                                    autoComplete="one-time-code"
                                    maxLength={6}
                                    value={data.code}
                                    onChange={(e) => setData('code', e.target.value.replace(/\D/g, ''))}
                                    placeholder="000000"
                                    className="w-full px-3.5 py-2.5 border border-slate-300 bg-white text-center font-mono text-xl tracking-[0.35em] focus:outline-none focus:border-[#2c1f6d]"
                                    required
                                />
                            </div>
                        ) : (
                            <div>
                                <label className="block text-xs font-semibold uppercase tracking-wider text-slate-600 mb-1.5">
                                    Recovery Code
                                </label>
                                <input
                                    type="text"
                                    value={data.recovery_code}
                                    onChange={(e) => setData('recovery_code', e.target.value)}
                                    placeholder="XXXXX-XXXXX"
                                    className="w-full px-3.5 py-2.5 border border-slate-300 bg-white font-mono text-sm uppercase tracking-wider focus:outline-none focus:border-[#2c1f6d]"
                                    required
                                />
                            </div>
                        )}

                        {errors.code && (
                            <p className="text-xs font-medium text-red-600">{errors.code}</p>
                        )}

                        <button
                            type="submit"
                            disabled={processing}
                            className="w-full px-5 py-2.5 text-xs uppercase tracking-wider font-semibold bg-[#2c1f6d] text-white border border-[#2c1f6d] hover:bg-[#192036] disabled:opacity-50 cursor-pointer transition"
                        >
                            {processing ? 'Verifying…' : 'Verify & Sign In'}
                        </button>
                    </form>

                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                        <button
                            type="button"
                            onClick={() => {
                                setUseRecovery((v) => !v);
                                setData({ code: '', recovery_code: '' });
                            }}
                            className="font-semibold text-[#2c1f6d] hover:underline cursor-pointer"
                        >
                            {useRecovery ? 'Use authenticator app code' : 'Use a recovery code'}
                        </button>
                        <Link href="/login" className="text-slate-500 hover:underline">
                            Back to sign in
                        </Link>
                    </div>
                </div>
            </div>
        </AppLayout>
    );
}
