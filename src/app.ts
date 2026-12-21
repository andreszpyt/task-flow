import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import Fastify from 'fastify';
import { ZodError } from 'zod';
import { env } from "./config/env";
import { AppError } from "./errors/app-error";
import { authRoutes } from "./modules/auth/auth.routes";

export const app = Fastify({logger: env.NODE_ENV === 'development'});

app.register(cors, {
    origin: true,
});

app.register(jwt, {
    secret: env.JWT_SECRET,
    sign: {
        expiresIn: '1d',
    },
});

app.setErrorHandler((error, _request, reply) => {
    if (error instanceof ZodError) {
        return reply.status(400).send({
            message: 'Validation error',
            issues: error.issues.map((issue) => ({
                field: issue.path.join('.'),
                message: issue.message,
            })),
        });
    }

    if (error instanceof AppError){
        return reply.status(error.statusCode).send({
            message: error.message
        });
    }

    app.log.error(error);
    return reply.status(500).send({
        message: 'Internal server error',
    });
});

app.get('/health', async () => ({ status: 'ok' }));

app.register(authRoutes, { prefix: '/auth' });