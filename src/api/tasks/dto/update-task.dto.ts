import { PartialType, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum } from 'class-validator';
import { TaskStatus } from '@prisma-generated/enums';
import { ValidateIfDefined } from '@decorators';
import { CreateTaskDto } from './create-task.dto';

export class UpdateTaskDto extends PartialType(CreateTaskDto, {
    skipNullProperties: false,
}) {
    @ApiPropertyOptional({
        enum: TaskStatus,
        description: 'Статус задачи',
    })
    @ValidateIfDefined()
    @IsEnum(TaskStatus)
    status?: TaskStatus;
}
