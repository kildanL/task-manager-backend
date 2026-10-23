import { Test, TestingModule } from '@nestjs/testing';
import { AuthService } from './auth.service';
import { PrismaService } from '../../common/prisma/prisma.service';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { ConflictException } from '@nestjs/common';
import * as argon2 from 'argon2';

describe('AuthService', () => {
    let authService: AuthService;

    const prismaMock = {
        user: {
            findUnique: jest.fn(),
            create: jest.fn(),
        },
        session: {
            create: jest.fn(),
            findUnique: jest.fn(),
            updateMany: jest.fn(),
        },
    };

    const jwtServiceMock = {
        signAsync: jest.fn(),
        verifyAsync: jest.fn(),
    };

    const configServiceMock = {
        getOrThrow: jest.fn((key: string) => {
            if (key === 'JWT_ACCESS_SECRET') {
                return 'test-access-secret';
            }

            if (key === 'JWT_REFRESH_SECRET') {
                return 'test-refresh-secret';
            }

            throw new Error(`Unknown configuration key: ${key}`);
        }),
    };

    beforeEach(async () => {
        jest.resetAllMocks();

        const module: TestingModule = await Test.createTestingModule({
            providers: [
                AuthService,
                {
                    provide: PrismaService,
                    useValue: prismaMock,
                },
                {
                    provide: JwtService,
                    useValue: jwtServiceMock,
                },
                {
                    provide: ConfigService,
                    useValue: configServiceMock,
                },
            ],
        }).compile();

        authService = module.get<AuthService>(AuthService);
    });

    describe('register', () => {
        it('выбрасывает ConflictException, если email уже зарегистрирован', async () => {
            prismaMock.user.findUnique.mockResolvedValue({
                id: 'existing-user-id',
            });

            await expect(
                authService.register({
                    name: 'Иван',
                    email: 'user@example.com',
                    password: 'Password123!',
                }),
            ).rejects.toBeInstanceOf(ConflictException);

            expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
                where: {
                    email: 'user@example.com',
                },
            });

            expect(prismaMock.user.create).not.toHaveBeenCalled();
            expect(jwtServiceMock.signAsync).not.toHaveBeenCalled();
        });

        it('создаёт пользователя и возвращает access-токен', async () => {
            const createdUser = {
                id: 'user-id',
                name: 'Иван',
                email: 'user@example.com',
                createdAt: new Date(),
            };

            prismaMock.user.findUnique.mockResolvedValue(null);
            prismaMock.user.create.mockResolvedValue(createdUser);
            jwtServiceMock.signAsync.mockResolvedValue('access-token');

            const result = await authService.register({
                name: '  Иван  ',
                email: '  USER@example.com  ',
                password: 'Password123!',
            });

            expect(prismaMock.user.findUnique).toHaveBeenCalledWith({
                where: {
                    email: 'user@example.com',
                },
            });

            expect(prismaMock.user.create).toHaveBeenCalledWith({
                data: {
                    name: 'Иван',
                    email: 'user@example.com',
                    passwordHash: expect.any(String),
                },
                select: {
                    id: true,
                    name: true,
                    email: true,
                    createdAt: true,
                },
            });

            const createArguments = prismaMock.user.create.mock.calls[0][0];
            const passwordHash = createArguments.data.passwordHash;

            expect(passwordHash).not.toBe('Password123!');

            await expect(argon2.verify(passwordHash, 'Password123!')).resolves.toBe(true);

            expect(jwtServiceMock.signAsync).toHaveBeenCalledWith({
                userId: createdUser.id,
                email: createdUser.email,
            });

            expect(result).toEqual({
                user: createdUser,
                accessToken: 'access-token',
            });
        });
    });
});
