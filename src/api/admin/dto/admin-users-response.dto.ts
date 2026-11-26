import { ApiProperty } from '@nestjs/swagger';
import { UserRole } from '@prisma-generated/enums';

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

export class AdminUsersPaginationDto {
    @ApiProperty({ type: 'integer', example: 25 })
    total: number;

    @ApiProperty({ type: 'integer', example: 1 })
    page: number;

    @ApiProperty({ type: 'integer', example: 10 })
    limit: number;

    @ApiProperty({ type: 'integer', example: 3 })
    totalPages: number;
}

export class AdminUsersResponseDto {
    @ApiProperty({ type: () => AdminUserResponseDto, isArray: true })
    data: AdminUserResponseDto[];

    @ApiProperty({ type: () => AdminUsersPaginationDto })
    meta: AdminUsersPaginationDto;
}
