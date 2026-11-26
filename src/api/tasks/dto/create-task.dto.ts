import { Trim, ValidateIfDefined } from '@decorators';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
    IsDateString,
    IsEnum,
    IsOptional,
    IsString,
    IsUUID,
    Length,
    Matches,
    MaxLength,
} from 'class-validator';
import { TaskPriority } from '../../../generated/prisma/enums';

export class CreateTaskDto {
    @ApiProperty({
        example: 'Изучить NestJS',
        minLength: 1,
        maxLength: 250,
    })
    @Trim()
    @IsString()
    @Length(1, 250)
    title: string;

    @ApiPropertyOptional({
        example: 'Написать создание задач',
        maxLength: 1000,
        nullable: true,
    })
    @IsOptional()
    @IsString()
    @MaxLength(1000)
    description?: string | null;

    @ApiPropertyOptional({
        enum: TaskPriority,
        default: TaskPriority.MEDIUM,
    })
    @ValidateIfDefined()
    @IsEnum(TaskPriority)
    priority?: TaskPriority;

    @ApiPropertyOptional({
        type: String,
        format: 'date',
        example: '2026-11-20',
        nullable: true,
    })
    @IsOptional()
    @Matches(/^\d{4}-\d{2}-\d{2}$/, {
        message: 'dueDate must have YYYY-MM-DD format',
    })
    @IsDateString({ strict: true })
    dueDate?: string | null;

    @ApiPropertyOptional({
        type: String,
        format: 'uuid',
        nullable: true,
    })
    @IsOptional()
    @IsUUID()
    categoryId?: string | null;
}
