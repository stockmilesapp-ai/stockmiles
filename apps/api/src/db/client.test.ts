import { describe, expect, it } from 'vitest';
import { connectionOptions } from './client.ts';

const HOSTED =
  'postgresql://postgres.ref:p%40ss@aws-1-ap-southeast-1.pooler.supabase.com:5432/postgres';

describe('connectionOptions', () => {
  it('uses no TLS for the local Docker database', () => {
    const local = 'postgres://stockmiles:stockmiles@localhost:5433/stockmiles_dev';
    expect(connectionOptions(local)).toEqual({ connectionString: local });
  });

  it('requires verified TLS for a hosted database and keeps the rest of the URL', () => {
    const options = connectionOptions(HOSTED);
    expect(options.connectionString).toBe(HOSTED);
    expect(options.ssl).toMatchObject({ rejectUnauthorized: true });
    expect(JSON.stringify(options.ssl)).toContain('BEGIN CERTIFICATE');
  });

  it.each([
    'sslmode=disable',
    'sslmode=no-verify',
    'ssl=false',
    'sslmode=require&uselibpqcompat=true',
  ])('does not let the URL weaken TLS with %s', (query) => {
    const options = connectionOptions(`${HOSTED}?${query}&application_name=api`);
    expect(options.connectionString).toBe(`${HOSTED}?application_name=api`);
    expect(options.ssl).toMatchObject({ rejectUnauthorized: true });
  });
});
