import { ApiProperty } from '@nestjs/swagger';
import { AdminOwnerResponseDto } from './admin-owner-response.dto';
import { AdminPaginationDto } from './admin-pagination.dto';

export class AdminCategoryResponseDto {
    @ApiProperty({ format: 'uuid' })
    id: string;

    @ApiProperty()
    name: string;

    @ApiProperty({ example: '#8B5CF6' })
    color: string;

    @ApiProperty({ type: () => AdminOwnerResponseDto })
    owner: AdminOwnerResponseDto;

    @ApiProperty({ type: 'integer', minimum: 0, description: 'Незавершённые задачи вне корзины' })
    taskCount: number;
}

export class AdminCategoriesResponseDto {
    @ApiProperty({ type: () => AdminCategoryResponseDto, isArray: true })
    data: AdminCategoryResponseDto[];

    @ApiProperty({ type: () => AdminPaginationDto })
    meta: AdminPaginationDto;
}
