import { Prisma } from '@prisma/client';
import { AppError } from '../../errors/app-error';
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
        try {
            return await prisma.user.create({
                data,
                select: publicUserSelect
            });
        } catch (error) {
            // Dois cadastros simultâneos passam pela checagem do service; o índice único barra o segundo
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') {
                throw new AppError('Email already registered', 409);
            }
            throw error;
        }
    }
}