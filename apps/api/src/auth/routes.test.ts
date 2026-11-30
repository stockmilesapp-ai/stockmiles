import { describe, expect, it } from 'vitest';
import { buildApp } from '../app.ts';
import { loadConfig } from '../config.ts';

const CLIENT_ID = 'test.apps.googleusercontent.com';

describe('GET /api/auth/config', () => {
  it.each([
    ['the client ID', { GOOGLE_CLIENT_ID: CLIENT_ID }, CLIENT_ID],
    ['null when sign-in is not configured', {}, null],
  ])('returns %s', async (_case, env, googleClientId) => {
    const app = buildApp(loadConfig({ NODE_ENV: 'test', ...env }));
    try {
      const response = await app.inject({ url: '/api/auth/config' });
      expect(response.statusCode).toBe(200);
      expect(response.json()).toEqual({ googleClientId });
    } finally {
      await app.close();
    }
  });
});
