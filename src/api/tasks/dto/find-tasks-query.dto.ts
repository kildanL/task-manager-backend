import { Type } from 'class-transformer';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsIn, IsInt, IsOptional, IsUUID, Max, Min } from 'class-validator';
import { TaskPriority, TaskStatus } from '@prisma-generated/enums';
import { TaskView } from '../enums/task-view.enum';

export class FindTasksQueryDto {
    @ApiPropertyOptional({ default: 1, minimum: 1 })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page: number = 1;

    @ApiPropertyOptional({ default: 10, minimum: 1, maximum: 100 })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    limit: number = 10;

    @ApiPropertyOptional({ enum: TaskStatus })
    @IsOptional()
    @IsEnum(TaskStatus)
    status?: TaskStatus;

    @ApiPropertyOptional({ enum: TaskPriority })
    @IsOptional()
    @IsEnum(TaskPriority)
    priority?: TaskPriority;

    @ApiPropertyOptional({
        type: String,
        format: 'uuid',
        description: 'Фильтр по категории',
    })
    @IsOptional()
    @IsUUID()
    categoryId?: string;

    @ApiPropertyOptional({
        enum: ['createdAt', 'dueDate', 'position'],
        default: 'createdAt',
    })
    @IsIn(['createdAt', 'dueDate', 'position'])
    sortBy: 'createdAt' | 'dueDate' | 'position' = 'createdAt';

    @ApiPropertyOptional({
        enum: ['asc', 'desc'],
        default: 'desc',
    })
    @IsIn(['asc', 'desc'])
    order: 'asc' | 'desc' = 'desc';

    @ApiPropertyOptional({
        enum: TaskView,
        default: TaskView.ALL,
        description: [
            'Системный раздел. Во всех разделах показываются только задачи текущего пользователя.',
            '',
            '- `all` — все задачи вне корзины.',
            '- `inbox` — задачи вне корзины без категории.',
            '- `today` — невыполненные задачи вне корзины с дедлайном сегодня или раньше.',
            '- `upcoming` — невыполненные задачи вне корзины с дедлайном после сегодня.',
            '- `someday` — невыполненные задачи вне корзины без дедлайна.',
            '- `trash` — только задачи в корзине.',
        ].join('\n'),
    })
    @IsEnum(TaskView)
    view: TaskView = TaskView.ALL;
}
