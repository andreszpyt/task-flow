import { Priority } from '@prisma/client';
import { prisma } from '../../lib/prisma';
import type { AiCardSuggestion } from '../ai/ai.schema';

export class CardRepository {
    async findByIdWithColumn(id: string) {
        return prisma.card.findUnique({
            where: { id },
            include: {
                column: {
                    select: {
                        id: true,
                        workspaceId: true,
                    },
                },
            },
        });
    }

    async applyAiSuggestion(id: string, suggestion: AiCardSuggestion) {
        return prisma.card.update({
            where: { id },
            data: {
                priority: suggestion.priority,
                estimateHours: suggestion.estimateHours,
                subtasks: {
                    deleteMany: {},
                    create: suggestion.subtasks.map((title) => ({ title })),
                },
            },
            include: { subtasks: true },
        });
    }

    async findLastPosition(columnId: string) {
        const last = await prisma.card.findFirst({
            where: { columnId },
            orderBy: { position: 'desc' },
            select: { position: true },
        });
        return last?.position ?? 0;
    }

    async create(data: {
        title: string;
        description?: string | null;
        priority?: Priority;
        estimateHours?: number | null;
        columnId: string;
        position: number;
    }) {
        return prisma.card.create({
            data,
            include: { subtasks: true },
        });
    }

    async update(
        id: string,
        data: {
            title?: string;
            description?: string | null;
            priority?: Priority;
            estimateHours?: number | null;
        },
    ) {
        return prisma.card.update({
            where: { id },
            data,
            include: { subtasks: true },
        });
    }

    async move(id: string, columnId: string, position: number) {
        return prisma.card.update({
            where: { id },
            data: { columnId, position },
            include: { subtasks: true },
        });
    }

    async delete(id: string) {
        return prisma.card.delete({ where: { id } });
    }
}