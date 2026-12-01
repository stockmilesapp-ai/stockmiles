import cookie from '@fastify/cookie';
import {
  type AuthConfigResponse,
  googleLoginRequest,
  type MeResponse,
  meResponse,
} from '@stockmiles/shared';
import type { FastifyInstance, FastifyReply } from 'fastify';
import type { JWTVerifyGetKey } from 'jose';
import type { Config } from '../config.ts';
import type { Db } from '../db/client.ts';
import { verifyGoogleToken } from './google.ts';
import { linkPlatformStaff } from './platformStaff.ts';
import {
  createSession,
  findSessionUser,
  renewSession,
  revokeSession,
  SESSION_COOKIE,
} from './sessions.ts';
import { saveGoogleUser } from './users.ts';

type AuthOptions = {
  config: Config;
  db: Db | undefined; // undefined when DATABASE_URL is not set
  keys: JWTVerifyGetKey; // Google's public keys; tests pass their own
};

// Same error shape as web.ts.
function sendError(reply: FastifyReply, status: number, code: string, message: string) {
  return reply.code(status).send({ error: { code, message } });
}

export async function authRoutes(app: FastifyInstance, { config, db, keys }: AuthOptions) {
  await app.register(cookie);

  function setSessionCookie(reply: FastifyReply, token: string, expiresAt: Date) {
    reply.setCookie(SESSION_COOKIE, token, {
      path: '/',
      httpOnly: true,
      secure: config.NODE_ENV === 'production',
      sameSite: 'lax',
      expires: expiresAt,
    });
  }

  // Public: the login page needs the client ID before anyone has signed in.
  app.get('/api/auth/config', async (): Promise<AuthConfigResponse> => {
    return { googleClientId: config.GOOGLE_CLIENT_ID ?? null };
  });

  app.post('/api/auth/google', async (request, reply) => {
    const clientId = config.GOOGLE_CLIENT_ID;
    if (!db || !clientId) {
      return sendError(reply, 503, 'SIGN_IN_UNAVAILABLE', 'Sign-in is not available');
    }

    const body = googleLoginRequest.safeParse(request.body);
    if (!body.success) return sendError(reply, 400, 'BAD_REQUEST', 'Invalid request');

    const profile = await verifyGoogleToken(body.data.credential, clientId, keys).catch(() => null);
    if (!profile) return sendError(reply, 401, 'INVALID_GOOGLE_TOKEN', 'Google sign-in failed');

    const saved = await saveGoogleUser(db, profile);
    if (!saved) return sendError(reply, 403, 'USER_SUSPENDED', 'This account is suspended');
    const user = await linkPlatformStaff(db, saved);

    const session = await createSession(db, {
      userId: user.id,
      userAgent: request.headers['user-agent'] ?? null,
      ipAddress: request.ip,
    });
    setSessionCookie(reply, session.token, session.expiresAt);
    const me: MeResponse = meResponse.parse({ user });
    return me;
  });

  // Who is signed in on this device? The app calls this every time it opens.
  app.get('/api/me', async (request, reply) => {
    reply.header('Cache-Control', 'no-store');
    if (!db) return sendError(reply, 503, 'SIGN_IN_UNAVAILABLE', 'Sign-in is not available');

    const token = request.cookies[SESSION_COOKIE];
    const user = token ? await findSessionUser(db, token) : null;
    if (!token || !user) return sendError(reply, 401, 'NOT_SIGNED_IN', 'Please sign in');

    const expiresAt = await renewSession(db, token);
    if (expiresAt) setSessionCookie(reply, token, expiresAt);

    const me: MeResponse = meResponse.parse({ user });
    return me;
  });

  // Safe to call twice, or when not signed in: the result is always "signed out".
  app.post('/api/auth/logout', async (request, reply) => {
    const token = request.cookies[SESSION_COOKIE];
    if (db && token) await revokeSession(db, token);
    reply.clearCookie(SESSION_COOKIE, { path: '/' });
    return reply.code(204).send();
  });
}
