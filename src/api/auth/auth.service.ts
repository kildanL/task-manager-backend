import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { PrismaService } from '../../common/prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { RegisterDto } from './dto/register.dto';
import * as argon2 from 'argon2';
import { LoginDto } from './dto/login.dto';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'node:crypto';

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
        // const lifetimeSeconds = 7 * 24 * 60 * 60;
        const lifetimeSeconds = 60;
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
}
