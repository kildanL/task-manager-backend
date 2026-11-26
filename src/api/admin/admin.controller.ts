import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import {
    ApiBadRequestResponse,
    ApiBearerAuth,
    ApiForbiddenResponse,
    ApiOkResponse,
    ApiOperation,
    ApiTags,
    ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '@guard';
import { AdminGuard } from './admin.guard';
import { AdminService } from './admin.service';
import { AdminUsersResponseDto } from './dto/admin-users-response.dto';
import { FindAdminUsersQueryDto } from './dto/find-admin-users-query.dto';

@ApiTags('Admin')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard, AdminGuard)
@Controller('admin')
export class AdminController {
    constructor(private readonly adminService: AdminService) {}

    @Get('users')
    @ApiOperation({ summary: 'Получить список пользователей' })
    @ApiOkResponse({ type: AdminUsersResponseDto })
    @ApiBadRequestResponse({ description: 'Некорректные параметры запроса' })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    @ApiForbiddenResponse({ description: 'Требуется роль ADMIN' })
    findUsers(@Query() query: FindAdminUsersQueryDto): Promise<AdminUsersResponseDto> {
        return this.adminService.findUsers(query);
    }
}
