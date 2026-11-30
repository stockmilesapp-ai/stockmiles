import { describe, expect, it } from 'vitest';
import { authConfigResponse, googleLoginRequest, meResponse } from '../index.ts';

const user = {
  id: '01936f5e-7c3a-7d4e-8f00-123456789abc', // UUIDv7
  email: 'owner@example.com',
  fullName: 'Shop Owner',
  firstName: null,
  lastName: null,
  avatarUrl: null,
  status: 'pending',
};

describe('googleLoginRequest', () => {
  it('needs a non-empty credential', () => {
    expect(googleLoginRequest.safeParse({ credential: 'token' }).success).toBe(true);
    expect(googleLoginRequest.safeParse({ credential: '' }).success).toBe(false);
    expect(googleLoginRequest.safeParse({}).success).toBe(false);
  });
});

describe('authConfigResponse', () => {
  it('allows null when sign-in is not configured, but not a missing field', () => {
    expect(authConfigResponse.safeParse({ googleClientId: null }).success).toBe(true);
    expect(authConfigResponse.safeParse({}).success).toBe(false);
  });
});

describe('meResponse', () => {
  it('accepts a user whose optional Google details are null', () => {
    expect(meResponse.parse({ user })).toEqual({ user });
  });

  it('drops fields that must not reach the browser', () => {
    const parsed = meResponse.parse({ user: { ...user, googleSub: '123' } });
    expect(parsed.user).not.toHaveProperty('googleSub');
  });

  it('rejects an unknown status', () => {
    expect(meResponse.safeParse({ user: { ...user, status: 'inactive' } }).success).toBe(false);
  });

  it('rejects a missing nullable field', () => {
    const { firstName: _, ...withoutFirstName } = user;
    expect(meResponse.safeParse({ user: withoutFirstName }).success).toBe(false);
  });
});
