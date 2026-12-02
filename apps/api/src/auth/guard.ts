import type { FastifyInstance, FastifyRequest } from 'fastify';
import type { Db } from '../db/client.ts';
import type { users } from '../db/schema/users.ts';
import { findSessionUser, SESSION_COOKIE } from './sessions.ts';

type User = typeof users.$inferSelect;

declare module 'fastify' {
  interface FastifyRequest {
    // Set by the guard for every /api route that is not public.
    user: User | null;
  }
}

// The only /api routes anyone can call without signing in. Every other /api
// route, including ones added later and unknown ones, needs a signed-in user.
export const PUBLIC_ROUTES: ReadonlySet<string> = new Set([
  'GET /api/health',
  'GET /api/health/live',
  'GET /api/auth/config',
  'POST /api/auth/google',
  'POST /api/auth/logout', // must work when the session is already gone
]);

function isPublic(request: FastifyRequest): boolean {
  const method = request.method === 'HEAD' ? 'GET' : request.method;
  return PUBLIC_ROUTES.has(`${method} ${request.routeOptions.url}`);
}

// Register after @fastify/cookie, so the cookie is already read.
export function registerAuthGuard(app: FastifyInstance, db: Db | undefined) {
  app.decorateRequest('user', null);

  app.addHook('onRequest', async (request, reply) => {
    // Both the raw URL and the matched route: /%61pi/... reaches the same handler as
    // /api/..., and an unknown /api path may match the web app's catch-all route.
    const route = request.routeOptions.url ?? '';
    const isApi = request.url.startsWith('/api/') || route.startsWith('/api/');
    if (!isApi || isPublic(request)) return;
    // Answers about who is signed in must never come from a cache.
    reply.header('Cache-Control', 'no-store');
    if (!db) {
      return reply
        .code(503)
        .send({ error: { code: 'SIGN_IN_UNAVAILABLE', message: 'Sign-in is not available' } });
    }
    const token = request.cookies[SESSION_COOKIE];
    const user = token ? await findSessionUser(db, token) : null;
    if (!user) {
      return reply.code(401).send({ error: { code: 'NOT_SIGNED_IN', message: 'Please sign in' } });
    }
    request.user = user;
  });
}

// For handlers of non-public routes: the guard has already checked the session.
export function requireUser(request: FastifyRequest): User {
  if (!request.user) throw new Error(`${request.routeOptions.url} is public but needs a user`);
  return request.user;
}
