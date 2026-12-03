import { describe, expect, it } from 'vitest';
import type { User } from './api.ts';
import {
  forgetLastUser,
  isLogoutPending,
  OFFLINE_TRUST_DAYS,
  readLastUser,
  saveLastUser,
  setLogoutPending,
} from './authCache.ts';

const user: User = {
  id: '01936f2e-7d3c-7b1a-9c55-2f3a4b5c6d7e',
  email: 'owner@example.com',
  fullName: 'Shop Owner',
  firstName: null,
  lastName: null,
  avatarUrl: null,
  status: 'active',
};
const DAY = 24 * 60 * 60 * 1000;
const now = Date.UTC(2026, 11, 2);

// Behaves like localStorage, so the tests can run in Node.
function fakeStore(start: Record<string, string> = {}) {
  const items = new Map(Object.entries(start));
  return {
    items,
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  };
}

describe('last user on this device', () => {
  it('is read back after it is saved', () => {
    const store = fakeStore();
    saveLastUser(user, now, store);
    expect(readLastUser(now + DAY, store)).toEqual(user);
  });

  it('keeps only the profile and when it was saved, never a token', () => {
    const store = fakeStore();
    saveLastUser(user, now, store);
    expect(JSON.parse(store.items.get('stockmiles.lastUser') ?? '')).toEqual({
      user,
      savedAt: now,
    });
  });

  it(`is trusted for ${OFFLINE_TRUST_DAYS} days, and not a moment longer`, () => {
    const store = fakeStore();
    saveLastUser(user, now, store);
    expect(readLastUser(now + OFFLINE_TRUST_DAYS * DAY, store)).toEqual(user);
    expect(readLastUser(now + OFFLINE_TRUST_DAYS * DAY + 1, store)).toBeNull();
  });

  it('is not trusted when it was saved in the future (clock turned back)', () => {
    const store = fakeStore();
    saveLastUser(user, now, store);
    expect(readLastUser(now - 1, store)).toBeNull();
  });

  it.each([
    ['nothing saved', undefined],
    ['broken JSON', '{oops'],
    ['no date', JSON.stringify({ user })],
    ['not a user', JSON.stringify({ user: { id: 'x' }, savedAt: now })],
    ['a plain value', '42'],
  ])('is null for %s', (_case, value) => {
    const store = fakeStore(value === undefined ? {} : { 'stockmiles.lastUser': value });
    expect(readLastUser(now, store)).toBeNull();
  });

  it('is gone after it is forgotten', () => {
    const store = fakeStore();
    saveLastUser(user, now, store);
    forgetLastUser(store);
    expect(readLastUser(now, store)).toBeNull();
  });

  it('never breaks the app when storage fails or is missing', () => {
    const broken = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('full');
      },
      removeItem: () => {
        throw new Error('blocked');
      },
    };
    expect(() => saveLastUser(user, now, broken)).not.toThrow();
    expect(readLastUser(now, broken)).toBeNull();
    expect(() => forgetLastUser(broken)).not.toThrow();
    // In Node (and some locked-down browsers) there is no localStorage at all.
    expect(readLastUser(now)).toBeNull();
    expect(() => saveLastUser(user)).not.toThrow();
  });
});

describe('logout waiting for the server', () => {
  it('is remembered until it is cleared', () => {
    const store = fakeStore();
    expect(isLogoutPending(store)).toBe(false);
    setLogoutPending(true, store);
    expect(isLogoutPending(store)).toBe(true);
    setLogoutPending(false, store);
    expect(isLogoutPending(store)).toBe(false);
  });

  it('never breaks the app without storage', () => {
    expect(() => setLogoutPending(true)).not.toThrow();
    expect(isLogoutPending()).toBe(false);
  });
});
