import type {ColumnService} from "./column.service";
import type {FastifyReply, FastifyRequest} from "fastify";
import {columnIdParamsSchema, createColumnSchema, updateColumnSchema, workspaceIdParamsSchema} from "./column.schema";

export class ColumnController {
    constructor(private readonly columnService: ColumnService) {}

    create = async (request: FastifyRequest, reply: FastifyReply)=> {
        const { workspaceId } = workspaceIdParamsSchema.parse(request.params);
        const data = createColumnSchema.parse(request.body);
        const column = await this.columnService.create(workspaceId, request.user.sub, data);
        return reply.status(201).send({ column });
    }

    update = async (request: FastifyRequest, reply: FastifyReply) => {
        const { columnId } = columnIdParamsSchema.parse(request.params);
        const data = updateColumnSchema.parse(request.body);
        const column = await this.columnService.update(columnId, request.user.sub, data);
        return reply.status(200).send({ column });
    }

    delete = async (request: FastifyRequest, reply: FastifyReply) => {
        const { columnId } = columnIdParamsSchema.parse(request.params);
        await this.columnService.delete(columnId, request.user.sub);
        return reply.status(204).send();
    }
}