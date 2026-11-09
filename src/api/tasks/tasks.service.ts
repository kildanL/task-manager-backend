import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '@prisma';
import { CreateTaskDto } from './dto/create-task.dto';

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
            dueDate: task.dueDate?.toISOString().slice(0, 10) ?? null,
        };
    }
}
