import { ApiProperty, PickType } from '@nestjs/swagger';
import { TaskPriority, TaskStatus } from '@prisma-generated/enums';
import { AdminPaginationDto } from './admin-pagination.dto';

class AdminTaskCategoryDto {
    @ApiProperty()
    name: string;
}

class AdminTaskOwnerDto {
    @ApiProperty()
    name: string;

    @ApiProperty({ format: 'email' })
    email: string;
}

export class AdminTaskResponseDto {
    @ApiProperty({ format: 'uuid' })
    id: string;

    @ApiProperty()
    title: string;

    @ApiProperty({ enum: TaskStatus })
    status: TaskStatus;

    @ApiProperty({ enum: TaskPriority })
    priority: TaskPriority;

    @ApiProperty({ type: String, format: 'date', nullable: true })
    dueDate: string | null;

    @ApiProperty({ type: () => AdminTaskOwnerDto })
    owner: AdminTaskOwnerDto;

    @ApiProperty({ type: () => AdminTaskCategoryDto, nullable: true })
    category: AdminTaskCategoryDto | null;
}

export class AdminTaskDetailsResponseDto extends AdminTaskResponseDto {
    @ApiProperty({ type: String, nullable: true })
    description: string | null;
}

export class AdminTasksResponseDto {
    @ApiProperty({ type: () => AdminTaskResponseDto, isArray: true })
    data: AdminTaskResponseDto[];

    @ApiProperty({ type: () => AdminPaginationDto })
    meta: AdminPaginationDto;
}

export class AdminTrashedTaskResponseDto extends PickType(AdminTaskResponseDto, [
    'id',
    'title',
    'owner',
] as const) {
    @ApiProperty({ type: String, format: 'date-time' })
    deletedAt: Date;
}

export class AdminTrashResponseDto {
    @ApiProperty({ type: () => AdminTrashedTaskResponseDto, isArray: true })
    data: AdminTrashedTaskResponseDto[];

    @ApiProperty({ type: () => AdminPaginationDto })
    meta: AdminPaginationDto;
}
