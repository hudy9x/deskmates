import type { Database } from 'better-sqlite3';
import { betterAuth } from 'better-auth';
import { getMigrations } from 'better-auth/db/migration';
import { MIN_PASSWORD } from '@vo/shared';
import type { Env } from './env.ts';

/** Tài khoản web. Máy của member không dùng tài khoản này, máy kết nối bằng mã đội. */
export async function createAuth(sqlite: Database, env: Env) {
  const options = {
    database: sqlite, baseURL: env.appUrl, secret: env.secret, telemetry: { enabled: false },
    trustedOrigins: env.dev ? ['http://localhost:5175'] : [],
    emailAndPassword: { enabled: true, minPasswordLength: MIN_PASSWORD },
    session: { expiresIn: 60 * 60 * 24 * 30 },
  };
  await (await getMigrations(options)).runMigrations();
  return betterAuth(options);
}
export type Auth = Awaited<ReturnType<typeof createAuth>>;
export const hasOwner = (sqlite: Database) => !!sqlite.prepare('select 1 from "user" limit 1').get();
export const hasEmail = (sqlite: Database, email: string) => !!sqlite.prepare('select 1 from "user" where lower("email") = lower(?)').get(email);
