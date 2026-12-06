import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import { env } from '../config/env.js';
import * as schema from './schema/index.js';

const queryClient = postgres(env.DATABASE_URL, {
  max: env.NODE_ENV === 'production' ? 10 : 5,
});

export const db = drizzle(queryClient, { schema });
export type Database = typeof db;

export async function closeDatabase(): Promise<void> {
  await queryClient.end();
}
