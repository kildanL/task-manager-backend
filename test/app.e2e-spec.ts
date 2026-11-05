import { Test } from '@nestjs/testing';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { PrismaService } from '../src/common/prisma/prisma.service';
import { ConfigService } from '@nestjs/config';
import cookieParser from 'cookie-parser';
import * as argon2 from 'argon2';
import { ThrottlerGuard } from '@nestjs/throttler';

describe('Auth (e2e)', () => {
    let app: INestApplication<App> | undefined;
    let prisma: PrismaService;

    jest.setTimeout(30_000);

    function assertTestDatabase() {
        if (!app) {
            throw new Error('Test application is not initialized');
        }

        const config = app.get(ConfigService);
        const databaseUrl = config.getOrThrow<string>('DATABASE_URL');

        if (new URL(databaseUrl).pathname !== '/task_manager_test') {
            throw new Error('Refusing to clear a non-test database');
        }
    }

    beforeAll(async () => {
        const moduleFixture = await Test.createTestingModule({
            imports: [AppModule],
        })
            .overrideGuard(ThrottlerGuard)
            .useValue({
                canActivate: () => true,
            })
            .compile();

        app = moduleFixture.createNestApplication();

        app.setGlobalPrefix('api');

        app.use(cookieParser());

        app.useGlobalPipes(
            new ValidationPipe({
                whitelist: true,
                transform: true,
            }),
        );

        prisma = app.get(PrismaService);

        assertTestDatabase();

        await app.init();
    });

    beforeEach(async () => {
        assertTestDatabase();

        await prisma.user.deleteMany();
    });

    afterAll(async () => {
        if (app) {
            await app.close();
        }
    });

    it('POST /auth/register creates a user', async () => {
        const registration = {
            name: 'Test User',
            email: 'registration@example.com',
            password: 'Password123!',
        };

        const response = await request(app!.getHttpServer())
            .post('/api/auth/register')
            .send(registration)
            .expect(201);

        expect(response.body).toEqual({
            user: {
                id: expect.any(String),
                name: registration.name,
                email: registration.email,
                createdAt: expect.any(String),
            },
            accessToken: expect.any(String),
        });

        expect(response.body.accessToken.length).toBeGreaterThan(0);
        expect(response.body.user).not.toHaveProperty('password');
        expect(response.body.user).not.toHaveProperty('passwordHash');

        const savedUser = await prisma.user.findUnique({
            where: {
                email: registration.email,
            },
        });

        expect(savedUser).not.toBeNull();
        expect(savedUser!.id).toBe(response.body.user.id);

        const passwordMatches = await argon2.verify(savedUser!.passwordHash, registration.password);

        expect(passwordMatches).toBe(true);
    });
});
