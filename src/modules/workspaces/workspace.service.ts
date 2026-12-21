import type {WorkspaceRepository} from "./workspace.repository";
import type {AddMemberInpput, CreateWorkspaceInput} from "./workspace.schema";
import {assertWorkspaceRole} from "./workspace-access";
import {AppError} from "../../errors/app-error";

export class WorkspaceService {
    constructor(private readonly workspaceRepository: WorkspaceRepository) {}

    async create(input: CreateWorkspaceInput, userId: string){
        return await this.workspaceRepository.createWithAdmin(input.name, userId);
    }

    async listByUser(userId: string){
        return await this.workspaceRepository.findAllByUser(userId)
    }

    async getBoard(workspaceId: string, userId: string){
        await assertWorkspaceRole(this.workspaceRepository, workspaceId, userId);

        const board = await this.workspaceRepository.findBoardById(workspaceId)
        if(!board) {
            throw new AppError('Workspace not found', 404);
        }

        return board;
    }

    async addMember(workspaceId: string, requestId: string, input: AddMemberInpput) {
        await assertWorkspaceRole(this.workspaceRepository, workspaceId, requestId, ['ADMIN']);

        const targetUser = await this.workspaceRepository.findUserByEmail(input.email);
        if(!targetUser){
            throw new AppError('User not found', 404);
        }

        const existingMember = await this.workspaceRepository.findMember(workspaceId, targetUser.id);
        if(existingMember) {
            throw new AppError('User is already a member of this workspace', 409);
        }

        return this.workspaceRepository.addMember(workspaceId, targetUser.id, input.role);
    }


}