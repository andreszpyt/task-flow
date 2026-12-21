import type {FastifyInstance} from "fastify";
import {authenticate} from "../../middlewares/auth";
import {ColumnRepository} from "./column.repository";
import {WorkspaceRepository} from "../workspaces/workspace.repository";
import {ColumnService} from "./column.service";
import {ColumnController} from "./column.controller";

export async function columnRoutes(app: FastifyInstance) {
    app.addHook('preHandler', authenticate);

    const columnRepository = new ColumnRepository();
    const workspaceRepository = new WorkspaceRepository();
    const service = new ColumnService(columnRepository, workspaceRepository);
    const controller = new ColumnController(service);


    app.post('/workspaces/:workspaceId/columns', controller.create);
    app.patch('/columns/:columnId', controller.update);
    app.delete('/columns/:columnId', controller.delete);
}