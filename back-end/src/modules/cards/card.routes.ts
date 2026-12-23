import type { FastifyInstance } from 'fastify';
import { authenticate } from '../../middlewares/auth';
import { ColumnRepository } from '../columns/column.repository';
import { WorkspaceRepository } from '../workspaces/workspace.repository';
import { CardController } from './card.controller';
import { CardRepository } from './card.repository';
import { CardService } from './card.service';
import { AiService } from '../ai/ai.service';

export async function cardRoutes(app: FastifyInstance) {
    app.addHook('preHandler', authenticate);

    const cardRepository = new CardRepository();
    const columnRepository = new ColumnRepository();
    const workspaceRepository = new WorkspaceRepository();
    const aiService = new AiService();
    const service = new CardService(
        cardRepository,
        columnRepository,
        workspaceRepository,
        aiService,
    );
    const controller = new CardController(service);

    app.post('/columns/:columnId/cards', controller.create);
    app.patch('/cards/:cardId', controller.update);
    app.patch('/cards/:cardId/move', controller.move);
    app.delete('/cards/:cardId', controller.delete);
    app.post('/cards/:cardId/analyze', controller.analyze);
}