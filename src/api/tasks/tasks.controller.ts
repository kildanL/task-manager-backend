import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import {
    ApiBadRequestResponse,
    ApiBearerAuth,
    ApiCreatedResponse,
    ApiNotFoundResponse,
    ApiOperation,
    ApiTags,
    ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '@guard';
import type { AuthenticatedRequest } from '../auth/types/auth.type';
import { CreateTaskDto } from './dto/create-task.dto';
import { TasksService } from './tasks.service';
import { TaskResponseDto } from './dto/task-response.dto';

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
}
