import type {FastifyInstance} from "fastify";
import {authenticate} from "../../middlewares/auth";
import {WorkspaceRepository} from "./workspace.repository";
import {WorkspaceService} from "./workspace.service";
import {WorkspaceController} from "./workspace.controller";

export async function workspaceRoutes(app: FastifyInstance) {
    app.addHook('preHandler', authenticate);

    const repository = new WorkspaceRepository();
    const service = new WorkspaceService(repository);
    const controller = new WorkspaceController(service);

    app.post('/', controller.create);
    app.get('/', controller.list);
    app.get('/:workspaceId', controller.getBoard);
    app.post('/:workspaceId/members', controller.addMember);
}