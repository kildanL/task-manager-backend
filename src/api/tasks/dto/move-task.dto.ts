import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsUUID, ValidateIf } from 'class-validator';
import { TaskStatus } from '@prisma-generated/enums';

export class MoveTaskDto {
    @ApiProperty({ enum: TaskStatus })
    @IsEnum(TaskStatus)
    status: TaskStatus;

    @ApiProperty({
        type: String,
        format: 'uuid',
        nullable: true,
        description: 'Следующая задача или null для конца колонки',
    })
    @ValidateIf((_, value) => value !== null)
    @IsUUID()
    beforeId: string | null;
}
