import { randomUUID } from 'node:crypto';
import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/common/prisma/prisma.service';

describe('Admin users (e2e)', () => {
    let app: INestApplication<App>;
    let prisma: PrismaService;
    let jwt: JwtService;
    const userIds: string[] = [];

    beforeAll(async () => {
        const moduleFixture = await Test.createTestingModule({ imports: [AppModule] }).compile();
        app = moduleFixture.createNestApplication();
        app.setGlobalPrefix('api');
        app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));
        prisma = app.get(PrismaService);
        jwt = app.get(JwtService);
        await app.init();
    });

    afterAll(async () => {
        try {
            if (userIds.length) {
                await prisma.user.deleteMany({ where: { id: { in: userIds } } });
            }
        } finally {
            await app?.close();
        }
    });

    async function createUser(name: string, email: string, role?: 'ADMIN' | 'USER') {
        const user = await prisma.user.create({
            data: { name, email, role, passwordHash: 'unused-in-this-test' },
        });
        userIds.push(user.id);
        return user;
    }

    it('requires authentication and the current administrator role', async () => {
        const user = await createUser('Regular user', `user-${randomUUID()}@example.com`);
        expect(user.role).toBe('USER');
        const token = await jwt.signAsync({ userId: user.id, email: user.email });

        await request(app.getHttpServer()).get('/api/admin/users').expect(401);
        await request(app.getHttpServer())
            .get('/api/admin/users')
            .auth(token, { type: 'bearer' })
            .expect(403);
    });

    it('searches and paginates users without exposing password hashes', async () => {
        const marker = randomUUID();
        const admin = await createUser('Administrator', `admin-${marker}@example.com`, 'ADMIN');
        const regular = await createUser(`Tester ${marker}`, `user-${randomUUID()}@example.com`);
        const token = await jwt.signAsync({ userId: admin.id, email: admin.email });
        const search = `/api/admin/users?search=${marker.toUpperCase()}&limit=1`;

        const firstPage = await request(app.getHttpServer())
            .get(search)
            .auth(token, { type: 'bearer' })
            .expect(200);
        const secondPage = await request(app.getHttpServer())
            .get(`${search}&page=2`)
            .auth(token, { type: 'bearer' })
            .expect(200);

        expect(firstPage.body.meta).toEqual({ total: 2, page: 1, limit: 1, totalPages: 2 });
        expect(secondPage.body.meta).toEqual({ total: 2, page: 2, limit: 1, totalPages: 2 });
        expect([...firstPage.body.data, ...secondPage.body.data]).toEqual(
            expect.arrayContaining(
                [admin, regular].map(({ id, name, email, role, createdAt }) => ({
                    id,
                    name,
                    email,
                    role,
                    createdAt: createdAt.toISOString(),
                })),
            ),
        );

        const admins = await request(app.getHttpServer())
            .get(`${search}&role=ADMIN`)
            .auth(token, { type: 'bearer' })
            .expect(200);
        expect(admins.body.meta.total).toBe(1);
        expect(admins.body.data[0].id).toBe(admin.id);

        await request(app.getHttpServer())
            .get('/api/admin/users?limit=101')
            .auth(token, { type: 'bearer' })
            .expect(400);
    });

    it('documents the admin users route and its query parameters in Swagger', () => {
        const document = SwaggerModule.createDocument(app, new DocumentBuilder().build());
        const operation = document.paths['/api/admin/users']?.get;

        expect(operation?.security).toEqual([{ 'access-token': [] }]);
        expect(operation?.parameters).toEqual(
            expect.arrayContaining(
                ['page', 'limit', 'search', 'role'].map((name) =>
                    expect.objectContaining({ name, in: 'query' }),
                ),
            ),
        );
        expect(Object.keys(operation?.responses ?? {})).toEqual(['200', '400', '401', '403']);
    });
});
