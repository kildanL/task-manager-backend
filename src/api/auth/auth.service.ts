import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { RegisterDto } from './dto/register.dto';
import * as argon2 from 'argon2';
import { LoginDto } from './dto/login.dto';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';
import { RefreshTokenPayload } from './types/auth.type';

@Injectable()
export class AuthService {
    constructor(
        private readonly prisma: PrismaService,
        private readonly jwtService: JwtService,
        private readonly config: ConfigService,
    ) {}

    async register(dto: RegisterDto) {
        const email = dto.email.trim().toLowerCase();

        const existingUser = await this.prisma.user.findUnique({
            where: { email },
        });

        if (existingUser) {
            throw new ConflictException('Email is already registered');
        }

        const passwordHash = await argon2.hash(dto.password, {
            type: argon2.argon2id,
        });

        const user = await this.prisma.user.create({
            data: {
                name: dto.name.trim(),
                email,
                passwordHash,
            },
            select: {
                id: true,
                name: true,
                email: true,
                createdAt: true,
            },
        });

        const accessToken = await this.jwtService.signAsync({
            userId: user.id,
            email: user.email,
        });

        return { user, accessToken };
    }

    async login(dto: LoginDto) {
        const email = dto.email.trim().toLowerCase();

        const user = await this.prisma.user.findUnique({
            where: { email },
        });

        if (!user) {
            throw new UnauthorizedException('Invalid email or password');
        }

        const passwordIsValid = await argon2.verify(user.passwordHash, dto.password);

        if (!passwordIsValid) {
            throw new UnauthorizedException('Invalid email or password');
        }

        const accessToken = await this.jwtService.signAsync({
            userId: user.id,
            email: user.email,
        });

        const session = await this.createSession(user.id);

        return {
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
            },
            accessToken,
            refreshToken: session.refreshToken,
            refreshTokenExpiresAt: session.expiresAt,
        };
    }

    private async createSession(userId: string) {
        const sessionId = randomUUID();
        // TODO: поменять срок жизни refresh token на 7 * 24 * 60 * 60
        const lifetimeSeconds = 60 * 60;
        const issuedAt = Math.floor(Date.now() / 1000);
        const expiresAtSeconds = issuedAt + lifetimeSeconds;

        const refreshToken = await this.jwtService.signAsync(
            {
                sub: userId,
                sid: sessionId,
                type: 'refresh',
                iat: issuedAt,
            },
            {
                secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
                algorithm: 'HS256',
                expiresIn: lifetimeSeconds,
                jwtid: randomUUID(),
            },
        );

        const refreshTokenHash = await argon2.hash(refreshToken, {
            type: argon2.argon2id,
        });

        const expiresAt = new Date(expiresAtSeconds * 1000);

        await this.prisma.session.create({
            data: {
                id: sessionId,
                userId,
                refreshTokenHash,
                expiresAt,
            },
        });

        return {
            refreshToken,
            expiresAt,
        };
    }

    async refresh(refreshToken: string) {
        const secret = this.config.getOrThrow<string>('JWT_REFRESH_SECRET');

        let _payload: Record<string, unknown>;

        try {
            _payload = await this.jwtService.verifyAsync(refreshToken, {
                secret,
                algorithms: ['HS256'],
            });
        } catch {
            throw new UnauthorizedException('Invalid refresh token');
        }

        if (
            _payload.type !== 'refresh' ||
            typeof _payload.sub !== 'string' ||
            typeof _payload.sid !== 'string' ||
            typeof _payload.exp !== 'number'
        ) {
            throw new UnauthorizedException('Invalid refresh token');
        }

        const session = await this.prisma.session.findUnique({
            where: {
                id: _payload.sid,
            },
            include: {
                user: {
                    select: {
                        id: true,
                        email: true,
                    },
                },
            },
        });

        if (
            !session ||
            session.userId !== _payload.sub ||
            session.revokeAt !== null ||
            session.expiresAt.getTime() <= Date.now()
        ) {
            throw new UnauthorizedException('Session is no longer active');
        }

        const matches = await argon2.verify(session.refreshTokenHash, refreshToken);

        if (!matches) {
            throw new UnauthorizedException('Invalid refresh token');
        }

        const issuedAt = Math.floor(Date.now() / 1000);
        const expiresAtSecond = Math.floor(session.expiresAt.getTime() / 1000);

        const remainingSeconds = expiresAtSecond - issuedAt;

        if (remainingSeconds <= 0) {
            throw new UnauthorizedException('Session has expired');
        }

        const newRefreshToken = await this.jwtService.signAsync(
            {
                sub: session.userId,
                sid: session.id,
                type: 'refresh',
                iat: issuedAt,
            },
            {
                secret,
                algorithm: 'HS256',
                expiresIn: remainingSeconds,
                jwtid: randomUUID(),
            },
        );

        const newRefreshTokenHash = await argon2.hash(newRefreshToken, {
            type: argon2.argon2id,
        });

        const accessToken = await this.jwtService.signAsync({
            userId: session.user.id,
            email: session.user.email,
        });

        const updated = await this.prisma.session.updateMany({
            where: {
                id: session.id,
                refreshTokenHash: session.refreshTokenHash,
                revokeAt: null,
                expiresAt: {
                    gt: new Date(),
                },
            },
            data: {
                refreshTokenHash: newRefreshTokenHash,
            },
        });

        if (updated.count !== 1) {
            throw new UnauthorizedException('Refresh token is no longer valid');
        }

        return {
            accessToken,
            refreshToken: newRefreshToken,
            refreshTokenExpiresAt: session.expiresAt,
        };
    }

    async logout(refreshToken: string): Promise<void> {
        let payload: RefreshTokenPayload;

        try {
            payload = await this.jwtService.verifyAsync<RefreshTokenPayload>(refreshToken, {
                secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
                algorithms: ['HS256'],
            });
        } catch {
            return;
        }

        if (
            payload.type !== 'refresh' ||
            typeof payload.sub !== 'string' ||
            typeof payload.sid !== 'string'
        ) {
            return;
        }

        const session = await this.prisma.session.findUnique({
            where: {
                id: payload.sid,
            },
            select: {
                userId: true,
                refreshTokenHash: true,
                revokeAt: true,
            },
        });

        if (!session || session.userId !== payload.sub || session.revokeAt !== null) {
            return;
        }

        const tokenMatches = await argon2.verify(session.refreshTokenHash, refreshToken);

        if (!tokenMatches) {
            return;
        }

        await this.prisma.session.updateMany({
            where: {
                id: payload.sid,
                userId: payload.sub,
                refreshTokenHash: session.refreshTokenHash,
                revokeAt: null,
            },
            data: {
                revokeAt: new Date(),
            },
        });
    }
}
