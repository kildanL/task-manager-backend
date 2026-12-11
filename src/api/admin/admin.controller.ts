import {
    Body,
    Controller,
    Delete,
    Get,
    HttpCode,
    HttpStatus,
    Param,
    ParseUUIDPipe,
    Patch,
    Post,
    Query,
    Req,
    UseGuards,
} from '@nestjs/common';
import {
    ApiBadRequestResponse,
    ApiBearerAuth,
    ApiConflictResponse,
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
import {
    AdminUserDetailsResponseDto,
    AdminUserResponseDto,
    AdminUsersResponseDto,
} from './dto/admin-users-response.dto';
import { FindAdminUsersQueryDto } from './dto/find-admin-users-query.dto';
import { AdminCategoriesResponseDto } from './dto/admin-categories-response.dto';
import { FindAdminCategoriesQueryDto } from './dto/find-admin-categories-query.dto';
import {
    AdminTaskDetailsResponseDto,
    AdminTasksResponseDto,
    AdminTrashResponseDto,
} from './dto/admin-tasks-response.dto';
import { FindAdminTasksQueryDto } from './dto/find-admin-tasks-query.dto';
import { FindAdminTrashQueryDto } from './dto/find-admin-trash-query.dto';
import { UpdateAdminTaskDto } from './dto/update-admin-task.dto';
import { AdminDeletedRecordDto } from './dto/admin-deleted-record.dto';
import { AdminStatsResponseDto } from './dto/admin-stats-response.dto';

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

    @Get('stats')
    @ApiOperation({ summary: 'Получить сводную статистику админки' })
    @ApiOkResponse({ type: AdminStatsResponseDto })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    @ApiForbiddenResponse({ description: 'Требуется роль ADMIN' })
    findStats(): Promise<AdminStatsResponseDto> {
        return this.adminService.findStats();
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

    @Get('users/:id')
    @ApiOperation({ summary: 'Получить карточку пользователя' })
    @ApiParam({ name: 'id', format: 'uuid', description: 'Идентификатор пользователя' })
    @ApiOkResponse({ type: AdminUserDetailsResponseDto })
    @ApiBadRequestResponse({ description: 'Некорректный UUID' })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    @ApiForbiddenResponse({ description: 'Требуется роль ADMIN' })
    @ApiNotFoundResponse({ description: 'Пользователь не найден' })
    findUser(@Param('id', new ParseUUIDPipe()) id: string): Promise<AdminUserDetailsResponseDto> {
        return this.adminService.findUser(id);
    }

    @Delete('users/:id')
    @ApiOperation({ summary: 'Удалить пользователя, его задачи, категории и сессии' })
    @ApiParam({ name: 'id', format: 'uuid', description: 'Идентификатор пользователя' })
    @ApiOkResponse({ type: AdminDeletedRecordDto })
    @ApiBadRequestResponse({ description: 'Некорректный UUID' })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    @ApiForbiddenResponse({ description: 'Требуется роль ADMIN' })
    @ApiNotFoundResponse({ description: 'Пользователь не найден' })
    @ApiConflictResponse({ description: 'Нельзя удалить свой аккаунт' })
    removeUser(
        @Req() request: AdminRequest,
        @Param('id', new ParseUUIDPipe()) id: string,
    ): Promise<AdminDeletedRecordDto> {
        return this.adminService.removeUser(id, request.admin.id);
    }

    @Get('categories')
    @ApiOperation({ summary: 'Получить список категорий всех пользователей' })
    @ApiOkResponse({ type: AdminCategoriesResponseDto })
    @ApiBadRequestResponse({ description: 'Некорректные параметры запроса' })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    @ApiForbiddenResponse({ description: 'Требуется роль ADMIN' })
    findCategories(
        @Query() query: FindAdminCategoriesQueryDto,
    ): Promise<AdminCategoriesResponseDto> {
        return this.adminService.findCategories(query);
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

    @Get('tasks/trash')
    @ApiOperation({ summary: 'Получить задачи из корзины' })
    @ApiOkResponse({ type: AdminTrashResponseDto })
    @ApiBadRequestResponse({ description: 'Некорректные параметры запроса' })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    @ApiForbiddenResponse({ description: 'Требуется роль ADMIN' })
    findTrashTasks(@Query() query: FindAdminTrashQueryDto): Promise<AdminTrashResponseDto> {
        return this.adminService.findTrashTasks(query);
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

    @Delete('tasks/:id')
    @ApiOperation({ summary: 'Переместить задачу в корзину' })
    @ApiParam({ name: 'id', format: 'uuid', description: 'Идентификатор задачи' })
    @ApiOkResponse({ type: AdminDeletedRecordDto })
    @ApiBadRequestResponse({ description: 'Некорректный UUID' })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    @ApiForbiddenResponse({ description: 'Требуется роль ADMIN' })
    @ApiNotFoundResponse({ description: 'Задача не найдена вне корзины' })
    removeTask(@Param('id', new ParseUUIDPipe()) id: string): Promise<AdminDeletedRecordDto> {
        return this.adminService.removeTask(id);
    }

    @Post('tasks/:id/restore')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Восстановить задачу из корзины' })
    @ApiParam({ name: 'id', format: 'uuid', description: 'Идентификатор задачи' })
    @ApiOkResponse({ type: AdminTaskDetailsResponseDto })
    @ApiBadRequestResponse({ description: 'Некорректный UUID' })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    @ApiForbiddenResponse({ description: 'Требуется роль ADMIN' })
    @ApiNotFoundResponse({ description: 'Задача не найдена в корзине' })
    restoreTask(
        @Param('id', new ParseUUIDPipe()) id: string,
    ): Promise<AdminTaskDetailsResponseDto> {
        return this.adminService.restoreTask(id);
    }

    @Delete('tasks/:id/permanent')
    @ApiOperation({ summary: 'Окончательно удалить задачу из корзины' })
    @ApiParam({ name: 'id', format: 'uuid', description: 'Идентификатор задачи' })
    @ApiOkResponse({ type: AdminDeletedRecordDto })
    @ApiBadRequestResponse({ description: 'Некорректный UUID' })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    @ApiForbiddenResponse({ description: 'Требуется роль ADMIN' })
    @ApiNotFoundResponse({ description: 'Задача не найдена в корзине' })
    removeTaskPermanently(
        @Param('id', new ParseUUIDPipe()) id: string,
    ): Promise<AdminDeletedRecordDto> {
        return this.adminService.removeTaskPermanently(id);
    }
}
