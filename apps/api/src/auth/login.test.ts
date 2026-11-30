import { randomUUID } from 'node:crypto';
import { meResponse } from '@stockmiles/shared';
import { eq, inArray, like } from 'drizzle-orm';
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from 'jose';
import { afterAll, describe, expect, it } from 'vitest';
import { buildApp } from '../app.ts';
import { loadConfig } from '../config.ts';
import { createDb, createPool } from '../db/client.ts';
import { sessions } from '../db/schema/sessions.ts';
import { users } from '../db/schema/users.ts';
import { hashToken, SESSION_COOKIE } from './sessions.ts';

// Local Docker test database. Never a hosted database.
const DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgres://stockmiles:stockmiles@localhost:5433/stockmiles_test';
const CLIENT_ID = 'test.apps.googleusercontent.com';
const ENV = { NODE_ENV: 'test', DATABASE_URL, GOOGLE_CLIENT_ID: CLIENT_ID };

// Our own key pair stands in for Google's, so the tests need no network.
const google = await generateKeyPair('RS256');
const publicJwk = { ...(await exportJWK(google.publicKey)), kid: 'test', alg: 'RS256' };
const keys = createLocalJWKSet({ keys: [publicJwk] });

const pool = createPool(DATABASE_URL);
const db = createDb(pool);
const app = buildApp(loadConfig(ENV), keys);

// Test files run in parallel on one database, so each one touches only its own rows.
const PREFIX = 'login-test-';
const newSub = () => PREFIX + randomUUID();

function signToken(sub: string, { aud = CLIENT_ID, email = `${sub}@example.com` } = {}) {
  return new SignJWT({ email, email_verified: true, name: 'Shop Owner' })
    .setProtectedHeader({ alg: 'RS256', kid: 'test' })
    .setIssuer('https://accounts.google.com')
    .setAudience(aud)
    .setSubject(sub)
    .setExpirationTime('1h')
    .sign(google.privateKey);
}

function login(payload: object, target = app, headers = {}) {
  return target.inject({ method: 'POST', url: '/api/auth/google', payload, headers });
}

async function findUser(sub: string) {
  const [user] = await db.select().from(users).where(eq(users.googleSub, sub));
  return user;
}

async function findSessions(sub: string) {
  const user = await findUser(sub);
  return user ? db.select().from(sessions).where(eq(sessions.userId, user.id)) : [];
}

afterAll(async () => {
  const mine = like(users.googleSub, `${PREFIX}%`);
  const myIds = db.select({ id: users.id }).from(users).where(mine);
  await db.delete(sessions).where(inArray(sessions.userId, myIds));
  await db.delete(users).where(mine);
  await app.close();
  await pool.end();
});

describe('POST /api/auth/google', () => {
  it('signs in a new user as pending and returns only what the browser needs', async () => {
    const sub = newSub();
    const response = await login({ credential: await signToken(sub) });
    expect(response.statusCode).toBe(200);
    expect(meResponse.parse(response.json()).user.status).toBe('pending');
    expect(response.body).not.toContain('googleSub');
  });

  it('puts the token in an HttpOnly cookie and only its hash in the database', async () => {
    const sub = newSub();
    const response = await login({ credential: await signToken(sub) });
    const cookie = response.cookies.find(({ name }) => name === SESSION_COOKIE);
    expect(cookie).toMatchObject({ httpOnly: true, sameSite: 'Lax', path: '/' });
    expect(cookie?.secure).toBeUndefined(); // plain HTTP on a developer's machine
    const token = cookie?.value ?? '';
    expect(await findSessions(sub)).toMatchObject([{ tokenHash: hashToken(token) }]);
    expect(response.body).not.toContain(token);
  });

  it('in production sends the cookie over HTTPS only and records the visitor address', async () => {
    const production = { ...ENV, NODE_ENV: 'production', LOG_LEVEL: 'fatal' };
    const productionApp = buildApp(loadConfig(production), keys);
    try {
      const sub = newSub();
      const response = await login({ credential: await signToken(sub) }, productionApp, {
        'x-forwarded-for': '203.0.113.9',
      });
      expect(response.cookies).toMatchObject([{ name: SESSION_COOKIE, secure: true }]);
      expect(await findSessions(sub)).toMatchObject([{ ipAddress: '203.0.113.9' }]);
    } finally {
      await productionApp.close();
    }
  });

  it('gives each login its own session for the same user', async () => {
    const sub = newSub();
    await login({ credential: await signToken(sub) });
    await login({ credential: await signToken(sub) });
    expect(await findSessions(sub)).toHaveLength(2);
  });

  it('answers 401 for a token made for another app, and saves nothing', async () => {
    const sub = newSub();
    const credential = await signToken(sub, { aud: 'other.apps.googleusercontent.com' });
    const response = await login({ credential });
    expect(response.statusCode).toBe(401);
    expect(response.cookies).toEqual([]);
    expect(await findUser(sub)).toBeUndefined();
  });

  it('answers 403 for a suspended user, without a session', async () => {
    const sub = newSub();
    await login({ credential: await signToken(sub) });
    await db.update(users).set({ status: 'suspended' }).where(eq(users.googleSub, sub));
    const response = await login({ credential: await signToken(sub) });
    expect(response.statusCode).toBe(403);
    expect(response.cookies).toEqual([]);
    expect(await findSessions(sub)).toHaveLength(1);
  });

  it('answers 400 for a missing credential and for broken JSON', async () => {
    expect((await login({})).statusCode).toBe(400);
    const broken = await app.inject({
      method: 'POST',
      url: '/api/auth/google',
      headers: { 'content-type': 'application/json' },
      payload: '{',
    });
    expect(broken.statusCode).toBe(400);
    expect(broken.json().error.code).toBe('BAD_REQUEST');
  });

  it('answers 503 when the database or the client ID is not configured', async () => {
    for (const env of [{ GOOGLE_CLIENT_ID: CLIENT_ID }, { DATABASE_URL }]) {
      const unconfigured = buildApp(loadConfig({ NODE_ENV: 'test', ...env }), keys);
      try {
        expect((await login({ credential: 'x' }, unconfigured)).statusCode).toBe(503);
      } finally {
        await unconfigured.close();
      }
    }
  });

  it('hides database details when something fails', async () => {
    // Another Google account with the same email: the unique constraint refuses it.
    const email = `${newSub()}@example.com`;
    await login({ credential: await signToken(newSub(), { email }) });
    const response = await login({ credential: await signToken(newSub(), { email }) });
    expect(response.statusCode).toBe(500);
    expect(response.json()).toEqual({
      error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' },
    });
  });
});
