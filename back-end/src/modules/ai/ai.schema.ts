import { z } from 'zod'

export const aiCardSuggestionSchema = z.object({
    priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'URGENT']),
    estimateHours: z.number().positive().max(100),
    subtasks: z
        .array(z.string().trim().min(2).max(120))
        .min(1)
        .max(6)
});

export type AiCardSuggestion = z.infer<typeof aiCardSuggestionSchema>;