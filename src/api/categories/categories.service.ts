import { PrismaService } from '@prisma';
import { CreateCategoryDto } from './dto/create-category.dto';
import { Injectable, NotFoundException } from '@nestjs/common';

@Injectable()
export class CategoriesService {
    constructor(private readonly prisma: PrismaService) {}

    create(userId: string, dto: CreateCategoryDto) {
        return this.prisma.category.create({
            data: {
                name: dto.name,
                color: dto.color ?? '#8B5CF6',
                order: dto.order ?? 0,
                userId,
            },
        });
    }

    async findAll(userId: string) {
        const categories = await this.prisma.category.findMany({
            where: {
                userId,
            },
            orderBy: [{ order: 'asc' }, { createdAt: 'asc' }, { id: 'asc' }],
            include: {
                _count: {
                    select: {
                        tasks: {
                            where: {
                                userId,
                                deletedAt: null,
                                status: {
                                    not: 'DONE',
                                },
                            },
                        },
                    },
                },
            },
        });

        return categories.map(({ _count, ...category }) => ({
            ...category,
            taskCount: _count.tasks,
        }));
    }

    async findOne(userId: string, id: string) {
        const category = await this.prisma.category.findFirst({
            where: {
                id,
                userId,
            },
        });

        if (!category) {
            throw new NotFoundException('Category not found');
        }

        return category;
    }
}
