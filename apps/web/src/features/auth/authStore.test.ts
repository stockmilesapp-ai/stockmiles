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

  it('when the server refuses it, does not pretend to be signed out', async () => {
    answer(500);
    await expect(store().signOut()).rejects.toMatchObject({ code: 'INTERNAL_ERROR' });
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

describe('offline sign-in', () => {
  const items = new Map<string, string>();
  const saved = () => items.get('stockmiles.lastUser');

  beforeEach(() => {
    items.clear();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => items.get(key) ?? null,
      setItem: (key: string, value: string) => void items.set(key, value),
      removeItem: (key: string) => void items.delete(key),
    });
  });

  async function signedInOnline() {
    answer(200, { user });
    await store().load();
  }

  it('online, remembers the user on this device', async () => {
    await signedInOnline();
    expect(JSON.parse(saved() ?? '').user).toEqual(user);
  });

  it('without a connection, opens for the remembered user and says it is offline', async () => {
    await signedInOnline();
    useAuthStore.setState({ auth: { status: 'checking' } }); // the app is opened again
    goOffline();
    await store().load();
    expect(store().auth).toEqual({ status: 'signedIn', user, offline: true });
  });

  it('a 502 from the proxy counts as no connection', async () => {
    await signedInOnline();
    useAuthStore.setState({ auth: { status: 'checking' } });
    answer(502);
    await store().load();
    expect(store().auth).toEqual({ status: 'signedIn', user, offline: true });
  });

  it('our own server error does not open it', async () => {
    await signedInOnline();
    useAuthStore.setState({ auth: { status: 'checking' } });
    answer(503, { error: { code: 'SIGN_IN_UNAVAILABLE', message: 'x' } });
    await store().load();
    expect(store().auth.status).toBe('failed');
  });

  it('without a connection and nobody remembered, still says failed', async () => {
    goOffline();
    await store().load();
    expect(store().auth.status).toBe('failed');
  });

  it('a quiet recheck while signed in never shows "Checking…" or drops the page', async () => {
    await signedInOnline();
    answer(500);
    const seen: string[] = [];
    const stop = useAuthStore.subscribe((state) => seen.push(state.auth.status));
    await store().load();
    stop();
    expect(seen).not.toContain('checking');
    expect(store().auth).toEqual({ status: 'signedIn', user });
  });

  it('back online, the offline mark goes away', async () => {
    useAuthStore.setState({ auth: { status: 'signedIn', user, offline: true } });
    answer(200, { user });
    await store().load();
    expect(store().auth).toEqual({ status: 'signedIn', user });
  });

  it.each([
    [
      'logout',
      async () => {
        answer(204);
        await store().signOut();
      },
    ],
    [
      'the server saying nobody is signed in',
      async () => {
        answer(401, { error: { code: 'NOT_SIGNED_IN', message: 'x' } });
        await store().load();
      },
    ],
    [
      'any API call finding the session gone',
      async () => {
        answer(401, { error: { code: 'NOT_SIGNED_IN', message: 'x' } });
        await request('/api/stores').catch(() => {});
      },
    ],
  ])('%s forgets the user on this device', async (_case, endSession) => {
    await signedInOnline();
    await endSession();
    expect(saved()).toBeUndefined();
    expect(store().auth).toEqual({ status: 'signedOut' });
  });

  describe('logout without a connection', () => {
    const calls: string[] = [];

    // The server: records each call; /api/me answers as if the old cookie were still there.
    function server(logout: number) {
      calls.length = 0;
      vi.stubGlobal('fetch', async (path: string) => {
        calls.push(path);
        if (path === '/api/auth/logout') return new Response(null, { status: logout });
        return new Response(JSON.stringify({ user }), { status: 200 });
      });
    }

    beforeEach(async () => {
      await signedInOnline();
      goOffline();
      await store().signOut();
    });

    it('signs out on this device at once', () => {
      expect(store().auth).toEqual({ status: 'signedOut' });
      expect(saved()).toBeUndefined();
      expect(items.get('stockmiles.logoutPending')).toBe('1');
    });

    it('still offline, the app does not open for that user', async () => {
      await store().load();
      expect(store().auth).toEqual({ status: 'signedOut' });
    });

    it('back online, tells the server before asking who is signed in', async () => {
      server(204);
      await store().load();
      expect(calls).toEqual(['/api/auth/logout', '/api/me']);
      expect(items.get('stockmiles.logoutPending')).toBeUndefined();
    });

    it('if the server does not take the logout yet, stays signed out and tries again later', async () => {
      server(500);
      await store().load();
      expect(calls).toEqual(['/api/auth/logout']);
      expect(store().auth).toEqual({ status: 'signedOut' });
      expect(items.get('stockmiles.logoutPending')).toBe('1');
    });

    it('a new login clears it, so the new session is never logged out by mistake', async () => {
      answer(200, { user });
      await store().signIn('google-token');
      expect(items.get('stockmiles.logoutPending')).toBeUndefined();
    });
  });

  it('a new login replaces the last user', async () => {
    await signedInOnline();
    const other = { ...user, id: '01936f2e-7d3c-7b1a-9c55-000000000002', email: 'b@example.com' };
    answer(200, { user: other });
    await store().signIn('google-token');
    expect(JSON.parse(saved() ?? '').user).toEqual(other);
  });
});
