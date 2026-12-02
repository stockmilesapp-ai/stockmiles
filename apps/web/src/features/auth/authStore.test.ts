import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { request, type User } from './api.ts';
import { useAuthStore } from './authStore.ts';

const user: User = {
  id: '01936f2e-7d3c-7b1a-9c55-2f3a4b5c6d7e',
  email: 'owner@example.com',
  fullName: 'Shop Owner',
  firstName: null,
  lastName: null,
  avatarUrl: null,
  status: 'pending',
};

function answer(status: number, body?: unknown) {
  vi.stubGlobal(
    'fetch',
    async () => new Response(body === undefined ? null : JSON.stringify(body), { status }),
  );
}
function goOffline() {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
}

const store = () => useAuthStore.getState();

beforeEach(() => useAuthStore.setState({ auth: { status: 'checking' } }));
afterEach(() => vi.unstubAllGlobals());

describe('load', () => {
  it('finds the signed-in user', async () => {
    answer(200, { user });
    await store().load();
    expect(store().auth).toEqual({ status: 'signedIn', user });
  });

  it('knows when nobody is signed in', async () => {
    answer(401, { error: { code: 'NOT_SIGNED_IN', message: 'x' } });
    await store().load();
    expect(store().auth).toEqual({ status: 'signedOut' });
  });

  it('without a connection says failed, never signed out', async () => {
    goOffline();
    await store().load();
    expect(store().auth).toMatchObject({
      status: 'failed',
      message: expect.stringContaining('connection'),
    });
  });

  it('works again after a failure', async () => {
    goOffline();
    await store().load();
    answer(200, { user });
    await store().load();
    expect(store().auth.status).toBe('signedIn');
  });
});

describe('signIn', () => {
  it('remembers the user', async () => {
    answer(200, { user });
    await store().signIn('google-token');
    expect(store().auth).toEqual({ status: 'signedIn', user });
  });

  it('when refused, stays signed out and passes on the error', async () => {
    useAuthStore.setState({ auth: { status: 'signedOut' } });
    answer(403, { error: { code: 'USER_SUSPENDED', message: 'x' } });
    await expect(store().signIn('google-token')).rejects.toMatchObject({ code: 'USER_SUSPENDED' });
    expect(store().auth).toEqual({ status: 'signedOut' });
  });
});

describe('signOut', () => {
  beforeEach(() => useAuthStore.setState({ auth: { status: 'signedIn', user } }));

  it('forgets the user', async () => {
    answer(204);
    await store().signOut();
    expect(store().auth).toEqual({ status: 'signedOut' });
  });

  it('when the server did not hear it, does not pretend to be signed out', async () => {
    goOffline();
    await expect(store().signOut()).rejects.toMatchObject({ code: 'NETWORK' });
    expect(store().auth).toEqual({ status: 'signedIn', user });
  });
});

describe('when the session ends while the app is open', () => {
  beforeEach(() => useAuthStore.setState({ auth: { status: 'signedIn', user } }));

  it('any API call answered "not signed in" signs the app out', async () => {
    answer(401, { error: { code: 'NOT_SIGNED_IN', message: 'x' } });
    await expect(request('/api/stores')).rejects.toMatchObject({ code: 'NOT_SIGNED_IN' });
    expect(store().auth).toEqual({ status: 'signedOut' });
  });

  it.each([
    ['another error', 403, { error: { code: 'FORBIDDEN', message: 'x' } }],
    ['a server error', 500, undefined],
  ])('%s keeps the user signed in', async (_case, status, body) => {
    answer(status, body);
    await expect(request('/api/stores')).rejects.toThrow();
    expect(store().auth).toEqual({ status: 'signedIn', user });
  });

  it('no connection keeps the user signed in', async () => {
    goOffline();
    await expect(request('/api/stores')).rejects.toMatchObject({ code: 'NETWORK' });
    expect(store().auth).toEqual({ status: 'signedIn', user });
  });
});
