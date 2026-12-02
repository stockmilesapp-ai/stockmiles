import cookie from '@fastify/cookie';
import type { HealthResponse } from '@stockmiles/shared';
import Fastify, { type FastifyError } from 'fastify';
import type { JWTVerifyGetKey } from 'jose';
import { googleKeys } from './auth/google.ts';
import { registerAuthGuard } from './auth/guard.ts';
import { authRoutes } from './auth/routes.ts';
import type { Config } from './config.ts';
import { createDb, createPool } from './db/client.ts';
import { registerWebApp } from './web.ts';

// Builds the Fastify app without starting it. server.ts starts it;
// tests call buildApp() and use app.inject() instead of a real port.
export function buildApp(config: Config, keys: JWTVerifyGetKey = googleKeys) {
  const app = Fastify({
    logger:
      config.NODE_ENV === 'test'
        ? false
        : {
            level: config.LOG_LEVEL,
            transport: config.NODE_ENV === 'development' ? { target: 'pino-pretty' } : undefined,
          },
    trustProxy: config.NODE_ENV === 'production',
  });

  // Details of a server error (SQL, values) go to our log, never to the browser.
  app.setErrorHandler<FastifyError>((error, request, reply) => {
    const status = error.statusCode ?? 500;
    if (status < 500) {
      return reply.code(status).send({ error: { code: 'BAD_REQUEST', message: error.message } });
    }
    request.log.error({ err: error.cause ?? error }, 'request failed');
    return reply
      .code(500)
      .send({ error: { code: 'INTERNAL_ERROR', message: 'Something went wrong' } });
  });

  const pool = config.DATABASE_URL ? createPool(config.DATABASE_URL) : undefined;
  // An idle connection can drop (database restart, network). Without this listener
  // Node treats the error as unhandled and the whole server crashes.
  pool?.on('error', (error) => app.log.error({ err: error }, 'idle database connection failed'));
  // Close database connections when the server stops (and when a test closes the app).
  app.addHook('onClose', async () => {
    await pool?.end();
  });

  const db = pool ? createDb(pool) : undefined;
  // Every /api route needs a signed-in user unless guard.ts lists it as public.
  app.register(cookie);
  app.after(() => registerAuthGuard(app, db));

  // Liveness: "the server process is up". Never touches the database, so the
  // hosting platform's health check neither restarts the app during a database
  // outage nor hammers the database with login attempts (Render checks every few seconds).
  app.get('/api/health/live', async () => ({ status: 'ok' as const }));

  // Full status for people and the web page, including the database.
  app.get('/api/health', async (request, reply): Promise<HealthResponse> => {
    if (!pool) return { status: 'ok', db: 'not_configured' };
    try {
      await pool.query('select 1');
      return { status: 'ok', db: 'ok' };
    } catch (error) {
      request.log.error({ err: error }, 'database health check failed');
      reply.code(503);
      return { status: 'ok', db: 'error' };
    }
  });

  app.register(authRoutes, { config, db, keys });

  // Set only in the Docker image. In development Vite serves the web app.
  if (config.WEB_DIST_DIR) {
    registerWebApp(app, config.WEB_DIST_DIR);
  }

  return app;
}
