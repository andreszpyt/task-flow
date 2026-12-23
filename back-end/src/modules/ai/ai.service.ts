import {type AiCardSuggestion, aiCardSuggestionSchema} from "./ai.schema";
import {env} from "../../config/env";
import {AppError} from "../../errors/app-error";

type CardToAnalyze = {
    title: string;
    description: string | null;
};

type OpenAIChatResponse = {
    choices?: Array<{
        message?: {
            content?: string | null;
            refusal?: string | null;
        };
    }>;
};

const suggestionJsonSchema = {
    name: 'card_suggestion',
    strict: true,
    schema: {
        type: 'object',
        additionalProperties: false,
        required: ['priority', 'estimateHours', 'subtasks'],
        properties: {
            priority: {
                type: 'string',
                enum: ['LOW', 'MEDIUM', 'HIGH', 'URGENT'],
            },
            estimateHours: {
                type: 'number',
            },
            subtasks: {
                type: 'array',
                items: { type: 'string' },
            },
        },
    },
} as const;

export class AiService {
    // @ts-ignore
    async analyzeCard(card: CardToAnalyze): Promise<AiCardSuggestion> {
        if (!env.OPENAI_API_KEY || !env.OPENAI_MODEL) {
            throw new AppError('OpenAI configuration is missing', 503);
        }

        const userPrompt = [
            `Card title: ${card.title}`,
            card.description ? `Description: ${card.description}` : 'Description: (none)',
        ].join('\n');

        let response: Response;
        try {
            response = await fetch('https://api.openai.com/v1/chat/completions', {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    Authorization: `Bearer ${env.OPENAI_API_KEY}`,
                },
                body: JSON.stringify({
                    model: env.OPENAI_MODEL,
                    messages: [
                        {
                            role: 'system',
                            content:
                                'You are a software engineering planner. Analyze the Kanban card and suggest a realistic priority, estimated hours (between 0.5 and 100), and 1 to 6 short, actionable subtasks (2 to 120 characters each). Write subtasks in the same language as the card title.',
                        },
                        {
                            role: 'user',
                            content: userPrompt,
                        },
                    ],
                    response_format: {
                        type: 'json_schema',
                        json_schema: suggestionJsonSchema,
                    },
                }),
                signal: AbortSignal.timeout(15_000),
            });
        } catch {
            throw new AppError('Failed to reach OpenAI service', 502);
        }

        if (!response.ok) {
            const errorBody = await response.text().catch(() => '');
            console.error('OpenAI error:', response.status, errorBody);
            throw new AppError('OpenAI request failed', 502);
        }

        const data = (await response.json()) as OpenAIChatResponse;
        const message = data.choices?.[0]?.message;

        if (message?.refusal) {
            throw new AppError('AI refused to analyze this card', 422);
        }

        const rawContent = message?.content;
        if (!rawContent) {
            throw new AppError('AI returned an empty response', 502);
        }

        let parsedJson: unknown;
        try {
            parsedJson = JSON.parse(rawContent);
        } catch {
            throw new AppError('AI returned invalid JSON', 502);
        }

        const validation = aiCardSuggestionSchema.safeParse(parsedJson);
        if (!validation.success) {
            throw new AppError('AI response did not match expected schema', 502);
        }

        return validation.data;
        }
}