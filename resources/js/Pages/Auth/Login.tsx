import React from 'react';
import { Link, useForm } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import SocialLoginButtons from './SocialLoginButtons';

export default function Login() {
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
        <AppLayout>
            <div className="max-w-md mx-auto mt-10 p-6 rounded-xl bg-[var(--theme-surface)] border border-current/10 space-y-6">
                <h1 className="text-2xl font-bold">Sign in</h1>
                <form onSubmit={submit} className="space-y-4">
                    <div>
                        <label className="block text-sm font-medium mb-1">Email</label>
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
                        <label className="block text-sm font-medium mb-1">Password</label>
                        <input
                            type="password"
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-current/20 bg-transparent"
                            required
                        />
                        {errors.password && <p className="text-sm text-red-600 mt-1">{errors.password}</p>}
                        <div className="mt-1.5 text-right">
                            <Link href="/forgot-password" className="text-xs font-medium text-[var(--theme-accent)] hover:underline">
                                Forgot your password?
                            </Link>
                        </div>
                    </div>
                    <button
                        type="submit"
                        disabled={processing}
                        className="w-full py-2.5 rounded-lg font-medium text-white bg-[var(--theme-accent)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    >
                        {processing ? 'Signing in…' : 'Sign in'}
                    </button>
                </form>
                <SocialLoginButtons mode="signin" />
                <p className="text-sm text-center opacity-75">
                    Need an account?{' '}
                    <Link href="/register" className="text-[var(--theme-accent)] hover:underline">
                        Register
                    </Link>
                </p>
            </div>
        </AppLayout>
    );
}
