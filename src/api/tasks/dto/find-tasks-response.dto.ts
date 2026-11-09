import { ApiProperty } from '@nestjs/swagger';
import { TaskResponseDto } from './task-response.dto';

export class TasksPaginationMetaDto {
    @ApiProperty({ type: 'integer', example: 25 })
    total: number;

    @ApiProperty({ type: 'integer', example: 1 })
    page: number;

    @ApiProperty({ type: 'integer', example: 10 })
    limit: number;

    @ApiProperty({ type: 'integer', example: 3 })
    totalPages: number;
}

export class TasksListResponseDto {
    @ApiProperty({
        type: () => TaskResponseDto,
        isArray: true,
    })
    data: TaskResponseDto[];

    @ApiProperty({
        type: () => TasksPaginationMetaDto,
    })
    meta: TasksPaginationMetaDto;
}
