import { Role } from "@prisma/client";
import {AppError} from "../../errors/app-error";
import {WorkspaceRepository} from "./workspace.repository";

export async function assertWorkspaceRole(
    workspaceRepository: WorkspaceRepository,
    workspaceId: string,
    userId: string,
    allowedRoles: Role[] = ['ADMIN', 'MEMBER', 'VIEWER']
) {
    const member = await workspaceRepository.findMember(workspaceId, userId);

    if(!member) {
        throw new AppError('Forbidden: you are not a member of this workspace', 403);
    }

    if(!allowedRoles.includes(member.role)) {
        throw new AppError('Forbidden: insufficient permissions', 403);
    }

    return member;
}