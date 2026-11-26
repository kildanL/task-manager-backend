import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@prisma';
import { CreateTaskDto } from './dto/create-task.dto';
import { formatDateOnly } from '@utils/format-date-only';
import { FindTasksQueryDto } from './dto/find-tasks-query.dto';
import { Prisma, TaskStatus } from '@prisma-generated/client';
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

        const orderBy: Prisma.TaskOrderByWithRelationInput[] =
            query.sortBy === 'dueDate'
                ? [
                      {
                          dueDate: {
                              sort: query.order,
                              nulls: 'last',
                          },
                      },
                      { id: query.order },
                  ]
                : [{ createdAt: query.order }, { id: query.order }];

        const [tasks, total] = await this.prisma.$transaction([
            this.prisma.task.findMany({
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

        const counts = new Map(groups.map((group) => [group.status, group._count._all] as const));

        const todo = counts.get(TaskStatus.TODO) ?? 0;
        const inProgress = counts.get(TaskStatus.IN_PROGRESS) ?? 0;
        const done = counts.get(TaskStatus.DONE) ?? 0;

        return {
            total: todo + inProgress + done,
            todo,
            inProgress,
            done,
        };
    }
}
