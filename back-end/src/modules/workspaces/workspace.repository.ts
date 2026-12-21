import { Role } from '@prisma/client';
import { prisma } from '../../lib/prisma';

const publicUserSelect = {
    id: true,
    name: true,
    email: true,
} as const;

export class WorkspaceRepository {
    async createWithAdmin(name: string, userId: string) {
        return prisma.workspace.create({
            data: {
                name,
                members: {
                    create: {
                        userId,
                        role: 'ADMIN',
                    },
                },
            },
            include: {
                members: {
                    select: {
                        id: true,
                        userId: true,
                        role: true,
                    },
                },
            },
        });
    }

    async findAllByUser(userId: string) {
        const memberships = await prisma.workspaceMember.findMany({
            where: { userId },
            select: {
                role: true,
                workspace: {
                    select: {
                        id: true,
                        name: true,
                        createdAt: true,
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });

        return memberships.map(({ role, workspace }) => ({
            ...workspace,
            role,
        }));
    }

    async findMember(workspaceId: string, userId: string) {
        return prisma.workspaceMember.findUnique({
            where: {
                userId_workspaceId: {
                    userId,
                    workspaceId,
                },
            },
        });
    }

    async findUserByEmail(email: string) {
        return prisma.user.findUnique({
            where: { email },
            select: publicUserSelect,
        });
    }

    async addMember(workspaceId: string, userId: string, role: Role) {
        return prisma.workspaceMember.create({
            data: {
                workspaceId,
                userId,
                role,
            },
            select: {
                id: true,
                role: true,
                createdAt: true,
                user: {
                    select: publicUserSelect,
                },
            },
        });
    }

    async findBoardById(workspaceId: string) {
        return prisma.workspace.findUnique({
            where: { id: workspaceId },
            include: {
                members: {
                    select: {
                        id: true,
                        role: true,
                        createdAt: true,
                        user: {
                            select: publicUserSelect,
                        },
                    },
                    orderBy: { createdAt: 'asc' },
                },
                columns: {
                    orderBy: { position: 'asc' },
                    include: {
                        cards: {
                            orderBy: { position: 'asc' },
                            include: {
                                subtasks: true,
                            },
                        },
                    },
                },
            },
        });
    }
}