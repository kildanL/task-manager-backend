import { randomUUID } from 'node:crypto';
import { type INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import type { App } from 'supertest/types';
import { AppModule } from '../src/app.module';
import { PrismaService } from '../src/common/prisma/prisma.service';

describe('Admin (e2e)', () => {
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
        await request(app.getHttpServer()).get('/api/admin/tasks').expect(401);
        await request(app.getHttpServer())
            .get('/api/admin/tasks')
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

    it('lists tasks across owners, filters results and excludes trash', async () => {
        const marker = randomUUID();
        const admin = await createUser('Administrator', `admin-${marker}@example.com`, 'ADMIN');
        const owner = await createUser(`Owner ${marker}`, `owner-${marker}@example.com`);
        const category = await prisma.category.create({
            data: { name: 'Personal errands', userId: owner.id },
        });
        const title = `Review ${marker}`;
        const dueDate = new Date('2026-12-15T00:00:00.000Z');
        const first = await prisma.task.create({
            data: {
                title,
                userId: owner.id,
                categoryId: category.id,
                priority: 'HIGH',
                status: 'IN_PROGRESS',
                dueDate,
            },
        });
        const second = await prisma.task.create({ data: { title, userId: admin.id } });
        await prisma.task.create({
            data: { title, userId: owner.id, deletedAt: new Date() },
        });

        const token = await jwt.signAsync({ userId: admin.id, email: admin.email });
        const endpoint = '/api/admin/tasks';
        const requestTasks = () =>
            request(app.getHttpServer()).get(endpoint).auth(token, { type: 'bearer' });
        const search = marker.toUpperCase();
        const firstPage = await requestTasks().query({ search, limit: 1 }).expect(200);
        const secondPage = await requestTasks().query({ search, limit: 1, page: 2 }).expect(200);
        expect(firstPage.body.meta).toEqual({ total: 2, page: 1, limit: 1, totalPages: 2 });
        expect(secondPage.body.meta).toEqual({ total: 2, page: 2, limit: 1, totalPages: 2 });
        const tasks = [...firstPage.body.data, ...secondPage.body.data];
        expect(tasks.map((task) => task.id).sort()).toEqual([first.id, second.id].sort());
        expect(tasks.find((task) => task.id === second.id)).toMatchObject({
            category: null,
            dueDate: null,
        });

        const filtered = await requestTasks()
            .query({
                search,
                owner: owner.email.toUpperCase(),
                category: 'ERRANDS',
                status: 'IN_PROGRESS',
                priority: 'HIGH',
            })
            .expect(200);
        expect(filtered.body.data).toEqual([
            {
                id: first.id,
                title,
                status: 'IN_PROGRESS',
                priority: 'HIGH',
                dueDate: '2026-12-15',
                owner: { name: owner.name, email: owner.email },
                category: { name: category.name },
            },
        ]);
        expect(filtered.body.meta.total).toBe(1);
        await requestTasks().query({ status: 'INVALID' }).expect(400);
    });

    it('returns task details to an administrator and hides trashed tasks', async () => {
        const marker = randomUUID();
        const admin = await createUser('Administrator', `admin-${marker}@example.com`, 'ADMIN');
        const owner = await createUser('Task owner', `owner-${marker}@example.com`);
        const task = await prisma.task.create({
            data: { title: 'View task', description: 'Full task description', userId: owner.id },
        });
        const endpoint = `/api/admin/tasks/${task.id}`;
        const adminToken = await jwt.signAsync({ userId: admin.id, email: admin.email });
        const ownerToken = await jwt.signAsync({ userId: owner.id, email: owner.email });

        await request(app.getHttpServer()).get(endpoint).expect(401);
        await request(app.getHttpServer())
            .get(endpoint)
            .auth(ownerToken, { type: 'bearer' })
            .expect(403);
        await request(app.getHttpServer())
            .get('/api/admin/tasks/invalid')
            .auth(adminToken, { type: 'bearer' })
            .expect(400);
        await request(app.getHttpServer())
            .get(`/api/admin/tasks/${randomUUID()}`)
            .auth(adminToken, { type: 'bearer' })
            .expect(404);
        await request(app.getHttpServer())
            .get(endpoint)
            .auth(adminToken, { type: 'bearer' })
            .expect(200, {
                id: task.id,
                title: 'View task',
                description: 'Full task description',
                owner: { name: owner.name, email: owner.email },
                category: null,
                status: 'TODO',
                priority: 'MEDIUM',
                dueDate: null,
            });

        await prisma.task.update({ where: { id: task.id }, data: { deletedAt: new Date() } });
        await request(app.getHttpServer())
            .get(endpoint)
            .auth(adminToken, { type: 'bearer' })
            .expect(404);
    });

    it('updates task fields for an admin and refuses updates to tasks in trash', async () => {
        const marker = randomUUID();
        const admin = await createUser('Administrator', `admin-${marker}@example.com`, 'ADMIN');
        const owner = await createUser('Task owner', `owner-${marker}@example.com`);
        const category = await prisma.category.create({ data: { name: 'Work', userId: owner.id } });
        const task = await prisma.task.create({
            data: {
                title: 'Original task',
                description: 'Original description',
                dueDate: new Date('2026-12-21T00:00:00.000Z'),
                userId: owner.id,
                categoryId: category.id,
            },
        });
        const endpoint = `/api/admin/tasks/${task.id}`;
        const adminToken = await jwt.signAsync({ userId: admin.id, email: admin.email });
        const ownerToken = await jwt.signAsync({ userId: owner.id, email: owner.email });
        const updateAsAdmin = () =>
            request(app.getHttpServer()).patch(endpoint).auth(adminToken, { type: 'bearer' });

        await request(app.getHttpServer()).patch(endpoint).send({ title: 'Changed' }).expect(401);
        await request(app.getHttpServer())
            .patch(endpoint)
            .auth(ownerToken, { type: 'bearer' })
            .send({ title: 'Changed' })
            .expect(403);
        await updateAsAdmin().send({ title: '   ' }).expect(400);
        await updateAsAdmin().send({ dueDate: '2026-02-30' }).expect(400);

        const response = await updateAsAdmin()
            .send({
                title: '  Edited task  ',
                description: null,
                status: 'DONE',
                priority: 'HIGH',
                dueDate: null,
                userId: admin.id,
                categoryId: null,
            })
            .expect(200);
        expect(response.body).toEqual({
            id: task.id,
            title: 'Edited task',
            description: null,
            status: 'DONE',
            priority: 'HIGH',
            dueDate: null,
            owner: { name: owner.name, email: owner.email },
            category: { name: category.name },
        });
        const savedTask = await prisma.task.findUnique({ where: { id: task.id } });
        expect(savedTask).toMatchObject({
            title: 'Edited task',
            description: null,
            status: 'DONE',
            priority: 'HIGH',
            dueDate: null,
            userId: owner.id,
            categoryId: category.id,
        });

        await prisma.task.update({ where: { id: task.id }, data: { deletedAt: new Date() } });
        await updateAsAdmin().send({ title: 'Changed in trash' }).expect(404);
    });

    it('protects the current account and deletes another account with its data', async () => {
        const marker = randomUUID();
        const admin = await createUser('Administrator', `admin-${marker}@example.com`, 'ADMIN');
        const target = await createUser('Target user', `target-${marker}@example.com`);
        const category = await prisma.category.create({
            data: { name: 'Work', userId: target.id },
        });
        const task = await prisma.task.create({
            data: { title: 'Task to cascade', userId: target.id, categoryId: category.id },
        });
        const session = await prisma.session.create({
            data: { userId: target.id, refreshTokenHash: 'fixture-hash', expiresAt: new Date() },
        });
        const adminToken = await jwt.signAsync({ userId: admin.id, email: admin.email });
        const targetToken = await jwt.signAsync({ userId: target.id, email: target.email });
        const endpoint = `/api/admin/users/${target.id}`;

        await request(app.getHttpServer()).delete(endpoint).expect(401);
        await request(app.getHttpServer())
            .delete(endpoint)
            .auth(targetToken, { type: 'bearer' })
            .expect(403);
        await request(app.getHttpServer())
            .delete(`/api/admin/users/${admin.id}`)
            .auth(adminToken, { type: 'bearer' })
            .expect(409);
        expect(await prisma.user.count({ where: { id: admin.id } })).toBe(1);

        await request(app.getHttpServer())
            .delete(endpoint)
            .auth(adminToken, { type: 'bearer' })
            .expect(200, { id: target.id });
        await request(app.getHttpServer())
            .delete(endpoint)
            .auth(adminToken, { type: 'bearer' })
            .expect(404);

        const records = await Promise.all([
            prisma.user.findUnique({ where: { id: target.id } }),
            prisma.category.findUnique({ where: { id: category.id } }),
            prisma.task.findUnique({ where: { id: task.id } }),
            prisma.session.findUnique({ where: { id: session.id } }),
        ]);
        expect(records).toEqual([null, null, null, null]);
    });

    it('allows only an administrator to move a task to trash', async () => {
        const marker = randomUUID();
        const admin = await createUser('Administrator', `admin-${marker}@example.com`, 'ADMIN');
        const owner = await createUser('Task owner', `owner-${marker}@example.com`);
        const task = await prisma.task.create({
            data: { title: 'Task to trash', userId: owner.id },
        });
        const adminToken = await jwt.signAsync({ userId: admin.id, email: admin.email });
        const ownerToken = await jwt.signAsync({ userId: owner.id, email: owner.email });
        const endpoint = `/api/admin/tasks/${task.id}`;

        await request(app.getHttpServer()).delete(endpoint).expect(401);
        await request(app.getHttpServer())
            .delete(endpoint)
            .auth(ownerToken, { type: 'bearer' })
            .expect(403);
        await request(app.getHttpServer())
            .delete(endpoint)
            .auth(adminToken, { type: 'bearer' })
            .expect(200, { id: task.id });
        await request(app.getHttpServer())
            .delete(endpoint)
            .auth(adminToken, { type: 'bearer' })
            .expect(404);
        expect(await prisma.task.findUnique({ where: { id: task.id } })).toMatchObject({
            deletedAt: expect.any(Date),
            userId: owner.id,
        });
    });

    it('lists only trashed tasks across users, sorted by deletion date', async () => {
        const marker = randomUUID();
        const admin = await createUser('Administrator', `admin-${marker}@example.com`, 'ADMIN');
        const owner = await createUser('Task owner', `owner-${marker}@example.com`);
        const older = await prisma.task.create({
            data: {
                title: `Older ${marker}`,
                userId: admin.id,
                deletedAt: new Date('2026-12-01T10:00:00.000Z'),
            },
        });
        const deletedAt = new Date('2026-12-02T10:00:00.000Z');
        const newer = await prisma.task.create({
            data: { title: `Newer ${marker}`, userId: owner.id, deletedAt },
        });
        await prisma.task.create({ data: { title: `Active ${marker}`, userId: owner.id } });

        const endpoint = '/api/admin/tasks/trash';
        const adminToken = await jwt.signAsync({ userId: admin.id, email: admin.email });
        const ownerToken = await jwt.signAsync({ userId: owner.id, email: owner.email });
        await request(app.getHttpServer()).get(endpoint).expect(401);
        await request(app.getHttpServer())
            .get(endpoint)
            .auth(ownerToken, { type: 'bearer' })
            .expect(403);

        const requestTrash = () =>
            request(app.getHttpServer()).get(endpoint).auth(adminToken, { type: 'bearer' });
        const firstPage = await requestTrash()
            .query({ search: marker.toUpperCase(), limit: 1 })
            .expect(200);
        expect(firstPage.body).toEqual({
            data: [
                {
                    id: newer.id,
                    title: newer.title,
                    owner: { name: owner.name, email: owner.email },
                    deletedAt: deletedAt.toISOString(),
                },
            ],
            meta: { total: 2, page: 1, limit: 1, totalPages: 2 },
        });
        const secondPage = await requestTrash()
            .query({ search: marker, limit: 1, page: 2 })
            .expect(200);
        expect(secondPage.body.data).toEqual([expect.objectContaining({ id: older.id })]);
        await requestTrash().query({ limit: 101 }).expect(400);
    });

    it('restores a trashed task for an admin without changing its metadata', async () => {
        const marker = randomUUID();
        const admin = await createUser('Administrator', `admin-${marker}@example.com`, 'ADMIN');
        const owner = await createUser('Task owner', `owner-${marker}@example.com`);
        const category = await prisma.category.create({ data: { name: 'Work', userId: owner.id } });
        const task = await prisma.task.create({
            data: {
                title: `Restore ${marker}`,
                description: 'Task description',
                userId: owner.id,
                categoryId: category.id,
                status: 'DONE',
                priority: 'HIGH',
                dueDate: new Date('2026-12-15T00:00:00.000Z'),
                deletedAt: new Date(),
            },
        });
        const adminToken = await jwt.signAsync({ userId: admin.id, email: admin.email });
        const ownerToken = await jwt.signAsync({ userId: owner.id, email: owner.email });
        const endpoint = `/api/admin/tasks/${task.id}/restore`;

        await request(app.getHttpServer()).post(endpoint).expect(401);
        await request(app.getHttpServer())
            .post(endpoint)
            .auth(ownerToken, { type: 'bearer' })
            .expect(403);
        await request(app.getHttpServer())
            .post(endpoint)
            .auth(adminToken, { type: 'bearer' })
            .expect(200, {
                id: task.id,
                title: task.title,
                description: task.description,
                owner: { name: owner.name, email: owner.email },
                category: { name: category.name },
                status: 'DONE',
                priority: 'HIGH',
                dueDate: '2026-12-15',
            });
        await request(app.getHttpServer())
            .post(endpoint)
            .auth(adminToken, { type: 'bearer' })
            .expect(404);
        const restored = await prisma.task.findUnique({ where: { id: task.id } });
        expect(restored).toMatchObject({
            deletedAt: null,
            userId: owner.id,
            categoryId: category.id,
            status: 'DONE',
        });
        const [trash, active] = await Promise.all([
            request(app.getHttpServer())
                .get('/api/admin/tasks/trash')
                .query({ search: marker })
                .auth(adminToken, { type: 'bearer' })
                .expect(200),
            request(app.getHttpServer())
                .get('/api/admin/tasks')
                .query({ search: marker })
                .auth(adminToken, { type: 'bearer' })
                .expect(200),
        ]);
        expect(trash.body.data).toEqual([]);
        expect(active.body.data).toEqual([expect.objectContaining({ id: task.id })]);
    });

    it('lets only administrators permanently delete tasks from trash', async () => {
        const marker = randomUUID();
        const admin = await createUser('Administrator', `admin-${marker}@example.com`, 'ADMIN');
        const owner = await createUser('Task owner', `owner-${marker}@example.com`);
        const active = await prisma.task.create({
            data: { title: `Active ${marker}`, userId: owner.id },
        });
        const trashed = await prisma.task.create({
            data: { title: `Trashed ${marker}`, userId: owner.id, deletedAt: new Date() },
        });
        const adminToken = await jwt.signAsync({ userId: admin.id, email: admin.email });
        const ownerToken = await jwt.signAsync({ userId: owner.id, email: owner.email });
        const endpoint = `/api/admin/tasks/${trashed.id}/permanent`;

        await request(app.getHttpServer()).delete(endpoint).expect(401);
        await request(app.getHttpServer())
            .delete(endpoint)
            .auth(ownerToken, { type: 'bearer' })
            .expect(403);
        await request(app.getHttpServer())
            .delete(`/api/admin/tasks/${active.id}/permanent`)
            .auth(adminToken, { type: 'bearer' })
            .expect(404);
        expect(await prisma.task.findUnique({ where: { id: active.id } })).toMatchObject({
            deletedAt: null,
        });

        await request(app.getHttpServer())
            .delete(endpoint)
            .auth(adminToken, { type: 'bearer' })
            .expect(200, { id: trashed.id });
        expect(await prisma.task.findUnique({ where: { id: trashed.id } })).toBeNull();
        await request(app.getHttpServer())
            .delete(endpoint)
            .auth(adminToken, { type: 'bearer' })
            .expect(404);
        await request(app.getHttpServer())
            .post(`/api/admin/tasks/${trashed.id}/restore`)
            .auth(adminToken, { type: 'bearer' })
            .expect(404);
        const trash = await request(app.getHttpServer())
            .get('/api/admin/tasks/trash')
            .query({ search: marker })
            .auth(adminToken, { type: 'bearer' })
            .expect(200);
        expect(trash.body.data).toEqual([]);
    });

    it('lists categories across owners and counts only unfinished tasks outside trash', async () => {
        const marker = randomUUID();
        const admin = await createUser('Administrator', `admin-${marker}@example.com`, 'ADMIN');
        const owner = await createUser(`Category owner ${marker}`, `owner-${marker}@example.com`);
        const category = await prisma.category.create({
            data: { name: `Alpha ${marker}`, color: '#3B82F6', userId: owner.id },
        });
        const empty = await prisma.category.create({
            data: { name: `Beta ${marker}`, userId: admin.id },
        });
        const fields = { userId: owner.id, categoryId: category.id };
        await prisma.task.createMany({
            data: [
                { ...fields, title: 'To do', status: 'TODO' },
                { ...fields, title: 'In progress', status: 'IN_PROGRESS' },
                { ...fields, title: 'Done', status: 'DONE' },
                { ...fields, title: 'Trashed', status: 'TODO', deletedAt: new Date() },
                { title: 'Uncategorized', userId: owner.id },
            ],
        });

        const endpoint = '/api/admin/categories';
        const adminToken = await jwt.signAsync({ userId: admin.id, email: admin.email });
        const ownerToken = await jwt.signAsync({ userId: owner.id, email: owner.email });
        await request(app.getHttpServer()).get(endpoint).expect(401);
        await request(app.getHttpServer())
            .get(endpoint)
            .auth(ownerToken, { type: 'bearer' })
            .expect(403);

        const getCategories = () =>
            request(app.getHttpServer()).get(endpoint).auth(adminToken, { type: 'bearer' });
        const search = marker.toUpperCase();
        const firstPage = await getCategories().query({ search, limit: 1 }).expect(200);
        expect(firstPage.body).toEqual({
            data: [
                {
                    id: category.id,
                    name: category.name,
                    color: category.color,
                    owner: { name: owner.name, email: owner.email },
                    taskCount: 2,
                },
            ],
            meta: { total: 2, page: 1, limit: 1, totalPages: 2 },
        });
        const secondPage = await getCategories().query({ search, page: 2, limit: 1 }).expect(200);
        expect(secondPage.body.data).toEqual([
            expect.objectContaining({ id: empty.id, taskCount: 0 }),
        ]);
        for (const ownerFilter of [owner.name.toUpperCase(), owner.email.toUpperCase()]) {
            const filtered = await getCategories()
                .query({ search, owner: ownerFilter })
                .expect(200);
            expect(filtered.body.data).toEqual(firstPage.body.data);
            expect(filtered.body.meta.total).toBe(1);
        }
        await getCategories().query({ limit: 101 }).expect(400);
    });

    it('returns a user profile with counters scoped to that user', async () => {
        const marker = randomUUID();
        const admin = await createUser('Administrator', `admin-${marker}@example.com`, 'ADMIN');
        const user = await createUser('Target user', `user-${marker}@example.com`);
        const category = await prisma.category.create({ data: { name: 'Work', userId: user.id } });
        await prisma.task.createMany({
            data: [
                { title: 'Active', userId: user.id, categoryId: category.id },
                { title: 'Completed', userId: user.id, status: 'DONE' },
                { title: 'Trashed', userId: user.id, deletedAt: new Date() },
                { title: 'Another account task', userId: admin.id },
            ],
        });

        const endpoint = `/api/admin/users/${user.id}`;
        const adminToken = await jwt.signAsync({ userId: admin.id, email: admin.email });
        const userToken = await jwt.signAsync({ userId: user.id, email: user.email });
        await request(app.getHttpServer()).get(endpoint).expect(401);
        await request(app.getHttpServer())
            .get(endpoint)
            .auth(userToken, { type: 'bearer' })
            .expect(403);
        await request(app.getHttpServer())
            .get('/api/admin/users/invalid')
            .auth(adminToken, { type: 'bearer' })
            .expect(400);
        await request(app.getHttpServer())
            .get(`/api/admin/users/${randomUUID()}`)
            .auth(adminToken, { type: 'bearer' })
            .expect(404);
        await request(app.getHttpServer())
            .get(endpoint)
            .auth(adminToken, { type: 'bearer' })
            .expect(200, {
                id: user.id,
                name: user.name,
                email: user.email,
                role: user.role,
                createdAt: user.createdAt.toISOString(),
                categoryCount: 1,
                activeTaskCount: 2,
                trashedTaskCount: 1,
            });
        const adminProfile = await request(app.getHttpServer())
            .get(`/api/admin/users/${admin.id}`)
            .auth(adminToken, { type: 'bearer' })
            .expect(200);
        expect(adminProfile.body).toMatchObject({
            categoryCount: 0,
            activeTaskCount: 1,
            trashedTaskCount: 0,
        });
    });

    it('summarizes all accounts and counts trashed tasks separately from task statuses', async () => {
        const marker = randomUUID();
        const admin = await createUser('Administrator', `admin-${marker}@example.com`, 'ADMIN');
        const token = await jwt.signAsync({ userId: admin.id, email: admin.email });
        const endpoint = '/api/admin/stats';
        const countStats = () =>
            request(app.getHttpServer()).get(endpoint).auth(token, { type: 'bearer' });
        const baseline = (await countStats().expect(200)).body;

        const user = await createUser('Task owner', `owner-${marker}@example.com`);
        const userToken = await jwt.signAsync({ userId: user.id, email: user.email });
        await prisma.category.create({ data: { name: 'Work', userId: user.id } });
        await prisma.task.createMany({
            data: [
                { title: 'To do', userId: user.id, status: 'TODO' },
                { title: 'In progress', userId: admin.id, status: 'IN_PROGRESS' },
                { title: 'Done', userId: user.id, status: 'DONE' },
                { title: 'Trashed to do', userId: user.id, status: 'TODO', deletedAt: new Date() },
                { title: 'Trashed done', userId: admin.id, status: 'DONE', deletedAt: new Date() },
            ],
        });

        await request(app.getHttpServer()).get(endpoint).expect(401);
        await request(app.getHttpServer())
            .get(endpoint)
            .auth(userToken, { type: 'bearer' })
            .expect(403);
        await countStats().expect(200, {
            users: baseline.users + 1,
            categories: baseline.categories + 1,
            tasks: {
                total: baseline.tasks.total + 3,
                todo: baseline.tasks.todo + 1,
                inProgress: baseline.tasks.inProgress + 1,
                done: baseline.tasks.done + 1,
            },
            trash: baseline.trash + 2,
        });
    });

    it('documents the admin lists and actions in Swagger', () => {
        const document = SwaggerModule.createDocument(app, new DocumentBuilder().build());
        const stats = document.paths['/api/admin/stats']?.get;
        expect(stats?.security).toEqual([{ 'access-token': [] }]);
        expect(Object.keys(stats?.responses ?? {})).toEqual(['200', '401', '403']);
        const user = document.paths['/api/admin/users/{id}']?.get;
        expect(user?.security).toEqual([{ 'access-token': [] }]);
        expect(Object.keys(user?.responses ?? {})).toEqual(['200', '400', '401', '403', '404']);
        const categories = document.paths['/api/admin/categories']?.get;
        expect(categories?.security).toEqual([{ 'access-token': [] }]);
        expect(categories?.parameters).toEqual(
            expect.arrayContaining(
                ['page', 'limit', 'search', 'owner'].map((name) =>
                    expect.objectContaining({ name, in: 'query' }),
                ),
            ),
        );
        const trash = document.paths['/api/admin/tasks/trash']?.get;
        expect(trash?.security).toEqual([{ 'access-token': [] }]);
        const restore = document.paths['/api/admin/tasks/{id}/restore']?.post;
        expect(restore?.security).toEqual([{ 'access-token': [] }]);
        expect(Object.keys(restore?.responses ?? {})).toEqual(['200', '400', '401', '403', '404']);
        const permanent = document.paths['/api/admin/tasks/{id}/permanent']?.delete;
        expect(permanent?.security).toEqual([{ 'access-token': [] }]);
        expect(Object.keys(permanent?.responses ?? {})).toEqual([
            '200',
            '400',
            '401',
            '403',
            '404',
        ]);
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
        const tasks = document.paths['/api/admin/tasks']?.get;
        expect(tasks?.security).toEqual([{ 'access-token': [] }]);
        expect(tasks?.parameters).toEqual(
            expect.arrayContaining(
                ['page', 'limit', 'search', 'owner', 'category', 'status', 'priority'].map((name) =>
                    expect.objectContaining({ name, in: 'query' }),
                ),
            ),
        );
        const task = document.paths['/api/admin/tasks/{id}']?.get;
        expect(task?.security).toEqual([{ 'access-token': [] }]);
        expect(Object.keys(task?.responses ?? {})).toEqual(['200', '400', '401', '403', '404']);
        const update = document.paths['/api/admin/tasks/{id}']?.patch;
        expect(update?.security).toEqual([{ 'access-token': [] }]);
        expect(Object.keys(update?.responses ?? {})).toEqual(['200', '400', '401', '403', '404']);
        const removeUser = document.paths['/api/admin/users/{id}']?.delete;
        expect(removeUser?.security).toEqual([{ 'access-token': [] }]);
        expect(removeUser?.responses['409']).toBeDefined();
        expect(document.paths['/api/admin/tasks/{id}']?.delete?.security).toEqual([
            { 'access-token': [] },
        ]);
    });
});
