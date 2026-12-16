import React from 'react';
import { Link, useForm } from '@inertiajs/react';
import AppLayout from '../../Layouts/AppLayout';
import SocialLoginButtons from './SocialLoginButtons';

export default function Register() {
    const { data, setData, post, processing, errors } = useForm({
        name: '',
        email: '',
        password: '',
        password_confirmation: '',
    });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();
        post('/register');
    };

    return (
        <AppLayout>
            <div className="max-w-md mx-auto mt-10 p-6 rounded-xl bg-[var(--theme-surface)] border border-current/10 space-y-6">
                <h1 className="text-2xl font-bold">Create an account</h1>
                <form onSubmit={submit} className="space-y-4">
                    <div>
                        <label htmlFor="name" className="block text-sm font-medium mb-1">Name</label>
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
                        <label htmlFor="email" className="block text-sm font-medium mb-1">Email</label>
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
                        <label htmlFor="password" className="block text-sm font-medium mb-1">Password</label>
                        <input
                            id="password"
                            name="password"
                            type="password"
                            value={data.password}
                            onChange={(e) => setData('password', e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-current/20 bg-transparent"
                            required
                        />
                        {errors.password && <p className="text-sm text-red-600 mt-1">{errors.password}</p>}
                    </div>
                    <div>
                        <label htmlFor="password_confirmation" className="block text-sm font-medium mb-1">Confirm Password</label>
                        <input
                            id="password_confirmation"
                            name="password_confirmation"
                            type="password"
                            value={data.password_confirmation}
                            onChange={(e) => setData('password_confirmation', e.target.value)}
                            className="w-full px-3 py-2 rounded-lg border border-current/20 bg-transparent"
                            required
                        />
                    </div>
                    <button
                        type="submit"
                        disabled={processing}
                        className="w-full py-2.5 rounded-lg font-medium text-white bg-[var(--theme-accent)] hover:opacity-90 disabled:opacity-50 cursor-pointer"
                    >
                        {processing ? 'Creating account…' : 'Create account'}
                    </button>
                </form>
                <SocialLoginButtons mode="signup" />
                <p className="text-sm text-center opacity-75">
                    Already have an account?{' '}
                    <Link href="/login" className="text-[var(--theme-accent)] hover:underline">
                        Sign in
                    </Link>
                </p>
            </div>
        </AppLayout>
    );
}
