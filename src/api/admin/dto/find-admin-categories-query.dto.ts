import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { Trim } from '@decorators';
import { AdminPaginationQueryDto } from './admin-pagination.dto';

export class FindAdminCategoriesQueryDto extends AdminPaginationQueryDto {
    @ApiPropertyOptional({ description: 'Поиск по названию категории', maxLength: 250 })
    @Trim()
    @IsOptional()
    @IsString()
    @MaxLength(250)
    search?: string;

    @ApiPropertyOptional({ description: 'Имя или email владельца', maxLength: 254 })
    @Trim()
    @IsOptional()
    @IsString()
    @MaxLength(254)
    owner?: string;
}
