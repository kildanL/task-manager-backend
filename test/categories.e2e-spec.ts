import { randomUUID } from 'node:crypto';
import { Test } from '@nestjs/testing';
import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { ThrottlerGuard } from '@nestjs/throttler';
import * as argon2 from 'argon2';
import request from 'supertest';
import type { App } from 'supertest/types';

import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/common/prisma/prisma.service';

describe('Categories (e2e)', () => {
    let app: INestApplication<App>;
    let prisma: PrismaService;
    let jwt: JwtService;
    let passwordHash: string;
    let userId: string | undefined;
    let accessToken: string;

    jest.setTimeout(30_000);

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

        app.useGlobalPipes(
            new ValidationPipe({
                whitelist: true,
                transform: true,
            }),
        );

        const config = app.get(ConfigService);
        const databaseUrl = config.getOrThrow<string>('DATABASE_URL');

        if (new URL(databaseUrl).pathname !== '/task_manager_test') {
            throw new Error('Categories tests must use task_manager_test');
        }

        prisma = app.get(PrismaService);
        jwt = app.get(JwtService);

        await app.init();

        passwordHash = await argon2.hash('TestPassword123!');
    });

    beforeEach(async () => {
        const user = await prisma.user.create({
            data: {
                name: 'Category Tester',
                email: `categories-${randomUUID()}@example.com`,
                passwordHash,
            },
        });

        userId = user.id;

        accessToken = await jwt.signAsync({
            userId: user.id,
            email: user.email,
        });
    });

    afterEach(async () => {
        if (userId) {
            await prisma.user.deleteMany({
                where: {
                    id: userId,
                },
            });

            userId = undefined;
        }
    });

    afterAll(async () => {
        if (app) {
            await app.close();
        }
    });

    function createCategory() {
        return request(app.getHttpServer())
            .post('/api/categories')
            .auth(accessToken, { type: 'bearer' })
            .send({
                name: 'Работа',
                color: '#3B82F6',
                order: 5,
            })
            .expect(201);
    }

    it('creates a category with a trimmed name and default values', async () => {
        const response = await request(app.getHttpServer())
            .post('/api/categories')
            .auth(accessToken, { type: 'bearer' })
            .send({
                name: '  Учёба  ',
            })
            .expect(201);

        expect(response.body).toEqual({
            id: expect.any(String),
            name: 'Учёба',
            color: '#8B5CF6',
            order: 0,
            userId,
            createdAt: expect.any(String),
            updatedAt: expect.any(String),
        });

        const savedCategory = await prisma.category.findUnique({
            where: {
                id: response.body.id,
            },
        });

        expect(savedCategory).toMatchObject({
            name: 'Учёба',
            color: '#8B5CF6',
            order: 0,
            userId,
        });
    });

    it('updates the name and preserves omitted fields', async () => {
        const created = await createCategory();
        const categoryId = created.body.id;

        const updated = await request(app.getHttpServer())
            .patch(`/api/categories/${categoryId}`)
            .auth(accessToken, { type: 'bearer' })
            .send({
                name: 'Личные задачи',
            })
            .expect(200);

        expect(updated.body).toMatchObject({
            id: categoryId,
            name: 'Личные задачи',
            color: '#3B82F6',
            order: 5,
            userId,
        });

        const fetched = await request(app.getHttpServer())
            .get(`/api/categories/${categoryId}`)
            .auth(accessToken, { type: 'bearer' })
            .expect(200);

        expect(fetched.body).toEqual(updated.body);
    });

    it('returns a category by its ID', async () => {
        const created = await createCategory();

        const response = await request(app.getHttpServer())
            .get(`/api/categories/${created.body.id}`)
            .auth(accessToken, { type: 'bearer' })
            .expect(200);

        expect(response.body).toEqual(created.body);
    });
});
