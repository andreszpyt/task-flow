import type { FastifyReply, FastifyRequest } from 'fastify';
import {
    cardIdParamsSchema,
    columnIdParamsSchema,
    createCardSchema,
    moveCardSchema,
    updateCardSchema,
} from './card.schema';
import type { CardService } from './card.service';

export class CardController {
    constructor(private readonly cardService: CardService) {}

    create = async (request: FastifyRequest, reply: FastifyReply) => {
        const { columnId } = columnIdParamsSchema.parse(request.params);
        const data = createCardSchema.parse(request.body);
        const card = await this.cardService.create(columnId, request.user.sub, data);
        return reply.status(201).send({ card });
    };

    update = async (request: FastifyRequest, reply: FastifyReply) => {
        const { cardId } = cardIdParamsSchema.parse(request.params);
        const data = updateCardSchema.parse(request.body);
        const card = await this.cardService.update(cardId, request.user.sub, data);
        return reply.status(200).send({ card });
    };

    move = async (request: FastifyRequest, reply: FastifyReply) => {
        const { cardId } = cardIdParamsSchema.parse(request.params);
        const data = moveCardSchema.parse(request.body);
        const card = await this.cardService.move(cardId, request.user.sub, data);
        return reply.status(200).send({ card });
    };

    delete = async (request: FastifyRequest, reply: FastifyReply) => {
        const { cardId } = cardIdParamsSchema.parse(request.params);
        await this.cardService.delete(cardId, request.user.sub);
        return reply.status(204).send();
    };

    analyze = async (request: FastifyRequest, reply: FastifyReply) => {
        const { cardId } = cardIdParamsSchema.parse(request.params);
        const card = await this.cardService.analyze(cardId, request.user.sub);
        return reply.status(200).send({ card });
    };
}