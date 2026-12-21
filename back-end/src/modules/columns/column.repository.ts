import {prisma} from "../../lib/prisma";

export class ColumnRepository {

    async findById(id: string) {
        return prisma.column.findUnique({
            where: { id }
        });
    }

    async findLastPosition(workspaceId: string) {
        const last = await prisma.column.findFirst({
            where: { workspaceId },
            orderBy: { position: 'desc' },
            select: { position: true },
        });
        return last?.position ?? 0;
    }

    async create(data: { name: string; workspaceId: string; position: number }) {
        return prisma.column.create({ data });
    }

    async update(id: string, data: { name?: string; position?: number }) {
        return prisma.column.update({
            where: { id },
            data
        });
    }

    async delete(id: string) {
        return prisma.column.delete({ where: { id } });
    }

}