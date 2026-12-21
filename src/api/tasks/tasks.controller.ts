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
    ApiCreatedResponse,
    ApiNoContentResponse,
    ApiNotFoundResponse,
    ApiOkResponse,
    ApiOperation,
    ApiParam,
    ApiTags,
    ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '@guard';
import type { AuthenticatedRequest } from '../auth/types/auth.type';
import { CreateTaskDto } from './dto/create-task.dto';
import { MoveTaskDto } from './dto/move-task.dto';
import { TasksService } from './tasks.service';
import { TaskResponseDto } from './dto/task-response.dto';
import { FindTasksQueryDto } from './dto/find-tasks-query.dto';
import { TasksListResponseDto } from './dto/find-tasks-response.dto';
import { UpdateTaskDto } from '@tasks/dto/update-task.dto';
import { TaskStatsResponseDto } from '@tasks/dto/task-stats-response.dto';

@ApiTags('Tasks')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@Controller('tasks')
export class TasksController {
    constructor(private readonly tasksService: TasksService) {}

    @Post()
    @ApiOperation({ summary: 'Создать задачу' })
    @ApiCreatedResponse({
        description: 'Задача создана',
        type: TaskResponseDto,
    })
    @ApiBadRequestResponse({ description: 'Некорректные данные' })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    @ApiNotFoundResponse({ description: 'Категория не найдена' })
    create(@Req() request: AuthenticatedRequest, @Body() dto: CreateTaskDto) {
        return this.tasksService.create(request.user.userId, dto);
    }

    @Patch(':id/move')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Изменить статус и позицию задачи на доске' })
    @ApiNoContentResponse({ description: 'Задача перемещена' })
    @ApiNotFoundResponse({ description: 'Задача не найдена' })
    move(
        @Req() request: AuthenticatedRequest,
        @Param('id', ParseUUIDPipe) id: string,
        @Body() dto: MoveTaskDto,
    ) {
        return this.tasksService.move(request.user.userId, id, dto);
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Изменить свою задачу' })
    @ApiParam({
        name: 'id',
        format: 'uuid',
        description: 'Идентификатор задачи',
    })
    @ApiOkResponse({
        description: 'Задача обновлена',
        type: TaskResponseDto,
    })
    @ApiBadRequestResponse({ description: 'Некорректные данные или UUID' })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    @ApiNotFoundResponse({ description: 'Задача или категория не найдена' })
    update(
        @Req() request: AuthenticatedRequest,
        @Param('id', new ParseUUIDPipe()) id: string,
        @Body() dto: UpdateTaskDto,
    ) {
        return this.tasksService.update(request.user.userId, id, dto);
    }

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Переместить свою задачу в корзину' })
    @ApiParam({
        name: 'id',
        format: 'uuid',
        description: 'Идентификатор задачи',
    })
    @ApiNoContentResponse({ description: 'Задача перемещена в корзину' })
    @ApiBadRequestResponse({ description: 'Некорректный UUID' })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    @ApiNotFoundResponse({ description: 'Активная задача не найдена' })
    async remove(
        @Req() request: AuthenticatedRequest,
        @Param('id', new ParseUUIDPipe()) id: string,
    ): Promise<void> {
        await this.tasksService.remove(request.user.userId, id);
    }

    @Get('stats')
    @ApiOperation({ summary: 'Получить статистику по своим задачам' })
    @ApiOkResponse({ type: TaskStatsResponseDto })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    getStats(@Req() request: AuthenticatedRequest) {
        return this.tasksService.getStats(request.user.userId);
    }

    @Get(':id')
    @ApiOperation({ summary: 'Получить свою задачу по ID' })
    @ApiParam({
        name: 'id',
        format: 'uuid',
        description: 'Идентификатор задачи',
    })
    @ApiOkResponse({
        description: 'Задача найдена',
        type: TaskResponseDto,
    })
    @ApiBadRequestResponse({ description: 'Некорректный UUID' })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    @ApiNotFoundResponse({ description: 'Задача не найдена' })
    findOne(@Req() request: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string) {
        return this.tasksService.findOne(request.user.userId, id);
    }

    @Post(':id/restore')
    @HttpCode(HttpStatus.OK)
    @ApiOperation({ summary: 'Восстановить свою задачу из корзины' })
    @ApiParam({
        name: 'id',
        format: 'uuid',
        description: 'Идентификатор задачи',
    })
    @ApiOkResponse({
        description: 'Задача восстановлена',
        type: TaskResponseDto,
    })
    @ApiBadRequestResponse({ description: 'Некорректный UUID' })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    @ApiNotFoundResponse({ description: 'Задача не найдена в корзине' })
    restore(@Req() request: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string) {
        return this.tasksService.restore(request.user.userId, id);
    }

    @Delete(':id/permanent')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Окончательно удалить свою задачу из корзины' })
    @ApiParam({
        name: 'id',
        format: 'uuid',
        description: 'Идентификатор задачи',
    })
    @ApiNoContentResponse({ description: 'Задача удалена навсегда' })
    @ApiBadRequestResponse({ description: 'Некорректный UUID' })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    @ApiNotFoundResponse({ description: 'Задача не найдена в корзине' })
    async removePermanently(
        @Req() request: AuthenticatedRequest,
        @Param('id', new ParseUUIDPipe()) id: string,
    ): Promise<void> {
        await this.tasksService.removePermanently(request.user.userId, id);
    }

    @Get()
    @ApiOperation({ summary: 'Получить свои задачи' })
    @ApiOkResponse({
        description: 'Список задач с пагинацией',
        type: TasksListResponseDto,
    })
    @ApiBadRequestResponse({ description: 'Некорректные параметры пагинации' })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    findAll(@Req() request: AuthenticatedRequest, @Query() query: FindTasksQueryDto) {
        return this.tasksService.findAll(request.user.userId, query);
    }
}
