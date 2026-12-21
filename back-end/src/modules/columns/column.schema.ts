import { z } from 'zod';

export const workspaceIdParamsSchema = z.object({
    workspaceId: z.string().uuid('Invalid workspace ID')
});

export const columnIdParamsSchema = z.object({
    columnId: z.string().uuid('Invalid column ID')
});

export const createColumnSchema = z.object({
    name: z.string().trim().min(1, 'Column name is required').max(60)
});

export const updateColumnSchema = z.object({
    name: z.string().trim().min(1).max(60).exactOptional(),
    position: z.number().finite().exactOptional()
})
.refine((data) => data.name !== undefined || data.position !== undefined, {
    message: 'Provide at least one field to update'
});

export type CreateColumnInput = z.infer<typeof createColumnSchema>;
export type UpdateColumnInput = z.infer<typeof updateColumnSchema>;