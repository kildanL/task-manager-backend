import { ApiProperty } from '@nestjs/swagger';

export class TaskStatsResponseDto {
    @ApiProperty({ type: 'integer', minimum: 0, example: 7 })
    total: number;

    @ApiProperty({ type: 'integer', minimum: 0, example: 3 })
    todo: number;

    @ApiProperty({ type: 'integer', minimum: 0, example: 2 })
    inProgress: number;

    @ApiProperty({ type: 'integer', minimum: 0, example: 2 })
    done: number;
}
