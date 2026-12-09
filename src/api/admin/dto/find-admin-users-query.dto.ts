import { IsEnum, IsOptional, IsString, MaxLength } from 'class-validator';
import { ApiPropertyOptional } from '@nestjs/swagger';
import { Trim } from '@decorators';
import { UserRole } from '@prisma-generated/enums';
import { AdminPaginationQueryDto } from './admin-pagination.dto';

export class FindAdminUsersQueryDto extends AdminPaginationQueryDto {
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
