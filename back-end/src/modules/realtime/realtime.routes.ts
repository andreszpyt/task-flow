import '@fastify/websocket';
import type { FastifyInstance } from 'fastify';import { z } from 'zod';
import { addClientToRoom, removeClientFromRoom } from '../../lib/realtime';
import { assertWorkspaceRole } from '../workspaces/workspace-access';
import { WorkspaceRepository } from '../workspaces/workspace.repository';

const wsParamsSchema = z.object({
    workspaceId: z.uuid()
});

const wsQuerySchema = z.object({
    token: z.string().min(1),
});

const WS_OPEN = 1;

export async function realtimeRoutes(app: FastifyInstance) {
    const workspaceRepository = new WorkspaceRepository();

    app.get(
        '/ws/workspaces/:workspaceId',
        { websocket: true },
        async (socket, request) => {
            try {
                const { workspaceId } = wsParamsSchema.parse(request.params);
                const { token } = wsQuerySchema.parse(request.query);

                const payload = app.jwt.verify<{ sub: string; email: string }>(token);
                await assertWorkspaceRole(workspaceRepository, workspaceId, payload.sub);

                if (socket.readyState !== WS_OPEN) return;

                addClientToRoom(workspaceId, socket);

                const cleanup = () => removeClientFromRoom(workspaceId, socket);
                socket.on('close', cleanup);
                socket.on('error', cleanup);
            } catch {
                socket.close(1008, 'Unauthorized');
            }
        },
    );
}