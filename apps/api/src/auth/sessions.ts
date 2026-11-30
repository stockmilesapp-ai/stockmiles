import { createHash, randomBytes } from 'node:crypto';
import { and, eq, gt, isNull, lt, ne } from 'drizzle-orm';
import { v7 as uuidv7 } from 'uuid';
import type { Db } from '../db/client.ts';
import { sessions } from '../db/schema/sessions.ts';
import { users } from '../db/schema/users.ts';

export const SESSION_COOKIE = 'sm_session';

const SESSION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days
const RENEW_AFTER_MS = 5 * 60 * 1000; // 5 minutes

// The database stores only this hash, never the token itself.
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

type NewSession = {
  userId: string;
  userAgent: string | null;
  ipAddress: string | null;
};

// Saves the hash and returns the token once, for the cookie. It cannot be read back later.
export async function createSession(db: Db, input: NewSession) {
  const token = randomBytes(32).toString('base64url');
  const expiresAt = new Date(Date.now() + SESSION_MS);
  await db
    .insert(sessions)
    .values({ id: uuidv7(), tokenHash: hashToken(token), expiresAt, ...input });
  return { token, expiresAt };
}

// The signed-in user, or null when the session is unknown, expired, logged out,
// or the user has been suspended.
export async function findSessionUser(db: Db, token: string) {
  const [row] = await db
    .select({ user: users })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(
      and(
        eq(sessions.tokenHash, hashToken(token)),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, new Date()),
        ne(users.status, 'suspended'),
      ),
    );
  return row?.user ?? null;
}

// Logout: the row stays as history, but the token stops working at once.
export async function revokeSession(db: Db, token: string) {
  await db
    .update(sessions)
    .set({ revokedAt: new Date() })
    .where(and(eq(sessions.tokenHash, hashToken(token)), isNull(sessions.revokedAt)));
}

// Every use moves the expiry to 30 days from now. Writes at most once in 5 minutes,
// so an app that calls often does not fill the database with updates.
// Returns the new expiry, or null when there was nothing to renew.
export async function renewSession(db: Db, token: string) {
  const now = Date.now();
  const [row] = await db
    .update(sessions)
    .set({ lastSeenAt: new Date(now), expiresAt: new Date(now + SESSION_MS) })
    .where(
      and(
        eq(sessions.tokenHash, hashToken(token)),
        isNull(sessions.revokedAt),
        gt(sessions.expiresAt, new Date(now)),
        lt(sessions.lastSeenAt, new Date(now - RENEW_AFTER_MS)),
      ),
    )
    .returning({ expiresAt: sessions.expiresAt });
  return row?.expiresAt ?? null;
}
