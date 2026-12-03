import { authConfigResponse, type MeResponse, meResponse } from '@stockmiles/shared';

export type User = MeResponse['user'];

// code is the API's error code, or NETWORK when the request never got an answer.
export class ApiError extends Error {
  readonly code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}

let sessionEnded = () => {};

// The auth store passes its handler here. Any request that finds the session gone
// (logged out elsewhere, expired, suspended) then signs the whole app out at once.
export function onSessionEnded(handler: () => void): void {
  sessionEnded = handler;
}

// Every call to our API goes through here, so features get the 401 handling for free.
export async function request(path: string, init?: RequestInit): Promise<Response> {
  const response = await fetch(path, init).catch(() => {
    throw new ApiError('NETWORK');
  });
  if (response.ok) return response;
  const body = await response.json().catch(() => null);
  // 502-504 without our error code: a proxy answered because our server could not (asleep,
  // deploying). For the app that is the same as no connection.
  const unreachable = response.status >= 502 && response.status <= 504;
  const code: string = body?.error?.code ?? (unreachable ? 'NETWORK' : 'INTERNAL_ERROR');
  if (code === 'NOT_SIGNED_IN') sessionEnded();
  throw new ApiError(code);
}

// null: nobody is signed in on this device.
export async function fetchMe(): Promise<User | null> {
  try {
    const response = await request('/api/me');
    return meResponse.parse(await response.json()).user;
  } catch (error) {
    if (error instanceof ApiError && error.code === 'NOT_SIGNED_IN') return null;
    throw error;
  }
}

export async function fetchGoogleClientId(): Promise<string> {
  const response = await request('/api/auth/config');
  const { googleClientId } = authConfigResponse.parse(await response.json());
  if (!googleClientId) throw new ApiError('SIGN_IN_UNAVAILABLE');
  return googleClientId;
}

export async function signInWithGoogle(credential: string): Promise<User> {
  const response = await request('/api/auth/google', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ credential }),
  });
  return meResponse.parse(await response.json()).user;
}

export async function signOut(): Promise<void> {
  await request('/api/auth/logout', { method: 'POST' });
}

const messages: Record<string, string> = {
  NETWORK: 'No connection. Check your internet and try again.',
  SIGN_IN_UNAVAILABLE: 'Login is not available right now. Please try again later.',
  INVALID_GOOGLE_TOKEN: 'Google could not confirm this login. Please try again.',
  USER_SUSPENDED: 'This account is suspended. Please contact us.',
};

export function errorMessage(error: unknown): string {
  const code = error instanceof ApiError ? error.code : '';
  return messages[code] ?? 'Something went wrong. Please try again.';
}
