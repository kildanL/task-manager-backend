import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@prisma';
import { Prisma } from '@prisma-generated/client';
import type { FindAdminUsersQueryDto } from './dto/find-admin-users-query.dto';
import type {
    AdminUserDetailsResponseDto,
    AdminUsersResponseDto,
} from './dto/admin-users-response.dto';
import type { AdminCategoriesResponseDto } from './dto/admin-categories-response.dto';
import type { FindAdminCategoriesQueryDto } from './dto/find-admin-categories-query.dto';
import type {
    AdminTaskDetailsResponseDto,
    AdminTaskResponseDto,
    AdminTasksResponseDto,
    AdminTrashResponseDto,
} from './dto/admin-tasks-response.dto';
import type { FindAdminTasksQueryDto } from './dto/find-admin-tasks-query.dto';
import type { FindAdminTrashQueryDto } from './dto/find-admin-trash-query.dto';
import type { UpdateAdminTaskDto } from './dto/update-admin-task.dto';
import { formatDateOnly } from '@utils/format-date-only';
import { summarizeTaskStatusCounts } from '@tasks/utils/summarize-task-status-counts';
import type { AdminStatsResponseDto } from './dto/admin-stats-response.dto';

function textFilter(value: string): Prisma.StringFilter {
    return { contains: value.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' };
}

function nameOrEmailFilter(value: string): Prisma.UserWhereInput {
    const filter = textFilter(value);
    return { OR: [{ name: filter }, { email: filter }] };
}

const ownerSelect = { select: { name: true, email: true } } satisfies Prisma.UserDefaultArgs;
const userSelect = {
    id: true,
    name: true,
    email: true,
    role: true,
    createdAt: true,
} satisfies Prisma.UserSelect;

const taskSelect = {
    id: true,
    title: true,
    status: true,
    priority: true,
    dueDate: true,
    user: ownerSelect,
    category: { select: { name: true } },
} satisfies Prisma.TaskSelect;

const taskDetailsSelect = { ...taskSelect, description: true } satisfies Prisma.TaskSelect;

function toAdminTask({
    user,
    dueDate,
    ...task
}: Prisma.TaskGetPayload<{
    select: typeof taskSelect;
}>): AdminTaskResponseDto {
    return { ...task, owner: user, dueDate: formatDateOnly(dueDate) };
}

function toAdminTaskDetails({
    description,
    ...task
}: Prisma.TaskGetPayload<{
    select: typeof taskDetailsSelect;
}>): AdminTaskDetailsResponseDto {
    return { ...toAdminTask(task), description };
}

@Injectable()
export class AdminService {
    constructor(private readonly prisma: PrismaService) {}

    async findStats(): Promise<AdminStatsResponseDto> {
        const [users, categories, groups, trash] = await this.prisma.$transaction(
            [
                this.prisma.user.count(),
                this.prisma.category.count(),
                this.prisma.task.groupBy({
                    by: ['status'],
                    where: { deletedAt: null },
                    _count: { _all: true },
                }),
                this.prisma.task.count({ where: { deletedAt: { not: null } } }),
            ],
            { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
        );

        return { users, categories, tasks: summarizeTaskStatusCounts(groups), trash };
    }

    async findUsers(query: FindAdminUsersQueryDto): Promise<AdminUsersResponseDto> {
        const { page, limit, search, role } = query;
        const where: Prisma.UserWhereInput = {
            role,
            ...(search ? nameOrEmailFilter(search) : {}),
        };

        const [data, total] = await this.prisma.$transaction([
            this.prisma.user.findMany({
                where,
                select: userSelect,
                orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                skip: (page - 1) * limit,
                take: limit,
            }),
            this.prisma.user.count({ where }),
        ]);

        return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
    }

    async findUser(id: string): Promise<AdminUserDetailsResponseDto> {
        const [user, trashedTaskCount] = await this.prisma.$transaction(
            [
                this.prisma.user.findUnique({
                    where: { id },
                    select: {
                        ...userSelect,
                        _count: {
                            select: {
                                categories: true,
                                tasks: { where: { deletedAt: null } },
                            },
                        },
                    },
                }),
                this.prisma.task.count({ where: { userId: id, deletedAt: { not: null } } }),
            ],
            { isolationLevel: Prisma.TransactionIsolationLevel.RepeatableRead },
        );
        if (!user) throw new NotFoundException('User not found');

        const { _count, ...profile } = user;
        return {
            ...profile,
            categoryCount: _count.categories,
            activeTaskCount: _count.tasks,
            trashedTaskCount,
        };
    }

    async removeUser(id: string, adminId: string): Promise<{ id: string }> {
        if (id === adminId) throw new ConflictException('Cannot delete your own account');

        const { count } = await this.prisma.user.deleteMany({ where: { id } });
        if (count === 0) throw new NotFoundException('User not found');

        return { id };
    }

    async findCategories(query: FindAdminCategoriesQueryDto): Promise<AdminCategoriesResponseDto> {
        const { page, limit, search, owner } = query;
        const where: Prisma.CategoryWhereInput = {
            name: search ? textFilter(search) : undefined,
            user: owner ? { is: nameOrEmailFilter(owner) } : undefined,
        };
        const [categories, total] = await this.prisma.$transaction([
            this.prisma.category.findMany({
                where,
                select: {
                    id: true,
                    name: true,
                    color: true,
                    user: ownerSelect,
                    _count: {
                        select: { tasks: { where: { deletedAt: null, status: { not: 'DONE' } } } },
                    },
                },
                orderBy: [{ name: 'asc' }, { id: 'asc' }],
                skip: (page - 1) * limit,
                take: limit,
            }),
            this.prisma.category.count({ where }),
        ]);
        const data = categories.map(({ user, _count, ...category }) => ({
            ...category,
            owner: user,
            taskCount: _count.tasks,
        }));
        return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
    }

    async findTasks(query: FindAdminTasksQueryDto): Promise<AdminTasksResponseDto> {
        const { page, limit, search, owner, category, status, priority } = query;
        const where: Prisma.TaskWhereInput = { deletedAt: null, status, priority };

        if (search) where.title = textFilter(search);
        if (category) where.category = { is: { name: textFilter(category) } };
        if (owner) where.user = { is: nameOrEmailFilter(owner) };

        const [tasks, total] = await this.prisma.$transaction([
            this.prisma.task.findMany({
                where,
                select: taskSelect,
                orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
                skip: (page - 1) * limit,
                take: limit,
            }),
            this.prisma.task.count({ where }),
        ]);

        const data = tasks.map(toAdminTask);
        return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
    }

    async findTrashTasks(query: FindAdminTrashQueryDto): Promise<AdminTrashResponseDto> {
        const { page, limit, search } = query;
        const where: Prisma.TaskWhereInput = {
            deletedAt: { not: null },
            title: search ? textFilter(search) : undefined,
        };
        const [tasks, total] = await this.prisma.$transaction([
            this.prisma.task.findMany({
                where,
                select: { id: true, title: true, user: ownerSelect, deletedAt: true },
                orderBy: [{ deletedAt: 'desc' }, { id: 'desc' }],
                skip: (page - 1) * limit,
                take: limit,
            }),
            this.prisma.task.count({ where }),
        ]);

        const data = tasks.map(({ user, deletedAt, ...task }) => ({
            ...task,
            owner: user,
            // Prisma keeps the field nullable in its type even after the non-null filter.
            deletedAt: deletedAt as Date,
        }));
        return { data, meta: { total, page, limit, totalPages: Math.ceil(total / limit) } };
    }

    async findTask(id: string): Promise<AdminTaskDetailsResponseDto> {
        const task = await this.prisma.task.findUnique({
            where: { id, deletedAt: null },
            select: taskDetailsSelect,
        });

        if (!task) throw new NotFoundException('Task not found');

        return toAdminTaskDetails(task);
    }

    async updateTask(id: string, dto: UpdateAdminTaskDto): Promise<AdminTaskDetailsResponseDto> {
        const { title, description, status, priority, dueDate } = dto;

        try {
            const task = await this.prisma.task.update({
                where: { id, deletedAt: null },
                data: {
                    title,
                    description,
                    status,
                    priority,
                    dueDate:
                        typeof dueDate === 'string'
                            ? new Date(`${dueDate}T00:00:00.000Z`)
                            : dueDate,
                },
                select: taskDetailsSelect,
            });
            return toAdminTaskDetails(task);
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
                throw new NotFoundException('Task not found');
            }
            throw error;
        }
    }

    async removeTask(id: string): Promise<{ id: string }> {
        const { count } = await this.prisma.task.updateMany({
            where: { id, deletedAt: null },
            data: { deletedAt: new Date() },
        });
        if (count === 0) throw new NotFoundException('Task not found');

        return { id };
    }

    async restoreTask(id: string): Promise<AdminTaskDetailsResponseDto> {
        try {
            const task = await this.prisma.task.update({
                where: { id, deletedAt: { not: null } },
                data: { deletedAt: null },
                select: taskDetailsSelect,
            });
            return toAdminTaskDetails(task);
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
                throw new NotFoundException('Task not found in trash');
            }
            throw error;
        }
    }

    async removeTaskPermanently(id: string): Promise<{ id: string }> {
        const { count } = await this.prisma.task.deleteMany({
            where: { id, deletedAt: { not: null } },
        });
        if (count === 0) throw new NotFoundException('Task not found in trash');

        return { id };
    }
}
