import { Injectable } from '@nestjs/common';
import { PrismaService } from '@prisma';
import type { Prisma } from '@prisma-generated/client';
import type { FindAdminUsersQueryDto } from './dto/find-admin-users-query.dto';
import type { AdminUsersResponseDto } from './dto/admin-users-response.dto';
import type { AdminTasksResponseDto } from './dto/admin-tasks-response.dto';
import type { FindAdminTasksQueryDto } from './dto/find-admin-tasks-query.dto';
import { formatDateOnly } from '@utils/format-date-only';

function textFilter(value: string): Prisma.StringFilter {
    return { contains: value.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' };
}

@Injectable()
export class AdminService {
    constructor(private readonly prisma: PrismaService) {}

    async findUsers(query: FindAdminUsersQueryDto): Promise<AdminUsersResponseDto> {
        const { page, limit, search, role } = query;
        const where: Prisma.UserWhereInput = { role };

        if (search) {
            const filter = textFilter(search);
            where.OR = [{ name: filter }, { email: filter }];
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

    async findTasks(query: FindAdminTasksQueryDto): Promise<AdminTasksResponseDto> {
        const { page, limit, search, owner, category, status, priority } = query;
        const where: Prisma.TaskWhereInput = { deletedAt: null, status, priority };

        if (search) where.title = textFilter(search);
        if (category) where.category = { is: { name: textFilter(category) } };
        if (owner) {
            const filter = textFilter(owner);
            where.user = { is: { OR: [{ name: filter }, { email: filter }] } };
        }

        const [tasks, total] = await this.prisma.$transaction([
            this.prisma.task.findMany({
                where,
                select: {
                    id: true,
                    title: true,
                    status: true,
                    priority: true,
                    dueDate: true,
                    user: { select: { name: true, email: true } },
                    category: { select: { name: true } },
                },
                orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                skip: (page - 1) * limit,
                take: limit,
            }),
            this.prisma.task.count({ where }),
        ]);

        const data = tasks.map(({ user, dueDate, ...task }) => ({
            ...task,
            owner: user,
            dueDate: formatDateOnly(dueDate),
        }));
        return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
    }
}
