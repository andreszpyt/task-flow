import "dotenv/config";
import { z } from "zod";

const envSchema = z.object({
    NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
    PORT: z.coerce.number().default(3333),
    DATABASE_URL: z.string().min(1),
    JWT_SECRET: z.string().min(16, 'JWT_SECRET precisa ter no mínimo 16 caracteres'),
    OPENAI_API_KEY: z.string().trim().min(1).optional(),
    OPENAI_MODEL: z.string().trim().min(1).optional(),
    CORS_ORIGIN: z.string().trim().min(1).optional()
});

const parsed = envSchema.safeParse(process.env);

if(!parsed.success) {
    console.error("Error: Invalid environment variable", parsed.error.issues);
    process.exit(1);
}

export const env = parsed.data;