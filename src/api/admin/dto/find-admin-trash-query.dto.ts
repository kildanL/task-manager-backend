import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength } from 'class-validator';
import { Trim } from '@decorators';
import { AdminPaginationQueryDto } from './admin-pagination.dto';

export class FindAdminTrashQueryDto extends AdminPaginationQueryDto {
    @ApiPropertyOptional({ description: 'Поиск по названию задачи', maxLength: 250 })
    @Trim()
    @IsOptional()
    @IsString()
    @MaxLength(250)
    search?: string;
}
