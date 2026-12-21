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

describe('Tasks (e2e)', () => {
    let app: INestApplication<App>;
    let prisma: PrismaService;
    let jwt: JwtService;
    let passwordHash: string;
    let userId: string;
    let accessToken: string;
    const createdUserIds: string[] = [];

    jest.setTimeout(30_000);

    beforeAll(async () => {
        const moduleFixture = await Test.createTestingModule({
            imports: [AppModule],
        })
            .overrideGuard(ThrottlerGuard)
            .useValue({ canActivate: () => true })
            .compile();

        app = moduleFixture.createNestApplication();
        app.setGlobalPrefix('api');
        app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

        const config = app.get(ConfigService);
        const databaseUrl = config.getOrThrow<string>('DATABASE_URL');

        if (new URL(databaseUrl).pathname !== '/task_manager_test') {
            throw new Error('Tasks tests must use task_manager_test');
        }

        prisma = app.get(PrismaService);
        jwt = app.get(JwtService);
        await app.init();
        passwordHash = await argon2.hash('TestPassword123!');
    });

    async function createUser() {
        const user = await prisma.user.create({
            data: {
                name: 'Task Tester',
                email: `tasks-${randomUUID()}@example.com`,
                passwordHash,
            },
        });

        createdUserIds.push(user.id);
        return user;
    }

    beforeEach(async () => {
        const user = await createUser();
        userId = user.id;
        accessToken = await jwt.signAsync({ userId, email: user.email });
    });

    afterEach(async () => {
        if (createdUserIds.length > 0) {
            await prisma.user.deleteMany({
                where: { id: { in: createdUserIds } },
            });
            createdUserIds.length = 0;
        }
    });

    afterAll(async () => {
        if (app) {
            await app.close();
        }
    });

    it('persists board order, rejects stale destinations and isolates users', async () => {
        const other = await createUser();
        const first = await prisma.task.create({ data: { userId, title: 'First' } });
        const second = await prisma.task.create({ data: { userId, title: 'Second' } });
        const foreign = await prisma.task.create({ data: { userId: other.id, title: 'Other' } });
        const move = (id: string, status: string, beforeId: string | null) =>
            request(app.getHttpServer())
                .patch(`/api/tasks/${id}/move`)
                .auth(accessToken, { type: 'bearer' })
                .send({ status, beforeId });

        await move(foreign.id, 'DONE', null).expect(404);
        await move(first.id, 'DONE', null).expect(204);
        await move(second.id, 'DONE', first.id).expect(204);
        await move(first.id, 'DONE', second.id).expect(204);
        await move(second.id, 'TODO', foreign.id).expect(409);
        const response = await request(app.getHttpServer())
            .get('/api/tasks?sortBy=position&order=asc&status=DONE')
            .auth(accessToken, { type: 'bearer' })
            .expect(200);
        expect(response.body.data.map((task: { id: string }) => task.id)).toEqual([
            first.id,
            second.id,
        ]);
    });

    it('creates a task with a trimmed title and default values', async () => {
        const response = await request(app.getHttpServer())
            .post('/api/tasks')
            .auth(accessToken, { type: 'bearer' })
            .send({ title: '  Изучить NestJS  ' })
            .expect(201);

        expect(response.body).toEqual({
            id: expect.any(String),
            title: 'Изучить NestJS',
            description: null,
            status: 'TODO',
            priority: 'MEDIUM',
            dueDate: null,
            categoryId: null,
            userId,
            createdAt: expect.any(String),
            updatedAt: expect.any(String),
            deletedAt: null,
        });

        const savedTask = await prisma.task.findUnique({
            where: { id: response.body.id },
        });

        expect(savedTask).toMatchObject({
            title: 'Изучить NestJS',
            description: null,
            status: 'TODO',
            priority: 'MEDIUM',
            categoryId: null,
            dueDate: null,
            deletedAt: null,
            userId,
        });
    });

    it('creates a task with its owner category and a date-only deadline', async () => {
        const category = await prisma.category.create({
            data: { name: 'Учёба', userId },
        });

        const response = await request(app.getHttpServer())
            .post('/api/tasks')
            .auth(accessToken, { type: 'bearer' })
            .send({
                title: 'Написать тесты',
                description: 'Проверить создание задачи',
                priority: 'HIGH',
                dueDate: '2026-11-20',
                categoryId: category.id,
            })
            .expect(201);

        expect(response.body).toMatchObject({
            id: expect.any(String),
            title: 'Написать тесты',
            description: 'Проверить создание задачи',
            status: 'TODO',
            priority: 'HIGH',
            dueDate: '2026-11-20',
            categoryId: category.id,
            userId,
        });

        const savedTask = await prisma.task.findUnique({
            where: { id: response.body.id },
        });

        expect(savedTask).toMatchObject({
            title: 'Написать тесты',
            description: 'Проверить создание задачи',
            status: 'TODO',
            priority: 'HIGH',
            dueDate: new Date('2026-11-20T00:00:00.000Z'),
            categoryId: category.id,
            userId,
        });
    });

    it('rejects another user category without saving a task', async () => {
        const otherUser = await createUser();
        const category = await prisma.category.create({
            data: { name: 'Чужая категория', userId: otherUser.id },
        });

        await request(app.getHttpServer())
            .post('/api/tasks')
            .auth(accessToken, { type: 'bearer' })
            .send({ title: 'Недопустимая задача', categoryId: category.id })
            .expect(404);

        const taskCount = await prisma.task.count({
            where: { userId: { in: [userId, otherUser.id] } },
        });

        expect(taskCount).toBe(0);
    });

    it('counts only active tasks of the authenticated user by status', async () => {
        const otherUser = await createUser();
        await prisma.task.createMany({
            data: [
                { title: 'To do', userId, status: 'TODO' },
                { title: 'In progress', userId, status: 'IN_PROGRESS' },
                { title: 'Done', userId, status: 'DONE' },
                { title: 'In trash', userId, status: 'TODO', deletedAt: new Date() },
                { title: 'Another user task', userId: otherUser.id, status: 'DONE' },
            ],
        });

        await request(app.getHttpServer())
            .get('/api/tasks/stats')
            .auth(accessToken, { type: 'bearer' })
            .expect(200, { total: 3, todo: 1, inProgress: 1, done: 1 });
    });
});
