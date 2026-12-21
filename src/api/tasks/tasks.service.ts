import { ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import { MoveTaskDto } from './dto/move-task.dto';
import { PrismaService } from '@prisma';
import { CreateTaskDto } from './dto/create-task.dto';
import { formatDateOnly } from '@utils/format-date-only';
import { FindTasksQueryDto } from './dto/find-tasks-query.dto';
import { Prisma } from '@prisma-generated/client';
import { summarizeTaskStatusCounts } from './utils/summarize-task-status-counts';
import { UpdateTaskDto } from '@tasks/dto/update-task.dto';
import { getTaskViewFilter } from '@utils/get-task-view-filter';

@Injectable()
export class TasksService {
    constructor(private readonly prisma: PrismaService) {}

    async create(userId: string, dto: CreateTaskDto) {
        if (dto.categoryId) {
            const category = await this.prisma.category.findFirst({
                where: {
                    id: dto.categoryId,
                    userId,
                },
                select: {
                    id: true,
                },
            });

            if (!category) {
                throw new NotFoundException('Category not found');
            }
        }

        const task = await this.prisma.task.create({
            omit: { position: true },
            data: {
                title: dto.title,
                description: dto.description ?? null,
                priority: dto.priority,
                dueDate: dto.dueDate ? new Date(`${dto.dueDate}T00:00:00.000Z`) : null,
                categoryId: dto.categoryId ?? null,
                userId,
            },
        });

        return {
            ...task,
            dueDate: formatDateOnly(task.dueDate),
        };
    }

    async move(userId: string, id: string, { status, beforeId }: MoveTaskDto) {
        await this.prisma.$transaction(async (tx) => {
            // Serialize reorders for this board, including moves into an empty column.
            await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId} FOR UPDATE`;
            const rows = await tx.$queryRaw<{ id: string }[]>`
                SELECT id FROM "Task"
                WHERE "userId" = ${userId} AND "deletedAt" IS NULL
                  AND (id = ${id} OR status = ${status}::"TaskStatus")
                ORDER BY position, "createdAt" DESC, id DESC
                FOR UPDATE
            `;
            if (!rows.some((row) => row.id === id)) {
                throw new NotFoundException('Task not found');
            }
            const ids = rows.map((row) => row.id).filter((key) => key !== id);
            const index = beforeId === null ? ids.length : ids.indexOf(beforeId);
            if (index < 0) throw new ConflictException('Task order changed');
            ids.splice(index, 0, id);

            await tx.$executeRaw`
                UPDATE "Task" AS task
                SET position = ordered.rank::int, status = ${status}::"TaskStatus",
                    "updatedAt" = CASE WHEN task.id = ${id} THEN NOW() ELSE task."updatedAt" END
                FROM unnest(${ids}::text[]) WITH ORDINALITY AS ordered(id, rank)
                WHERE task.id = ordered.id AND task."userId" = ${userId}
                  AND (task.id = ${id} OR task.position <> ordered.rank)
            `;
        });
    }

    async update(userId: string, id: string, dto: UpdateTaskDto) {
        if (dto.categoryId !== undefined && dto.categoryId !== null) {
            const category = await this.prisma.category.findFirst({
                where: { id: dto.categoryId, userId },
                select: { id: true },
            });

            if (!category) {
                throw new NotFoundException('Category not found');
            }
        }

        const { dueDate, ...fields } = dto;

        try {
            const task = await this.prisma.task.update({
                omit: { position: true },
                where: {
                    id,
                    userId,
                    deletedAt: null,
                },
                data: {
                    ...fields,
                    dueDate:
                        typeof dueDate === 'string'
                            ? new Date(`${dueDate}T00:00:00.000Z`)
                            : dueDate,
                },
            });

            return {
                ...task,
                dueDate: formatDateOnly(task.dueDate),
            };
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
                throw new NotFoundException('Task not found');
            }

            throw error;
        }
    }

    async findOne(userId: string, id: string) {
        const task = await this.prisma.task.findFirst({
            omit: { position: true },
            where: {
                id,
                userId,
                deletedAt: null,
            },
        });

        if (!task) {
            throw new NotFoundException('Task not found');
        }

        return {
            ...task,
            dueDate: formatDateOnly(task.dueDate),
        };
    }

    async remove(userId: string, id: string): Promise<void> {
        const { count } = await this.prisma.task.updateMany({
            where: {
                id,
                userId,
                deletedAt: null,
            },
            data: {
                deletedAt: new Date(),
            },
        });

        if (count === 0) {
            throw new NotFoundException('Task not found');
        }
    }

    async restore(userId: string, id: string) {
        try {
            const task = await this.prisma.task.update({
                omit: { position: true },
                where: {
                    id,
                    userId,
                    deletedAt: { not: null },
                },
                data: {
                    deletedAt: null,
                },
            });

            return {
                ...task,
                dueDate: formatDateOnly(task.dueDate),
            };
        } catch (error) {
            if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2025') {
                throw new NotFoundException('Task not found in trash');
            }

            throw error;
        }
    }

    async removePermanently(userId: string, id: string): Promise<void> {
        const { count } = await this.prisma.task.deleteMany({
            where: {
                id,
                userId,
                deletedAt: { not: null },
            },
        });

        if (count === 0) {
            throw new NotFoundException('Task not found in trash');
        }
    }

    async findAll(userId: string, query: FindTasksQueryDto) {
        const { page, limit } = query;

        const where: Prisma.TaskWhereInput = {
            userId,
            AND: [
                getTaskViewFilter(query.view),
                { status: query.status, priority: query.priority, categoryId: query.categoryId },
            ],
        };

        let orderBy: Prisma.TaskOrderByWithRelationInput[] = [
            { createdAt: query.order },
            { id: query.order },
        ];
        if (query.sortBy === 'dueDate') {
            orderBy = [{ dueDate: { sort: query.order, nulls: 'last' } }, { id: query.order }];
        } else if (query.sortBy === 'position') {
            orderBy = [{ position: query.order }, { createdAt: 'desc' }, { id: 'desc' }];
        }

        const [tasks, total] = await this.prisma.$transaction([
            this.prisma.task.findMany({
                omit: { position: true },
                where,
                orderBy,
                skip: (page - 1) * limit,
                take: limit,
            }),
            this.prisma.task.count({ where }),
        ]);

        return {
            data: tasks.map((task) => ({
                ...task,
                dueDate: formatDateOnly(task.dueDate),
            })),
            meta: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    }

    async getStats(userId: string) {
        const groups = await this.prisma.task.groupBy({
            by: ['status'],
            where: { userId, deletedAt: null },
            _count: { _all: true },
        });

        return summarizeTaskStatusCounts(groups);
    }
}
