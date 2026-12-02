import { randomUUID } from 'node:crypto';
import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { buildApp } from '../app.ts';
import { loadConfig } from '../config.ts';
import { createDb, createPool } from '../db/client.ts';
import { sessions } from '../db/schema/sessions.ts';
import { users } from '../db/schema/users.ts';
import { PUBLIC_ROUTES, requireUser } from './guard.ts';
import { createSession, SESSION_COOKIE } from './sessions.ts';

// Local Docker test database. Never a hosted database.
const DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgres://stockmiles:stockmiles@localhost:5433/stockmiles_test';
const pool = createPool(DATABASE_URL);
const db = createDb(pool);

// A route added the way every future feature adds one: nothing marks it as protected.
const app = buildApp(loadConfig({ NODE_ENV: 'test', DATABASE_URL }));
app.get('/api/test/whoami', async (request) => ({ id: requireUser(request).id }));
app.post('/api/test/write', async () => ({ written: true }));

// Test files run in parallel on one database, so this one touches only its own user's rows.
const userId = randomUUID();

beforeAll(async () => {
  await db.insert(users).values({
    id: userId,
    googleSub: `guard-test-${userId}`,
    email: `guard-test-${userId}@example.com`,
    fullName: 'Shop Owner',
  });
});

beforeEach(async () => {
  await db.update(users).set({ status: 'active' }).where(eq(users.id, userId));
});

afterAll(async () => {
  await db.delete(sessions).where(eq(sessions.userId, userId));
  await db.delete(users).where(eq(users.id, userId));
  await app.close();
  await pool.end();
});

async function signIn(): Promise<string> {
  const { token } = await createSession(db, { userId, userAgent: null, ipAddress: null });
  return token;
}

function call(method: 'GET' | 'POST' | 'HEAD', url: string, token?: string) {
  return app.inject({ method, url, cookies: token ? { [SESSION_COOKIE]: token } : {} });
}

describe('auth guard', () => {
  it('lets a signed-in user through and tells the route who it is', async () => {
    const response = await call('GET', '/api/test/whoami', await signIn());
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ id: userId });
  });

  it.each([
    ['GET', '/api/test/whoami'],
    ['POST', '/api/test/write'],
  ] as const)('closes a new route by default: %s %s', async (method, url) => {
    const response = await call(method, url);
    expect(response.statusCode).toBe(401);
    expect(response.json().error.code).toBe('NOT_SIGNED_IN');
  });

  it('refuses an unknown token and a suspended user', async () => {
    expect((await call('GET', '/api/test/whoami', 'unknown')).statusCode).toBe(401);
    const token = await signIn();
    await db.update(users).set({ status: 'suspended' }).where(eq(users.id, userId));
    expect((await call('GET', '/api/test/whoami', token)).statusCode).toBe(401);
  });

  it.each([
    '/%61pi/test/whoami',
    '/api/test/%77hoami',
    '/api/test/whoami/',
    '/api/test/whoami?x=1',
  ])('cannot be passed by writing the path another way: %s', async (url) => {
    expect((await call('GET', url)).statusCode).toBe(401);
  });

  it('does not tell strangers which /api routes exist', async () => {
    expect((await call('GET', '/api/no-such-route')).statusCode).toBe(401);
  });

  it('keeps exactly these routes public', () => {
    expect([...PUBLIC_ROUTES].sort()).toEqual([
      'GET /api/auth/config',
      'GET /api/health',
      'GET /api/health/live',
      'POST /api/auth/google',
      'POST /api/auth/logout',
    ]);
  });

  it.each([
    ['GET', '/api/health', 200],
    ['HEAD', '/api/health/live', 200],
    ['GET', '/api/auth/config', 200],
    ['POST', '/api/auth/logout', 204],
  ] as const)('leaves public %s %s open', async (method, url, status) => {
    expect((await call(method, url)).statusCode).toBe(status);
  });

  it('a public path with another method is still closed', async () => {
    expect((await call('POST', '/api/health')).statusCode).toBe(401);
  });

  it('does not touch pages outside /api', async () => {
    expect((await call('GET', '/stores/123')).statusCode).toBe(404);
  });

  it('answers 503 for a closed route when the database is not configured', async () => {
    const unconfigured = buildApp(loadConfig({ NODE_ENV: 'test' }));
    unconfigured.get('/api/test/whoami', async () => ({}));
    try {
      expect((await unconfigured.inject({ url: '/api/test/whoami' })).statusCode).toBe(503);
    } finally {
      await unconfigured.close();
    }
  });
});
