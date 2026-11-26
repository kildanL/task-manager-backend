import { Injectable } from '@nestjs/common';
import { PrismaService } from '@prisma';
import type { Prisma } from '@prisma-generated/client';
import type { FindAdminUsersQueryDto } from './dto/find-admin-users-query.dto';
import type { AdminUsersResponseDto } from './dto/admin-users-response.dto';

@Injectable()
export class AdminService {
    constructor(private readonly prisma: PrismaService) {}

    async findUsers(query: FindAdminUsersQueryDto): Promise<AdminUsersResponseDto> {
        const { page, limit, search, role } = query;
        const where: Prisma.UserWhereInput = { role };

        if (search) {
            const contains = search.replace(/[\\%_]/g, '\\$&');
            where.OR = [
                { name: { contains, mode: 'insensitive' } },
                { email: { contains, mode: 'insensitive' } },
            ];
        }

        const [data, total] = await this.prisma.$transaction([
            this.prisma.user.findMany({
                where,
                select: { id: true, name: true, email: true, role: true, createdAt: true },
                orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                skip: (page - 1) * limit,
                take: limit,
            }),
            this.prisma.user.count({ where }),
        ]);

        return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
    }
}
