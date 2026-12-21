import type {ColumnRepository} from "./column.repository";
import type {WorkspaceRepository} from "../workspaces/workspace.repository";
import type {CreateColumnInput, UpdateColumnInput} from "./column.schema";
import {assertWorkspaceRole} from "../workspaces/workspace-access";
import {AppError} from "../../errors/app-error";

const POSITION_STEP = 1000;

export class ColumnService {
    constructor(private readonly  colummRepository: ColumnRepository,
                private readonly workspaceRepository: WorkspaceRepository
    ) {}

    async create(workspaceId: string, userId: string, input: CreateColumnInput){
        await assertWorkspaceRole(this.workspaceRepository, workspaceId, userId, ['ADMIN', 'MEMBER']);

        const lastPosition = await this.colummRepository.findLastPosition(workspaceId);
        return this.colummRepository.create({
            name: input.name,
            workspaceId,
            position: lastPosition + POSITION_STEP
        });
    }

    async update(columnId: string, userId: string, input: UpdateColumnInput){
        const column = await this.colummRepository.findById(columnId);
        if(!column) {
            throw new AppError('Column not found', 404);
        }

        await assertWorkspaceRole(this.workspaceRepository, column.workspaceId, userId, ['ADMIN', "MEMBER"]);
        return this.colummRepository.update(columnId, input);
    }

    async delete(columnId: string, userId: string) {
        const column = await this.colummRepository.findById(columnId);
        if(!column) {
            throw new AppError("Column not found", 404);
        }

        await assertWorkspaceRole(this.workspaceRepository, column.workspaceId, userId, ['ADMIN', 'MEMBER']);
        await this.colummRepository.delete(columnId);
    }

}