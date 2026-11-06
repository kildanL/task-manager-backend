import { PrismaService } from '@prisma';
import { CreateCategoryDto } from './dto/create-category.dto';
import { Injectable } from '@nestjs/common';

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
}
