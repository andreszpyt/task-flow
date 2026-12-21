import { z } from 'zod';

export const columnIdParamsSchema = z.object({
    columnId: z.string().uuid('Invalid column ID')
});

export const cardIdParamsSchema = z.object({
    cardId: z.string().uuid('Invalid card ID')
});

export const createCardSchema = z.object({
    title: z.string().trim().min(1, 'Title is required').max(120),
    description: z.string().trim().max(2000).nullable().exactOptional(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).exactOptional(),
    estimateHours: z.number().finite().positive().max(1000).nullable().exactOptional()
});

export const updateCardSchema = z.object({
    title: z.string().trim().min(1).max(120).exactOptional(),
    description: z.string().trim().max(2000).nullable().exactOptional(),
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']).exactOptional(),
    estimateHours: z.number().finite().positive().max(1000).nullable().exactOptional(),
}).refine((data) => Object.values(data).some((v) => v !== undefined), {
    message: 'Provide at least one field to update',
});

export const moveCardSchema = z.object({
    columnId: z.string().uuid('Invalid target column ID'),
    position: z.number().finite(),
});

export type CreateCardInput = z.infer<typeof createCardSchema>;
export type UpdateCardInput = z.infer<typeof updateCardSchema>;
export type MoveCardInput = z.infer<typeof moveCardSchema>;