import type {WorkspaceService} from "./workspace.service";
import type {FastifyReply, FastifyRequest} from "fastify";
import {addMemberSchema, createWorkspaceSchema, workspaceIdParamsSchema} from "./workspace.schema";

export class WorkspaceController{
    constructor(private readonly workspaceService: WorkspaceService) {}

    create = async (request: FastifyRequest, reply: FastifyReply)=> {
        const data = createWorkspaceSchema.parse(request.body)
        const workspace = await this.workspaceService.create(data, request.user.sub);
        return reply.status(201).send({ workspace });
    };

    list = async (request: FastifyRequest, reply: FastifyReply) => {
        const workspaces = await this.workspaceService.listByUser(request.user.sub);
        return reply.status(200).send({ workspaces });
    }

    getBoard = async (request: FastifyRequest, reply: FastifyReply) => {
        const { workspaceId } = workspaceIdParamsSchema.parse(request.params);
        const board = await this.workspaceService.getBoard(workspaceId, request.user.sub);
        return reply.status(200).send({ workspace: board });
    }

    addMember = async (request: FastifyRequest, reply: FastifyReply) => {
        const { workspaceId } = workspaceIdParamsSchema.parse(request.params);
        const data = addMemberSchema.parse(request.body);
        const member = await this.workspaceService.addMember(workspaceId, request.user.sub, data)
        return reply.status(201).send({ member });
    }
}