import { prisma } from '../../lib/prisma'

const publicUserSelect = {
    id: true,
    name: true,
    email: true,
    createdAt: true,
} as const

export class AuthRepository {
    async findByEmailWithPassword(email: string) {
        return prisma.user.findUnique({
            where: {email},
            select: {
                ...publicUserSelect,
                passwordHash: true,
            },
        });
    }

    async findById(id: string) {
        return prisma.user.findUnique({
            where: { id },
            select: publicUserSelect,
        });
    }

    async create(data: { name: string; email: string; passwordHash: string }) {
        return prisma.user.create({
            data,
            select: publicUserSelect
        });
    }
}