import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Max, MaxLength, Min } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@decorators';
import { UserRole } from '@prisma-generated/enums';

export class FindAdminUsersQueryDto {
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

    @ApiPropertyOptional({ description: 'Поиск по имени или email', maxLength: 254 })
    @Trim()
    @IsOptional()
    @IsString()
    @MaxLength(254)
    search?: string;

    @ApiPropertyOptional({ enum: UserRole, description: 'Фильтр по роли' })
    @IsOptional()
    @IsEnum(UserRole)
    role?: UserRole;
}
