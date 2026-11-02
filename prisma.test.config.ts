import { config } from 'dotenv';
import { defineConfig, env } from 'prisma/config';

const result = config({
    path: '.env.test',
    override: true,
});

if (result.error) {
    throw result.error;
}

const databaseUrl = env('DATABASE_URL');

if (new URL(databaseUrl).pathname !== '/task_manager_test') {
    throw new Error('Expected task_manager_test database');
}

export default defineConfig({
    schema: 'prisma/schema.prisma',
    migrations: {
        path: 'prisma/migrations',
    },
    datasource: {
        url: databaseUrl,
    },
});
