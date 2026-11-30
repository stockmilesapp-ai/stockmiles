import { createLocalJWKSet, exportJWK, generateKeyPair, type JWTPayload, SignJWT } from 'jose';
import { describe, expect, it } from 'vitest';
import { verifyGoogleToken } from './google.ts';

// Our own key pair stands in for Google's, so the tests need no network.
const CLIENT_ID = 'test.apps.googleusercontent.com';
const google = await generateKeyPair('RS256');
const attacker = await generateKeyPair('RS256');
const publicJwk = { ...(await exportJWK(google.publicKey)), kid: 'test', alg: 'RS256' };
const keys = createLocalJWKSet({ keys: [publicJwk] });

const inOneHour = () => Math.floor(Date.now() / 1000) + 3600;

// Overriding a claim with undefined removes it from the token.
function signToken(overrides: JWTPayload = {}, privateKey = google.privateKey): Promise<string> {
  const claims = {
    iss: 'https://accounts.google.com',
    aud: CLIENT_ID,
    exp: inOneHour(),
    sub: 'google-123',
    email: 'Owner@Example.com',
    email_verified: true,
    name: 'Shop Owner',
    given_name: 'Shop',
    family_name: 'Owner',
    picture: 'https://example.com/photo.png',
    ...overrides,
  };
  return new SignJWT(claims).setProtectedHeader({ alg: 'RS256', kid: 'test' }).sign(privateKey);
}

const verify = (token: string) => verifyGoogleToken(token, CLIENT_ID, keys);

describe('verifyGoogleToken', () => {
  it('returns the profile in our own field names, with a lowercase email', async () => {
    expect(await verify(await signToken())).toEqual({
      googleSub: 'google-123',
      email: 'owner@example.com',
      fullName: 'Shop Owner',
      firstName: 'Shop',
      lastName: 'Owner',
      avatarUrl: 'https://example.com/photo.png',
    });
  });

  it('uses null for details Google did not send', async () => {
    const token = await signToken({
      given_name: undefined,
      family_name: undefined,
      picture: undefined,
    });
    expect(await verify(token)).toMatchObject({ firstName: null, lastName: null, avatarUrl: null });
  });

  it.each<[string, JWTPayload]>([
    ['made for another app', { aud: 'other.apps.googleusercontent.com' }],
    ['not issued by Google', { iss: 'https://evil.example.com' }],
    ['expired', { exp: 1 }],
    ['without an expiry', { exp: undefined }],
    ['without a subject', { sub: undefined }],
    ['with an unverified email', { email_verified: false }],
    ['without an email', { email: undefined }],
  ])('rejects a token %s', async (_reason, overrides) => {
    await expect(verify(await signToken(overrides))).rejects.toThrow();
  });

  it('rejects a token signed with another key', async () => {
    await expect(verify(await signToken({}, attacker.privateKey))).rejects.toThrow();
  });

  it('rejects a token whose payload was changed after signing', async () => {
    const [header, , signature] = (await signToken()).split('.');
    const [, otherPayload] = (await signToken({ sub: 'someone-else' })).split('.');
    await expect(verify(`${header}.${otherPayload}.${signature}`)).rejects.toThrow();
  });

  it('rejects text that is not a token', async () => {
    await expect(verify('abc')).rejects.toThrow();
  });
});
