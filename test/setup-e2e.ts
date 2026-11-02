import { config } from 'dotenv';
import { resolve } from 'node:path';

const result = config({
    path: resolve(process.cwd(), '.env.test'),
    override: true,
});

if (result.error) {
    throw result.error;
}

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
    throw new Error('DATABASE_URL is missing');
}

if (new URL(databaseUrl).pathname !== '/task_manager_test') {
    throw new Error('E2E tests must use task_manager_test');
}
