import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  ApiError,
  errorMessage,
  fetchGoogleClientId,
  fetchMe,
  signInWithGoogle,
  signOut,
} from './api.ts';

const user = {
  id: '01936f2e-7d3c-7b1a-9c55-2f3a4b5c6d7e',
  email: 'owner@example.com',
  fullName: 'Shop Owner',
  firstName: null,
  lastName: null,
  avatarUrl: null,
  status: 'pending',
};

function answer(status: number, body?: unknown) {
  const fetchMock = vi.fn(
    async () => new Response(body === undefined ? null : JSON.stringify(body), { status }),
  );
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}
const apiError = (code: string) => ({ error: { code, message: 'x' } });

afterEach(() => vi.unstubAllGlobals());

describe('fetchMe', () => {
  it('returns the signed-in user', async () => {
    answer(200, { user });
    expect(await fetchMe()).toEqual(user);
  });

  it('returns null when nobody is signed in', async () => {
    answer(401, apiError('NOT_SIGNED_IN'));
    expect(await fetchMe()).toBeNull();
  });

  it('does not say "signed out" when the server cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('Failed to fetch')));
    await expect(fetchMe()).rejects.toMatchObject({ code: 'NETWORK' });
  });

  it('refuses an answer with the wrong shape', async () => {
    answer(200, { user: { id: 'x' } });
    await expect(fetchMe()).rejects.toThrow();
  });
});

describe('signInWithGoogle', () => {
  it('sends the Google credential in the body', async () => {
    const fetchMock = answer(200, { user });
    expect(await signInWithGoogle('google-token')).toEqual(user);
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/auth/google',
      expect.objectContaining({ method: 'POST', body: '{"credential":"google-token"}' }),
    );
  });

  it.each(['INVALID_GOOGLE_TOKEN', 'USER_SUSPENDED'])('passes on %s', async (code) => {
    answer(403, apiError(code));
    await expect(signInWithGoogle('t')).rejects.toMatchObject({ code });
  });

  it('survives an error page that is not JSON', async () => {
    vi.stubGlobal('fetch', async () => new Response('<html>', { status: 500 }));
    await expect(signInWithGoogle('t')).rejects.toMatchObject({ code: 'INTERNAL_ERROR' });
  });

  it.each([502, 503, 504])('treats a %i page from a proxy as no connection', async (status) => {
    vi.stubGlobal('fetch', async () => new Response('<html>', { status }));
    await expect(signInWithGoogle('t')).rejects.toMatchObject({ code: 'NETWORK' });
  });
});

it('fetchGoogleClientId fails clearly when the server has none', async () => {
  answer(200, { googleClientId: null });
  await expect(fetchGoogleClientId()).rejects.toMatchObject({ code: 'SIGN_IN_UNAVAILABLE' });
});

it('signOut accepts the empty 204 answer', async () => {
  answer(204);
  await expect(signOut()).resolves.toBeUndefined();
});

it('errorMessage never shows raw details', () => {
  expect(errorMessage(new ApiError('USER_SUSPENDED'))).toContain('suspended');
  expect(errorMessage(new Error('password=secret'))).toBe(
    'Something went wrong. Please try again.',
  );
});
