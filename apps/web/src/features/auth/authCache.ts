import { meResponse } from '@stockmiles/shared';
import type { User } from './api.ts';

const KEY = 'stockmiles.lastUser';
const DAY = 24 * 60 * 60 * 1000;
export const OFFLINE_TRUST_DAYS = 7;

// localStorage, or a fake one in tests (they run in Node, where there is none).
type KeyValueStore = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

// The last user the server confirmed on this device, so the app can open offline.
// Only the profile is kept here: the session token stays in its HttpOnly cookie.
export function saveLastUser(
  user: User,
  now = Date.now(),
  store: KeyValueStore = globalThis.localStorage,
) {
  try {
    store.setItem(KEY, JSON.stringify({ user, savedAt: now }));
  } catch {
    // Private mode or full storage: the app still works online.
  }
}

// The saved user, or null when there is none, it is broken, or it is too old to trust.
export function readLastUser(now = Date.now(), store: KeyValueStore = globalThis.localStorage) {
  try {
    const saved = JSON.parse(store.getItem(KEY) ?? 'null');
    const parsed = meResponse.safeParse({ user: saved?.user });
    const age = now - Number(saved?.savedAt);
    if (!parsed.success || !(age >= 0 && age <= OFFLINE_TRUST_DAYS * DAY)) return null;
    return parsed.data.user;
  } catch {
    return null;
  }
}

// Logout, an ended session, or another user: nothing of this user stays on the device.
export function forgetLastUser(store: KeyValueStore = globalThis.localStorage) {
  try {
    store.removeItem(KEY);
  } catch {
    // Nothing to forget.
  }
}

const LOGOUT_KEY = 'stockmiles.logoutPending';

// Logged out without a connection: the server has not heard it yet, and until it does the
// session cookie would sign the user straight back in.
export function setLogoutPending(pending: boolean, store: KeyValueStore = globalThis.localStorage) {
  try {
    if (pending) store.setItem(LOGOUT_KEY, '1');
    else store.removeItem(LOGOUT_KEY);
  } catch {
    // Without storage the logout reaches the server only if it is online now.
  }
}

export function isLogoutPending(store: KeyValueStore = globalThis.localStorage): boolean {
  try {
    return store.getItem(LOGOUT_KEY) === '1';
  } catch {
    return false;
  }
}
