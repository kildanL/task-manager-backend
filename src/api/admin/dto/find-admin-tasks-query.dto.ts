import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { Trim } from '@decorators';
import { TaskPriority, TaskStatus } from '@prisma-generated/enums';
import { AdminPaginationQueryDto } from './admin-pagination.dto';

export class FindAdminTasksQueryDto extends AdminPaginationQueryDto {
    @ApiPropertyOptional({ description: 'Поиск по названию задачи', maxLength: 250 })
    @Trim()
    @IsOptional()
    @IsString()
    @MaxLength(250)
    search?: string;

    @ApiPropertyOptional({ description: 'Имя или email владельца', maxLength: 254 })
    @Trim()
    @IsOptional()
    @IsString()
    @MaxLength(254)
    owner?: string;

    @ApiPropertyOptional({ description: 'Название категории', maxLength: 120 })
    @Trim()
    @IsOptional()
    @IsString()
    @MaxLength(120)
    category?: string;

    @ApiPropertyOptional({ enum: TaskStatus, description: 'Статус задачи' })
    @IsOptional()
    @IsEnum(TaskStatus)
    status?: TaskStatus;

    @ApiPropertyOptional({ enum: TaskPriority, description: 'Приоритет задачи' })
    @IsOptional()
    @IsEnum(TaskPriority)
    priority?: TaskPriority;
}
