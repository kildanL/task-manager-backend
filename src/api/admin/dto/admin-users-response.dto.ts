import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '@prisma-generated/enums';
import { AdminPaginationDto } from './admin-pagination.dto';

export class AdminUserResponseDto {
    @ApiProperty({ format: 'uuid' })
    id: string;

    @ApiProperty()
    name: string;

    @ApiProperty({ format: 'email' })
    email: string;

    @ApiProperty({ enum: UserRole })
    role: UserRole;

    @ApiProperty({ type: String, format: 'date-time' })
    createdAt: Date;
}

export class AdminUsersPaginationDto extends AdminPaginationDto {}

export class AdminUserDetailsResponseDto extends AdminUserResponseDto {
    @ApiProperty({ type: 'integer', minimum: 0 })
    categoryCount: number;

    @ApiProperty({ type: 'integer', minimum: 0, description: 'Количество задач вне корзины' })
    activeTaskCount: number;

    @ApiProperty({ type: 'integer', minimum: 0, description: 'Количество задач в корзине' })
    trashedTaskCount: number;
}

export class AdminUsersResponseDto {
    @ApiProperty({ type: () => AdminUserResponseDto, isArray: true })
    data: AdminUserResponseDto[];

    @ApiProperty({ type: () => AdminUsersPaginationDto })
    meta: AdminUsersPaginationDto;
}
