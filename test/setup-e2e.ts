import { config } from 'dotenv';
import { resolve } from 'node:path';

if (process.env.CI !== 'true') {
    const result = config({
        path: resolve(process.cwd(), '.env.test'),
        override: true,
    });

    if (result.error) {
        throw result.error;
    }
}

for (const name of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET', 'FRONTEND_ORIGIN']) {
    if (!process.env[name]) {
        throw new Error(`Missing test environment variable: ${name}`);
    }
}

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
    throw new Error('DATABASE_URL is missing');
}

if (new URL(databaseUrl).pathname !== '/task_manager_test') {
    throw new Error('E2E tests must use task_manager_test');
}

process.env.NODE_ENV = 'test';
