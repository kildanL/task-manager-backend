import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { CategoriesService } from './categories.service';
import { type AuthenticatedRequest } from '../auth/types/auth.type';
import { CreateCategoryDto } from './dto/create-category.dto';
import {
    ApiBadRequestResponse,
    ApiBearerAuth,
    ApiCreatedResponse,
    ApiOperation,
    ApiTags,
    ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { JwtAuthGuard } from '@guard';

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
}
