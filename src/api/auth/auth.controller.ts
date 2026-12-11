import {
    Body,
    Controller,
    ForbiddenException,
    Get,
    HttpCode,
    HttpStatus,
    Post,
    Req,
    Res,
    UnauthorizedException,
    UseGuards,
} from '@nestjs/common';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from '../../common/guard/jwt-auth.guard';
import { RegisterDto } from './dto/register.dto';
import { LoginDto } from './dto/login.dto';
import { type AuthenticatedRequest } from './types/auth.type';
import type { Response, Request } from 'express';
import { ConfigService } from '@nestjs/config';
import { getFrontendOrigins } from '../../common/config/frontend-origins';
import {
    ApiBadRequestResponse,
    ApiBearerAuth,
    ApiConflictResponse,
    ApiCookieAuth,
    ApiCreatedResponse,
    ApiForbiddenResponse,
    ApiNoContentResponse,
    ApiOkResponse,
    ApiOperation,
    ApiTags,
    ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import {
    AccessTokenResponseDto,
    AuthResponseDto,
    AuthUserResponseDto,
} from './dto/auth-response.dto';
import { Throttle } from '@nestjs/throttler';

@ApiTags('Auth')
@Controller('auth')
export class AuthController {
    constructor(
        private readonly authService: AuthService,
        private readonly config: ConfigService,
    ) {}

    @Post('register')
    @Throttle({
        default: {
            limit: 3,
            ttl: 60_000,
        },
    })
    @ApiOperation({
        summary: 'Регистрация пользователя',
    })
    @ApiCreatedResponse({
        description: 'Пользователь успешно зарегистрирован',
        type: AuthUserResponseDto,
    })
    @ApiBadRequestResponse({
        description: 'Некорректные данные',
    })
    @ApiConflictResponse({
        description: 'Пользователь с такой почтой уже существует',
    })
    register(@Body() dto: RegisterDto) {
        return this.authService.register(dto);
    }

    @Post('login')
    @Throttle({
        default: {
            limit: 3,
            ttl: 60_000,
        },
    })
    @ApiOperation({
        summary: 'Вход в аккаунт',
        description: 'Возвращает access-токен и устанавливает refresh-токен в HttpOnly cookie',
    })
    @ApiCreatedResponse({
        description: 'Вход выполнен успешно',
        type: AuthResponseDto,
        headers: {
            'Set-Cookie': {
                description: 'HttpOnly cookie с refresh-токеном',
                schema: {
                    type: 'string',
                    example: 'refreshToken=eyJ...; Path=/auth; HttpOnly; SameSite=Lax',
                },
            },
        },
    })
    @ApiUnauthorizedResponse({
        description: 'Неверная почта или пароль',
    })
    async login(@Body() dto: LoginDto, @Res({ passthrough: true }) response: Response) {
        const result = await this.authService.login(dto);

        response.cookie('refreshToken', result.refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/api/auth',
            expires: result.refreshTokenExpiresAt,
        });

        return {
            user: result.user,
            accessToken: result.accessToken,
        };
    }

    @Post('refresh')
    @HttpCode(HttpStatus.OK)
    @ApiCookieAuth()
    @ApiOperation({
        summary: 'Обновление access-токена',
        description:
            'Берёт refresh-токен из HttpOnly cookie, заменяет его и возвращает новый access-токен',
    })
    @ApiOkResponse({
        description: 'Токены успешно обновлены',
        type: AccessTokenResponseDto,
        headers: {
            'Set-Cookie': {
                description: 'Новая HttpOnly cookie с refresh-токеном',
                schema: {
                    type: 'string',
                },
            },
        },
    })
    @ApiUnauthorizedResponse({
        description: 'Refresh-токен отсутствует, истёк или недействителен',
    })
    @ApiForbiddenResponse({
        description: 'Недопустимый Origin',
    })
    async refresh(@Req() request: Request, @Res({ passthrough: true }) response: Response) {
        const origin = request.get('origin');
        if (!origin || !getFrontendOrigins(this.config).includes(origin)) {
            throw new ForbiddenException('Invalid request origin');
        }

        const refreshToken: unknown = request.cookies?.refreshToken;

        if (typeof refreshToken !== 'string' || refreshToken.length === 0) {
            throw new UnauthorizedException('Refresh token is missing');
        }

        const result = await this.authService.refresh(refreshToken);

        response.cookie('refreshToken', result.refreshToken, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/api/auth',
            expires: result.refreshTokenExpiresAt,
        });

        return {
            accessToken: result.accessToken,
        };
    }

    @Post('logout')
    @HttpCode(HttpStatus.NO_CONTENT)
    @ApiCookieAuth()
    @ApiOperation({
        summary: 'Выход из аккаунта',
        description: 'Отзывает текущую сессию и удаляет refresh cookie',
    })
    @ApiNoContentResponse({
        description: 'Выход выполнен успешно',
    })
    @ApiForbiddenResponse({
        description: 'Недопустимый Origin',
    })
    async logout(
        @Req() request: Request,
        @Res({ passthrough: true }) response: Response,
    ): Promise<void> {
        const origin = request.get('origin');
        if (!origin || !getFrontendOrigins(this.config).includes(origin)) {
            throw new ForbiddenException('Invalid request origin');
        }

        const refreshToken: unknown = request.cookies?.refreshToken;

        if (typeof refreshToken === 'string' && refreshToken.length > 0) {
            await this.authService.logout(refreshToken);
        }

        response.clearCookie('refreshToken', {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'lax',
            path: '/api/auth',
        });
    }

    @Get('me')
    @UseGuards(JwtAuthGuard)
    @ApiBearerAuth('access-token')
    @ApiOperation({
        summary: 'Получение текущего пользователя',
    })
    @ApiOkResponse({
        description: 'Информация о текущем пользователе',
        type: AuthUserResponseDto,
    })
    @ApiUnauthorizedResponse({
        description: 'Access-токен отсутствует, истёк или недействителен',
    })
    getMe(@Req() request: AuthenticatedRequest) {
        return request.user;
    }
}
