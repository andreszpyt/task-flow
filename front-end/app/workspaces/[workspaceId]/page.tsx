'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { ApiError, apiFetch, clearToken, getToken } from '../../../lib/api';
import { Priority, WorkspaceBoard } from '../../../lib/types';

type BoardResponse = {
    workspace: WorkspaceBoard;
};

const priorityStyles: Record<Priority, string> = {
    LOW: 'bg-zinc-800 text-zinc-300',
    MEDIUM: 'bg-blue-950 text-blue-300',
    HIGH: 'bg-amber-950 text-amber-300',
    URGENT: 'bg-red-950 text-red-300',
};

type AddCardFormProps = {
    columnId: string;
    isPending: boolean;
    onCreate: (columnId: string, title: string) => Promise<unknown>;
};

function AddCardForm({ columnId, isPending, onCreate }: AddCardFormProps) {
    const [title, setTitle] = useState('');

    async function handleSubmit(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const trimmed = title.trim();
        if (!trimmed) return;

        try {
            await onCreate(columnId, trimmed);
            setTitle('');
        } catch {
            // erro exibido no banner do quadro
        }
    }

    return (
        <form onSubmit={handleSubmit} className="mt-3 flex gap-2">
            <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Novo card..."
                className="min-w-0 flex-1 rounded-md border border-zinc-700 bg-zinc-950 px-2.5 py-1.5 text-sm outline-none focus:border-indigo-500"
            />
            <button
                type="submit"
                disabled={isPending}
                className="rounded-md bg-zinc-800 px-3 py-1.5 text-sm font-medium text-zinc-100 hover:bg-zinc-700 disabled:opacity-50"
            >
                +
            </button>
        </form>
    );
}

export default function WorkspaceBoardPage() {
    const params = useParams<{ workspaceId: string }>();
    const workspaceId = params.workspaceId;

    const router = useRouter();
    const queryClient = useQueryClient();

    const [hasToken, setHasToken] = useState(false);
    const [columnName, setColumnName] = useState('');

    useEffect(() => {
        const token = getToken();
        if (!token) {
            router.replace('/login');
            return;
        }
        setHasToken(true);
    }, [router]);

    const boardQuery = useQuery({
        queryKey: ['workspace', workspaceId],
        queryFn: () => apiFetch<BoardResponse>(`/workspaces/${workspaceId}`),
        enabled: hasToken && Boolean(workspaceId),
    });

    useEffect(() => {
        if (
            boardQuery.error instanceof ApiError &&
            boardQuery.error.status === 401
        ) {
            clearToken();
            queryClient.clear();
            router.replace('/login');
        }
    }, [boardQuery.error, queryClient, router]);

    const createColumn = useMutation({
        mutationFn: (name: string) =>
            apiFetch(`/workspaces/${workspaceId}/columns`, {
                method: 'POST',
                body: JSON.stringify({ name }),
            }),
        onSuccess: () => {
            setColumnName('');
            queryClient.invalidateQueries({ queryKey: ['workspace', workspaceId] });
        },
    });

    const createCard = useMutation({
        mutationFn: ({ columnId, title }: { columnId: string; title: string }) =>
            apiFetch(`/columns/${columnId}/cards`, {
                method: 'POST',
                body: JSON.stringify({ title }),
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['workspace', workspaceId] });
        },
    });

    function handleCreateColumn(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const trimmed = columnName.trim();
        if (!trimmed) return;
        createCard.reset();
        createColumn.mutate(trimmed);
    }

    async function handleCreateCard(columnId: string, title: string) {
        createColumn.reset();
        return createCard.mutateAsync({ columnId, title });
    }

    if (!hasToken) {
        return (
            <main className="flex min-h-screen items-center justify-center bg-zinc-950 text-sm text-zinc-400">
                Carregando...
            </main>
        );
    }

    const workspace = boardQuery.data?.workspace;
    const actionError = createColumn.error ?? createCard.error;

    return (
        <main className="flex min-h-screen flex-col bg-zinc-950 text-zinc-100">
            <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 px-6 py-4">
                <div className="flex items-center gap-4">
                    <Link
                        href="/"
                        className="text-sm text-zinc-400 hover:text-zinc-200"
                    >
                        ← Workspaces
                    </Link>
                    <h1 className="text-xl font-semibold">
                        {workspace?.name ?? 'Carregando quadro...'}
                    </h1>
                </div>

                <form onSubmit={handleCreateColumn} className="flex gap-2">
                    <input
                        type="text"
                        value={columnName}
                        onChange={(e) => setColumnName(e.target.value)}
                        placeholder="Nova coluna (ex: To Do)"
                        className="w-52 rounded-md border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-sm outline-none focus:border-indigo-500"
                    />
                    <button
                        type="submit"
                        disabled={createColumn.isPending}
                        className="rounded-md bg-indigo-600 px-3 py-1.5 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
                    >
                        {createColumn.isPending ? 'Criando...' : '+ Coluna'}
                    </button>
                </form>
            </header>

            <div className="flex-1 overflow-x-auto p-6">
                {actionError && (
                    <p className="mb-4 rounded-md border border-red-900 bg-red-950/60 px-3 py-2 text-sm text-red-300">
                        {actionError instanceof ApiError
                            ? actionError.message
                            : 'Erro ao salvar alteração'}
                    </p>
                )}

                {boardQuery.isLoading && (
                    <p className="text-sm text-zinc-400">Buscando quadro...</p>
                )}

                {boardQuery.isError && (
                    <p className="rounded-md border border-red-900 bg-red-950/60 px-3 py-2 text-sm text-red-300">
                        {boardQuery.error instanceof ApiError
                            ? boardQuery.error.message
                            : 'Não foi possível carregar o quadro'}
                    </p>
                )}

                {workspace && workspace.columns.length === 0 && (
                    <p className="rounded-lg border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-400">
                        Nenhuma coluna ainda. Crie "To Do", "Doing" e "Done" no topo.
                    </p>
                )}

                {workspace && workspace.columns.length > 0 && (
                    <div className="flex items-start gap-4">
                        {workspace.columns.map((column) => (
                            <section
                                key={column.id}
                                className="w-72 shrink-0 rounded-xl border border-zinc-800 bg-zinc-900/70 p-3"
                            >
                                <div className="mb-3 flex items-center justify-between px-1">
                                    <h2 className="text-sm font-semibold text-zinc-200">
                                        {column.name}
                                    </h2>
                                    <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-400">
                    {column.cards.length}
                  </span>
                                </div>

                                <div className="space-y-2">
                                    {column.cards.map((card) => (
                                        <article
                                            key={card.id}
                                            className="rounded-lg border border-zinc-800 bg-zinc-950 p-3"
                                        >
                                            <h3 className="text-sm font-medium text-zinc-100">
                                                {card.title}
                                            </h3>
                                            <div className="mt-2 flex items-center justify-between text-xs">
                        <span
                            className={`rounded px-1.5 py-0.5 font-medium ${priorityStyles[card.priority]}`}
                        >
                          {card.priority}
                        </span>
                                                {card.estimateHours !== null && (
                                                    <span className="text-zinc-500">
                            {card.estimateHours}h
                          </span>
                                                )}
                                            </div>
                                        </article>
                                    ))}
                                </div>

                                <AddCardForm
                                    columnId={column.id}
                                    isPending={createCard.isPending}
                                    onCreate={handleCreateCard}
                                />
                            </section>
                        ))}
                    </div>
                )}
            </div>
        </main>
    );
}