import { ApiProperty } from '@nestjs/swagger';
import { TaskStatsResponseDto } from '@tasks/dto/task-stats-response.dto';

export class AdminStatsResponseDto {
    @ApiProperty({ type: 'integer', minimum: 0 })
    users: number;

    @ApiProperty({ type: 'integer', minimum: 0 })
    categories: number;

    @ApiProperty({ type: () => TaskStatsResponseDto, description: 'Счётчики задач вне корзины' })
    tasks: TaskStatsResponseDto;

    @ApiProperty({ type: 'integer', minimum: 0, description: 'Количество задач в корзине' })
    trash: number;
}
