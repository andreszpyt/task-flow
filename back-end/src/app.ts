import cors from '@fastify/cors';
import jwt from '@fastify/jwt';
import Fastify from 'fastify';
import { ZodError } from 'zod';
import { env } from "./config/env";
import { AppError } from "./errors/app-error";
import { authRoutes } from "./modules/auth/auth.routes";
import {workspaceRoutes} from "./modules/workspaces/workspace.routes";
import {columnRoutes} from "./modules/columns/column.routes";
import {cardRoutes} from "./modules/cards/card.routes";
import websocket from '@fastify/websocket';
import { realtimeRoutes } from './modules/realtime/realtime.routes';

export const app = Fastify({logger: env.NODE_ENV === 'development'});

const allowedOrigins = env.CORS_ORIGIN
    ? env.CORS_ORIGIN.split(',').map((origin) => origin.trim().replace(/\/+$/, ''))
    : ['http://localhost:3000'];

app.register(cors, {
    origin: allowedOrigins,
    methods: ['GET', 'HEAD', 'POST', 'PATCH', 'DELETE'],
});

app.register(jwt, {
    secret: env.JWT_SECRET,
    sign: {
        expiresIn: '1d',
    },
});

app.register(websocket);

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
app.register(workspaceRoutes, {prefix: '/workspaces'});
app.register(columnRoutes);
app.register(cardRoutes);

app.register(realtimeRoutes);