import { z } from 'zod'

export const workspaceIdParamsSchema = z.object({
    workspaceId: z.string().uuid('Invalid Workspace ID')
});

export const createWorkspaceSchema = z.object({
    name: z.string().trim().min(2, 'Workspace name must be at least 2 characters long').max(80),
});

export const addMemberSchema = z.object({
    email: z.string().trim().email('Invalid email').toLowerCase(),
    role: z.enum(['ADMIN', 'MEMBER', 'VIEWER']).default('MEMBER')
});

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;
export type AddMemberInpput = z.infer<typeof addMemberSchema>;