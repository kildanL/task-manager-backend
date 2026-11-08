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
    Req,
    UseGuards,
} from '@nestjs/common';
import { CategoriesService } from './categories.service';
import { type AuthenticatedRequest } from '../auth/types/auth.type';
import { CategoryResponseDto, CategoryListResponseDto } from './dto/response.dto';
import { CreateCategoryDto } from './dto/create-category.dto';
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
import { UpdateCategoryDto } from './dto/update-category';

@ApiTags('Categories')
@ApiBearerAuth('access-token')
@UseGuards(JwtAuthGuard)
@Controller('categories')
export class CategoriesController {
    constructor(private readonly categoriesService: CategoriesService) {}

    @Post()
    @ApiOperation({ summary: 'Создать категорию' })
    @ApiCreatedResponse({ description: 'Категория создана' })
    @ApiBadRequestResponse({ description: 'Некорректные данные' })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    create(@Req() request: AuthenticatedRequest, @Body() dto: CreateCategoryDto) {
        return this.categoriesService.create(request.user.userId, dto);
    }

    @Patch(':id')
    @ApiOperation({ summary: 'Изменить свою категорию' })
    @ApiParam({
        name: 'id',
        format: 'uuid',
        description: 'Идентификатор категории',
    })
    @ApiOkResponse({
        description: 'Категория обновлена',
        type: CategoryResponseDto,
    })
    @ApiBadRequestResponse({ description: 'Некорректные данные или UUID' })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    @ApiNotFoundResponse({ description: 'Категория не найдена' })
    update(
        @Req() request: AuthenticatedRequest,
        @Param('id', new ParseUUIDPipe()) id: string,
        @Body() dto: UpdateCategoryDto,
    ) {
        return this.categoriesService.update(request.user.userId, id, dto);
    }

    @Delete(':id')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiOperation({ summary: 'Удалить свою категорию' })
    @ApiParam({
        name: 'id',
        format: 'uuid',
        description: 'Идентификатор категории',
    })
    @ApiNoContentResponse({
        description: 'Категория удалена, её задачи сохранены без категории',
    })
    @ApiBadRequestResponse({ description: 'Некорректный UUID' })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    @ApiNotFoundResponse({ description: 'Категория не найдена' })
    async remove(
        @Req() request: AuthenticatedRequest,
        @Param('id', new ParseUUIDPipe()) id: string,
    ): Promise<void> {
        await this.categoriesService.remove(request.user.userId, id);
    }

    @Get()
    @ApiOperation({ summary: 'Получить свои категории' })
    @ApiOkResponse({
        description: 'Список категорий с taskCount',
        type: CategoryListResponseDto,
        isArray: true,
    })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    findAll(@Req() request: AuthenticatedRequest) {
        return this.categoriesService.findAll(request.user.userId);
    }

    @Get(':id')
    @ApiOperation({ summary: 'Получить свою категорию по ID' })
    @ApiParam({
        name: 'id',
        format: 'uuid',
        description: 'Идентификатор категории',
    })
    @ApiOkResponse({
        description: 'Категория найдена',
        type: CategoryResponseDto,
    })
    @ApiBadRequestResponse({ description: 'Некорректный UUID' })
    @ApiUnauthorizedResponse({ description: 'Требуется авторизация' })
    @ApiNotFoundResponse({ description: 'Категория не найдена' })
    findOne(@Req() request: AuthenticatedRequest, @Param('id', new ParseUUIDPipe()) id: string) {
        return this.categoriesService.findOne(request.user.userId, id);
    }
}
