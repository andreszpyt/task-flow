'use client';

import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import { ApiError, apiFetch, clearToken, getToken } from '../lib/api';
import { WorkspaceSummary } from '../lib/types';

type WorkspacesResponse = {
  workspaces: WorkspaceSummary[];
};

type CreateWorkspaceResponse = {
  workspace: {
    id: string;
    name: string;
  };
};

export default function WorkspacesPage() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const [hasToken, setHasToken] = useState(false);
  const [name, setName] = useState('');

  useEffect(() => {
    const token = getToken();
    if (!token) {
      router.replace('/login');
      return;
    }
    setHasToken(true);
  }, [router]);

  const workspacesQuery = useQuery({
    queryKey: ['workspaces'],
    queryFn: () => apiFetch<WorkspacesResponse>('/workspaces'),
    enabled: hasToken,
  });

  useEffect(() => {
    if (
        workspacesQuery.error instanceof ApiError &&
        workspacesQuery.error.status === 401
    ) {
      clearToken();
      queryClient.clear();
      router.replace('/login');
    }
  }, [workspacesQuery.error, queryClient, router]);

  const createWorkspace = useMutation({
    mutationFn: (workspaceName: string) =>
        apiFetch<CreateWorkspaceResponse>('/workspaces', {
          method: 'POST',
          body: JSON.stringify({ name: workspaceName }),
        }),
    onSuccess: () => {
      setName('');
      queryClient.invalidateQueries({ queryKey: ['workspaces'] });
    },
  });

  function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) return;
    createWorkspace.mutate(trimmed);
  }

  function handleLogout() {
    clearToken();
    queryClient.clear();
    router.replace('/login');
  }

  if (!hasToken) {
    return (
        <main className="flex min-h-screen items-center justify-center bg-zinc-950 text-sm text-zinc-400">
          Carregando...
        </main>
    );
  }

  const workspaces = workspacesQuery.data?.workspaces ?? [];

  return (
      <main className="min-h-screen bg-zinc-950 px-4 py-10 text-zinc-100">
        <div className="mx-auto max-w-3xl">
          <header className="flex items-center justify-between border-b border-zinc-800 pb-4">
            <div>
              <h1 className="text-2xl font-semibold">Seus Workspaces</h1>
              <p className="text-sm text-zinc-400">
                Escolha um quadro ou crie um novo time.
              </p>
            </div>
            <button
                type="button"
                onClick={handleLogout}
                className="rounded-md border border-zinc-700 px-3 py-1.5 text-sm text-zinc-300 hover:bg-zinc-900"
            >
              Sair
            </button>
          </header>

          <form onSubmit={handleCreate} className="mt-6 flex gap-2">
            <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nome do novo workspace (ex: Engenharia)"
                className="flex-1 rounded-md border border-zinc-700 bg-zinc-900 px-3 py-2 text-sm outline-none focus:border-indigo-500"
            />
            <button
                type="submit"
                disabled={createWorkspace.isPending}
                className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
            >
              {createWorkspace.isPending ? 'Criando...' : 'Criar'}
            </button>
          </form>

          {createWorkspace.error && (
              <p className="mt-3 rounded-md border border-red-900 bg-red-950/60 px-3 py-2 text-sm text-red-300">
                {createWorkspace.error instanceof ApiError
                    ? createWorkspace.error.message
                    : 'Erro ao criar workspace'}
              </p>
          )}

          <section className="mt-8">
            {workspacesQuery.isLoading && (
                <p className="text-sm text-zinc-400">Buscando workspaces...</p>
            )}

            {workspacesQuery.isError && (
                <p className="rounded-md border border-red-900 bg-red-950/60 px-3 py-2 text-sm text-red-300">
                  {workspacesQuery.error instanceof ApiError
                      ? workspacesQuery.error.message
                      : 'Não foi possível carregar os workspaces'}
                </p>
            )}

            {!workspacesQuery.isLoading &&
                !workspacesQuery.isError &&
                workspaces.length === 0 && (
                    <p className="rounded-lg border border-dashed border-zinc-800 p-8 text-center text-sm text-zinc-400">
                      Nenhum workspace ainda. Crie o primeiro acima.
                    </p>
                )}

            <div className="grid gap-3 sm:grid-cols-2">
              {workspaces.map((workspace) => (
                  <Link
                      key={workspace.id}
                      href={`/workspaces/${workspace.id}`}
                      className="rounded-xl border border-zinc-800 bg-zinc-900 p-4 transition hover:border-indigo-500"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="font-medium">{workspace.name}</h2>
                      <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-300">
                    {workspace.role}
                  </span>
                    </div>
                    <p className="mt-2 text-xs text-zinc-500">
                      Abrir quadro →
                    </p>
                  </Link>
              ))}
            </div>
          </section>
        </div>
      </main>
  );
}