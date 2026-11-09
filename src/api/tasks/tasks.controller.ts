import {
    Body,
    Controller,
    Get,
    Param,
    ParseUUIDPipe,
    Post,
    Query,
    Req,
    UseGuards,
} from '@nestjs/common';
import {
    ApiBadRequestResponse,
    ApiBearerAuth,
    ApiCreatedResponse,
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
import { TasksService } from './tasks.service';
import { TaskResponseDto } from './dto/task-response.dto';
import { FindTasksQueryDto } from './dto/find-tasks-query.dto';
import { TasksListResponseDto } from './dto/find-tasks-response.dto';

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
