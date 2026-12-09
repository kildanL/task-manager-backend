import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsInt, Max, Min } from 'class-validator';

export class AdminPaginationQueryDto {
    @ApiPropertyOptional({ type: 'integer', default: 1, minimum: 1 })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    page: number = 1;

    @ApiPropertyOptional({ type: 'integer', default: 10, minimum: 1, maximum: 100 })
    @Type(() => Number)
    @IsInt()
    @Min(1)
    @Max(100)
    limit: number = 10;
}

export class AdminPaginationDto {
    @ApiProperty({ type: 'integer', example: 25 })
    total: number;

    @ApiProperty({ type: 'integer', example: 1 })
    page: number;

    @ApiProperty({ type: 'integer', example: 10 })
    limit: number;

    @ApiProperty({ type: 'integer', example: 3 })
    totalPages: number;
}
