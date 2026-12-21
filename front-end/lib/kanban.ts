import { Card, Column, WorkspaceBoard } from './types';

export type CardMoveResult = {
    cardId: string;
    sourceColumnId: string;
    targetColumnId: string;
    position: number;
};

const POSITION_STEP = 1000;

export function computeCardMove(
    columns: Column[],
    activeCardId: string,
    overId: string,
): CardMoveResult | null {
    if (activeCardId === overId) return null;

    let sourceColumn: Column | undefined;
    let activeCard: Card | undefined;

    for (const col of columns) {
        const found = col.cards.find((card) => card.id === activeCardId);
        if (found) {
            sourceColumn = col;
            activeCard = found;
            break;
        }
    }

    if (!sourceColumn || !activeCard) return null;

    // Caso 1: soltou em cima da coluna (ex.: coluna vazia ou espaço abaixo dos cards)
    const overAsColumn = columns.find((col) => col.id === overId);

    if (overAsColumn) {
        if (
            overAsColumn.id === sourceColumn.id &&
            sourceColumn.cards[sourceColumn.cards.length - 1]?.id === activeCardId
        ) {
            return null;
        }

        const remaining = overAsColumn.cards.filter((c) => c.id !== activeCardId);
        const lastCard = remaining[remaining.length - 1];
        const position = lastCard ? lastCard.position + POSITION_STEP : POSITION_STEP;

        return {
            cardId: activeCardId,
            sourceColumnId: sourceColumn.id,
            targetColumnId: overAsColumn.id,
            position,
        };
    }

    // Caso 2: soltou em cima de outro card
    let targetColumn: Column | undefined;
    let overIndex = -1;

    for (const col of columns) {
        const idx = col.cards.findIndex((card) => card.id === overId);
        if (idx !== -1) {
            targetColumn = col;
            overIndex = idx;
            break;
        }
    }

    if (!targetColumn || overIndex === -1) return null;

    const remaining = targetColumn.cards.filter((c) => c.id !== activeCardId);
    const prev = remaining[overIndex - 1];
    const next = remaining[overIndex];

    let position: number;
    if (!prev && !next) {
        position = POSITION_STEP;
    } else if (!prev && next) {
        position = next.position - POSITION_STEP;
    } else if (prev && !next) {
        position = prev.position + POSITION_STEP;
    } else {
        position = (prev.position + next.position) / 2;
    }

    return {
        cardId: activeCardId,
        sourceColumnId: sourceColumn.id,
        targetColumnId: targetColumn.id,
        position,
    };
}

export function applyCardMoveToBoard(
    board: WorkspaceBoard,
    move: { cardId: string; columnId: string; position: number },
): WorkspaceBoard {
    let movingCard: Card | undefined;

    for (const col of board.columns) {
        const found = col.cards.find((card) => card.id === move.cardId);
        if (found) {
            movingCard = found;
            break;
        }
    }

    const targetExists = board.columns.some((col) => col.id === move.columnId);
    if (!movingCard || !targetExists) return board;

    const updatedCard: Card = {
        ...movingCard,
        columnId: move.columnId,
        position: move.position,
    };

    const nextColumns = board.columns.map((col) => {
        const withoutCard = col.cards.filter((card) => card.id !== move.cardId);

        if (col.id !== move.columnId) {
            return withoutCard.length === col.cards.length
                ? col
                : { ...col, cards: withoutCard };
        }

        const nextCards = [...withoutCard, updatedCard].sort(
            (a, b) => a.position - b.position,
        );

        return { ...col, cards: nextCards };
    });

    return {
        ...board,
        columns: nextColumns,
    };
}
