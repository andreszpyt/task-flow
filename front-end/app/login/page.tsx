'use client';

import { useRouter } from 'next/navigation';
import { FormEvent, useState } from 'react';
import { ApiError, apiFetch, setToken } from '../../lib/api';

type AuthResponse = {
    user: {
        id: string;
        name: string;
        email: string;
    };
    token: string;
};

export default function LoginPage() {
    const router = useRouter();
    const [mode, setMode] = useState<'login' | 'register'>('login');
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setError(null);
        setLoading(true);

        try {
            const path = mode === 'login' ? '/auth/login' : '/auth/register';
            const payload =
                mode === 'login' ? { email, password } : { name, email, password };

            const data = await apiFetch<AuthResponse>(path, {
                method: 'POST',
                body: JSON.stringify(payload),
            });

            setToken(data.token);
            router.push('/');
        } catch (err) {
            if (err instanceof ApiError) {
                setError(err.message);
            } else {
                setError('Não foi possível conectar ao servidor');
            }
        } finally {
            setLoading(false);
        }
    }

    function toggleMode() {
        setMode((prev) => (prev === 'login' ? 'register' : 'login'));
        setError(null);
    }

    return (
        <main className="flex min-h-screen items-center justify-center bg-zinc-950 p-4 text-zinc-100">
            <div className="w-full max-w-sm rounded-xl border border-zinc-800 bg-zinc-900 p-6">
                <h1 className="text-xl font-semibold">TaskFlow</h1>
                <p className="mt-1 text-sm text-zinc-400">
                    {mode === 'login'
                        ? 'Entre na sua conta para acessar seus quadros.'
                        : 'Crie sua conta para começar.'}
                </p>

                <form onSubmit={handleSubmit} className="mt-6 space-y-4">
                    {mode === 'register' && (
                        <div>
                            <label className="mb-1 block text-sm text-zinc-300" htmlFor="name">
                                Nome
                            </label>
                            <input
                                id="name"
                                type="text"
                                required
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                            />
                        </div>
                    )}

                    <div>
                        <label className="mb-1 block text-sm text-zinc-300" htmlFor="email">
                            E-mail
                        </label>
                        <input
                            id="email"
                            type="email"
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                        />
                    </div>

                    <div>
                        <label className="mb-1 block text-sm text-zinc-300" htmlFor="password">
                            Senha
                        </label>
                        <input
                            id="password"
                            type="password"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full rounded-md border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm outline-none focus:border-indigo-500"
                        />
                    </div>

                    {error && (
                        <p className="rounded-md border border-red-900 bg-red-950/60 px-3 py-2 text-sm text-red-300">
                            {error}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full rounded-md bg-indigo-600 py-2 text-sm font-medium text-white transition hover:bg-indigo-500 disabled:opacity-50"
                    >
                        {loading
                            ? 'Enviando...'
                            : mode === 'login'
                                ? 'Entrar'
                                : 'Criar conta'}
                    </button>
                </form>

                <button
                    type="button"
                    onClick={toggleMode}
                    className="mt-4 w-full text-center text-sm text-zinc-400 hover:text-zinc-200"
                >
                    {mode === 'login'
                        ? 'Não tem conta? Criar agora'
                        : 'Já tem conta? Fazer login'}
                </button>
            </div>
        </main>
    );
}