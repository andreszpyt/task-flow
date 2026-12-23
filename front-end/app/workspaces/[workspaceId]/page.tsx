'use client';

import {
    DndContext,
    DragEndEvent,
    DragOverlay,
    DragStartEvent,
    PointerSensor,
    closestCorners,
    useDroppable,
    useSensor,
    useSensors,
} from '@dnd-kit/core';
import {
    SortableContext,
    useSortable,
    verticalListSortingStrategy,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { FormEvent, Suspense, useEffect, useState } from 'react';
import { ApiError, apiFetch, clearToken, getToken } from '../../../lib/api';
import { applyCardMoveToBoard, computeCardMove } from '../../../lib/kanban';
import { Card, Column, Priority, WorkspaceBoard } from '../../../lib/types';

type BoardResponse = {
    workspace: WorkspaceBoard;
};

type MoveCardPayload = {
    cardId: string;
    columnId: string;
    position: number;
};

const priorityStyles: Record<Priority, string> = {
    LOW: 'bg-zinc-800 text-zinc-300',
    MEDIUM: 'bg-blue-950 text-blue-300',
    HIGH: 'bg-amber-950 text-amber-300',
    URGENT: 'bg-red-950 text-red-300',
};

function CardBody({ card }: { card: Card }) {
    return (
        <>
            <h3 className="text-sm font-medium text-zinc-100">{card.title}</h3>
            <div className="mt-2 flex items-center justify-between text-xs">
        <span
            className={`rounded px-1.5 py-0.5 font-medium ${priorityStyles[card.priority]}`}
        >
          {card.priority}
        </span>
                {card.estimateHours !== null && (
                    <span className="text-zinc-500">{card.estimateHours}h</span>
                )}
            </div>
            {card.subtasks.length > 0 && (
                <ul className="mt-2 list-disc space-y-1 pl-4 text-xs text-zinc-400">
                    {card.subtasks.map((subtask) => (
                        <li
                            key={subtask.id}
                            className={subtask.completed ? 'line-through opacity-60' : ''}
                        >
                            {subtask.title}
                        </li>
                    ))}
                </ul>
            )}
        </>
    );
}

type SortableCardProps = {
    card: Card;
    analyzingCardId: string | null;
    onAnalyze: (cardId: string) => void;
};

function SortableCard({ card, analyzingCardId, onAnalyze }: SortableCardProps) {
    const {
        attributes,
        listeners,
        setNodeRef,
        transform,
        transition,
        isDragging,
    } = useSortable({ id: card.id });

    const style = {
        transform: CSS.Transform.toString(transform),
        transition,
    };

    return (
        <article
            ref={setNodeRef}
            style={style}
            {...attributes}
            {...listeners}
            className={`cursor-grab touch-none rounded-lg border border-zinc-800 bg-zinc-950 p-3 active:cursor-grabbing ${
                isDragging ? 'opacity-40' : ''
            }`}
        >
            <CardBody card={card} />
            <button
                type="button"
                // Evita que o clique no botão inicie o arraste do card
                onPointerDown={(event) => event.stopPropagation()}
                onClick={() => onAnalyze(card.id)}
                disabled={analyzingCardId !== null}
                className="mt-3 w-full cursor-pointer rounded-md border border-zinc-800 px-2 py-1 text-xs font-medium text-indigo-300 hover:border-indigo-500 disabled:cursor-not-allowed disabled:opacity-50"
            >
                {analyzingCardId === card.id ? 'Analisando...' : '✨ Analisar com IA'}
            </button>
        </article>
    );
}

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

type KanbanColumnProps = {
    column: Column;
    isCreatingCard: boolean;
    onCreateCard: (columnId: string, title: string) => Promise<unknown>;
    analyzingCardId: string | null;
    onAnalyzeCard: (cardId: string) => void;
};

function KanbanColumn({
                          column,
                          isCreatingCard,
                          onCreateCard,
                          analyzingCardId,
                          onAnalyzeCard,
                      }: KanbanColumnProps) {
    const { setNodeRef, isOver } = useDroppable({ id: column.id });

    return (
        <section
            ref={setNodeRef}
            className={`w-72 shrink-0 rounded-xl border bg-zinc-900/70 p-3 transition-colors ${
                isOver ? 'border-indigo-500' : 'border-zinc-800'
            }`}
        >
            <div className="mb-3 flex items-center justify-between px-1">
                <h2 className="text-sm font-semibold text-zinc-200">{column.name}</h2>
                <span className="rounded bg-zinc-800 px-2 py-0.5 text-xs text-zinc-400">
          {column.cards.length}
        </span>
            </div>

            <SortableContext
                items={column.cards.map((card) => card.id)}
                strategy={verticalListSortingStrategy}
            >
                <div className="min-h-12 space-y-2">
                    {column.cards.map((card) => (
                        <SortableCard
                            key={card.id}
                            card={card}
                            analyzingCardId={analyzingCardId}
                            onAnalyze={onAnalyzeCard}
                        />
                    ))}
                </div>
            </SortableContext>

            <AddCardForm
                columnId={column.id}
                isPending={isCreatingCard}
                onCreate={onCreateCard}
            />
        </section>
    );
}

function BoardLoading() {
    return (
        <main className="flex min-h-screen items-center justify-center bg-zinc-950 text-sm text-zinc-400">
            Carregando...
        </main>
    );
}

// useParams() só existe em runtime, então precisa ficar dentro de um Suspense
export default function WorkspaceBoardPage() {
    return (
        <Suspense fallback={<BoardLoading />}>
            <WorkspaceBoardContent />
        </Suspense>
    );
}

function WorkspaceBoardContent() {
    const params = useParams<{ workspaceId: string }>();
    const workspaceId = params.workspaceId;

    const router = useRouter();
    const queryClient = useQueryClient();

    const [hasToken, setHasToken] = useState(false);
    const [columnName, setColumnName] = useState('');
    const [activeCard, setActiveCard] = useState<Card | null>(null);
    const [wsStatus, setWsStatus] = useState<'connecting' | 'connected' | 'disconnected'>('connecting');

    const sensors = useSensors(
        useSensor(PointerSensor, {
            activationConstraint: {
                distance: 5,
            },
        }),
    );

    useEffect(() => {
        const token = getToken();
        if (!token) {
            router.replace('/login');
            return;
        }
        setHasToken(true);
    }, [router]);

    useEffect(() => {
        if (!hasToken || !workspaceId) return;

        const token = getToken();
        if (!token) return;

        const apiUrl =
            process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3333';

        const wsBaseUrl = apiUrl.replace(/^http/, 'ws');

        const wsUrl = `${wsBaseUrl}/ws/workspaces/${workspaceId}?token=${encodeURIComponent(token)}`;

        const socket = new WebSocket(wsUrl);

        setWsStatus('connecting');

        socket.onopen = () => {
            console.log('WebSocket conectado!');
            setWsStatus('connected');
            // Recupera mudanças salvas entre o carregamento do board e a conexão
            queryClient.invalidateQueries({
                queryKey: ['workspace', workspaceId],
            });
        };

        socket.onmessage = (event) => {
            console.log('Evento recebido:', event.data);

            queryClient.invalidateQueries({
                queryKey: ['workspace', workspaceId],
            });
        };

        socket.onerror = (error) => {
            console.error('Erro no WebSocket:', error);
            setWsStatus('disconnected');
        };

        socket.onclose = () => {
            console.log('WebSocket desconectado!');
            setWsStatus('disconnected');
        };

        return () => {
            socket.close();
        };
    }, [hasToken, workspaceId, queryClient]);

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

    const moveCard = useMutation({
        // Offline, o padrão ('online') pausa a mutation em vez de falhar, e o rollback não rodaria
        networkMode: 'always',
        mutationFn: ({ cardId, columnId, position }: MoveCardPayload) =>
            apiFetch(`/cards/${cardId}/move`, {
                method: 'PATCH',
                body: JSON.stringify({ columnId, position }),
                // Conclui o envio mesmo se a página for recarregada ou fechada logo após o drop
                keepalive: true,
            }),
        onMutate: async (move) => {
            await queryClient.cancelQueries({ queryKey: ['workspace', workspaceId] });

            const previousData = queryClient.getQueryData<BoardResponse>([
                'workspace',
                workspaceId,
            ]);

            if (previousData) {
                queryClient.setQueryData<BoardResponse>(['workspace', workspaceId], {
                    workspace: applyCardMoveToBoard(previousData.workspace, move),
                });
            }

            return { previousData };
        },
        onError: (_error, _variables, context) => {
            if (context?.previousData) {
                queryClient.setQueryData(
                    ['workspace', workspaceId],
                    context.previousData,
                );
            }
        },
        onSettled: () => {
            queryClient.invalidateQueries({ queryKey: ['workspace', workspaceId] });
        },
    });

    const analyzeCard = useMutation({
        mutationFn: (cardId: string) =>
            apiFetch(`/cards/${cardId}/analyze`, {
                method: 'POST',
            }),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['workspace', workspaceId] });
        },
    });

    // Só limpa o erro: resetar durante a análise faria o card perder o "Analisando..."
    function clearAnalyzeError() {
        if (analyzeCard.isError) analyzeCard.reset();
    }

    function handleCreateColumn(event: FormEvent<HTMLFormElement>) {
        event.preventDefault();
        const trimmed = columnName.trim();
        if (!trimmed) return;
        createCard.reset();
        moveCard.reset();
        clearAnalyzeError();
        createColumn.mutate(trimmed);
    }

    async function handleCreateCard(columnId: string, title: string) {
        createColumn.reset();
        moveCard.reset();
        clearAnalyzeError();
        return createCard.mutateAsync({ columnId, title });
    }

    function handleDragStart(event: DragStartEvent) {
        const activeId = String(event.active.id);
        const found = workspace?.columns
            .flatMap((col) => col.cards)
            .find((card) => card.id === activeId);

        setActiveCard(found ?? null);
    }

    function handleAnalyzeCard(cardId: string) {
        createColumn.reset();
        createCard.reset();
        moveCard.reset();
        analyzeCard.mutate(cardId);
    }

    function handleDragEnd(event: DragEndEvent) {
        setActiveCard(null);

        const { active, over } = event;
        if (!over || !workspace) return;

        const move = computeCardMove(
            workspace.columns,
            String(active.id),
            String(over.id),
        );
        if (!move) return;

        createColumn.reset();
        createCard.reset();
        clearAnalyzeError();
        moveCard.mutate({
            cardId: move.cardId,
            columnId: move.targetColumnId,
            position: move.position,
        });
    }

    if (!hasToken) {
        return <BoardLoading />;
    }

    const workspace = boardQuery.data?.workspace;
    const actionError =
        createColumn.error ?? createCard.error ?? moveCard.error ?? analyzeCard.error;
    const analyzingCardId = analyzeCard.isPending
        ? (analyzeCard.variables ?? null)
        : null;

    return (
        <main className="flex min-h-screen flex-col bg-zinc-950 text-zinc-100">
            <header className="flex flex-wrap items-center justify-between gap-4 border-b border-zinc-800 px-6 py-4">
                <div className="flex items-center gap-4">
                    <Link href="/" className="text-sm text-zinc-400 hover:text-zinc-200">
                        ← Workspaces
                    </Link>
                    <h1 className="text-xl font-semibold">
                        {workspace?.name ?? 'Carregando quadro...'}
                    </h1>
                </div>

                <span
                    className={`rounded-full px-2 py-0.5 text-xs ${
                        wsStatus === 'connected'
                            ? 'bg-emerald-950 text-emerald-300'
                            : 'bg-zinc-800 text-zinc-400'
                    }`}
                >
                    {wsStatus === 'connected' ? '● Ao vivo' : '○ Offline'}
                </span>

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
                        Nenhuma coluna ainda. Crie &quot;To Do&quot;, &quot;Doing&quot; e &quot;Done&quot; no topo.
                    </p>
                )}

                {workspace && workspace.columns.length > 0 && (
                    <DndContext
                        id="taskflow-board"
                        sensors={sensors}
                        collisionDetection={closestCorners}
                        onDragStart={handleDragStart}
                        onDragEnd={handleDragEnd}
                        onDragCancel={() => setActiveCard(null)}
                    >
                        <div className="flex items-start gap-4">
                            {workspace.columns.map((column) => (
                                <KanbanColumn
                                    key={column.id}
                                    column={column}
                                    isCreatingCard={createCard.isPending}
                                    onCreateCard={handleCreateCard}
                                    analyzingCardId={analyzingCardId}
                                    onAnalyzeCard={handleAnalyzeCard}
                                />
                            ))}
                        </div>

                        <DragOverlay>
                            {activeCard && (
                                <article className="w-64 rotate-2 cursor-grabbing rounded-lg border border-indigo-500 bg-zinc-950 p-3 shadow-xl">
                                    <CardBody card={activeCard} />
                                </article>
                            )}
                        </DragOverlay>
                    </DndContext>
                )}
            </div>
        </main>
    );
}