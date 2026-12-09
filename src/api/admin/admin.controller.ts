import {
    Body,
    Controller,
    Get,
    Param,
    ParseUUIDPipe,
    Patch,
    Query,
    Req,
    UseGuards,
} from '@nestjs/common';
import {
    ApiBadRequestResponse,
    ApiBearerAuth,
    ApiForbiddenResponse,
    ApiNotFoundResponse,
    ApiOkResponse,
    ApiOperation,
    ApiParam,
    ApiTags,
    ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '@guard';
import { AdminGuard, type AdminRequest } from './admin.guard';
import { AdminService } from './admin.service';
import { AdminUserResponseDto, AdminUsersResponseDto } from './dto/admin-users-response.dto';
import { FindAdminUsersQueryDto } from './dto/find-admin-users-query.dto';
import { AdminTaskDetailsResponseDto, AdminTasksResponseDto } from './dto/admin-tasks-response.dto';
import { FindAdminTasksQueryDto } from './dto/find-admin-tasks-query.dto';
import { UpdateAdminTaskDto } from './dto/update-admin-task.dto';

@ApiTags('Admin')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard, AdminGuard)
@Controller('admin')
export class AdminController {
    constructor(private readonly adminService: AdminService) {}

    @Get('me')
    @ApiOperation({ summary: 'Получить профиль текущего администратора' })
    @ApiOkResponse({ type: AdminUserResponseDto })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    @ApiForbiddenResponse({ description: 'Требуется роль ADMIN' })
    getMe(@Req() request: AdminRequest): AdminUserResponseDto {
        return request.admin;
    }

    @Get('users')
    @ApiOperation({ summary: 'Получить список пользователей' })
    @ApiOkResponse({ type: AdminUsersResponseDto })
    @ApiBadRequestResponse({ description: 'Некорректные параметры запроса' })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    @ApiForbiddenResponse({ description: 'Требуется роль ADMIN' })
    findUsers(@Query() query: FindAdminUsersQueryDto): Promise<AdminUsersResponseDto> {
        return this.adminService.findUsers(query);
    }

    @Get('tasks')
    @ApiOperation({ summary: 'Получить список задач вне корзины' })
    @ApiOkResponse({ type: AdminTasksResponseDto })
    @ApiBadRequestResponse({ description: 'Некорректные параметры запроса' })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    @ApiForbiddenResponse({ description: 'Требуется роль ADMIN' })
    findTasks(@Query() query: FindAdminTasksQueryDto): Promise<AdminTasksResponseDto> {
        return this.adminService.findTasks(query);
    }

    @Get('tasks/:id')
    @ApiOperation({ summary: 'Получить карточку задачи вне корзины' })
    @ApiParam({ name: 'id', format: 'uuid', description: 'Идентификатор задачи' })
    @ApiOkResponse({ type: AdminTaskDetailsResponseDto })
    @ApiBadRequestResponse({ description: 'Некорректный UUID' })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    @ApiForbiddenResponse({ description: 'Требуется роль ADMIN' })
    @ApiNotFoundResponse({ description: 'Задача не найдена вне корзины' })
    findTask(@Param('id', new ParseUUIDPipe()) id: string): Promise<AdminTaskDetailsResponseDto> {
        return this.adminService.findTask(id);
    }

    @Patch('tasks/:id')
    @ApiOperation({ summary: 'Изменить задачу вне корзины' })
    @ApiParam({ name: 'id', format: 'uuid', description: 'Идентификатор задачи' })
    @ApiOkResponse({ type: AdminTaskDetailsResponseDto })
    @ApiBadRequestResponse({ description: 'Некорректный UUID или поля задачи' })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    @ApiForbiddenResponse({ description: 'Требуется роль ADMIN' })
    @ApiNotFoundResponse({ description: 'Задача не найдена вне корзины' })
    updateTask(
        @Param('id', new ParseUUIDPipe()) id: string,
        @Body() dto: UpdateAdminTaskDto,
    ): Promise<AdminTaskDetailsResponseDto> {
        return this.adminService.updateTask(id, dto);
    }
}
