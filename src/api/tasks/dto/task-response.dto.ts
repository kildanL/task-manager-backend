import { ApiProperty } from '@nestjs/swagger';
import { TaskPriority, TaskStatus } from '../../../generated/prisma/enums';

export class TaskResponseDto {
    @ApiProperty({
        format: 'uuid',
        example: 'ea7f81cc-9562-4857-8c59-fdde822826e1',
    })
    id: string;

    @ApiProperty({ example: 'Изучить NestJS' })
    title: string;

    @ApiProperty({
        type: String,
        nullable: true,
        example: 'Написать создание задач',
    })
    description: string | null;

    @ApiProperty({
        enum: TaskStatus,
        example: TaskStatus.TODO,
    })
    status: TaskStatus;

    @ApiProperty({
        enum: TaskPriority,
        example: TaskPriority.MEDIUM,
    })
    priority: TaskPriority;

    @ApiProperty({
        type: String,
        format: 'date',
        nullable: true,
        example: '2026-11-20',
    })
    dueDate: string | null;

    @ApiProperty({
        format: 'uuid',
        example: '184252e1-4a93-4bac-bff7-26d41186e714',
    })
    userId: string;

    @ApiProperty({
        type: String,
        format: 'uuid',
        nullable: true,
        example: null,
    })
    categoryId: string | null;

    @ApiProperty({
        type: String,
        format: 'date-time',
        example: '2026-11-09T10:00:00.000Z',
    })
    createdAt: string;

    @ApiProperty({
        type: String,
        format: 'date-time',
        example: '2026-11-09T10:00:00.000Z',
    })
    updatedAt: string;

    @ApiProperty({
        type: String,
        format: 'date-time',
        nullable: true,
        example: null,
    })
    deletedAt: string | null;
}
