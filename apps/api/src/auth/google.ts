import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from 'jose';
import { z } from 'zod';

// Google's public keys. Downloaded on first use, then cached by jose.
export const googleKeys = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));

// The parts of the Google token we need.
const googleClaims = z.object({
  sub: z.string().min(1),
  email: z.email().toLowerCase(),
  email_verified: z.literal(true),
  name: z.string().min(1),
  given_name: z.string().optional(),
  family_name: z.string().optional(),
  picture: z.url().optional(),
});

// Throws when the token is forged, expired, made for another app, or incomplete.
export async function verifyGoogleToken(
  credential: string,
  clientId: string,
  keys: JWTVerifyGetKey,
) {
  const { payload } = await jwtVerify(credential, keys, {
    audience: clientId,
    issuer: ['https://accounts.google.com', 'accounts.google.com'],
    algorithms: ['RS256'],
    requiredClaims: ['exp', 'sub'],
  });
  const claims = googleClaims.parse(payload);
  return {
    googleSub: claims.sub,
    email: claims.email,
    fullName: claims.name,
    firstName: claims.given_name ?? null,
    lastName: claims.family_name ?? null,
    avatarUrl: claims.picture ?? null,
  };
}

export type GoogleProfile = Awaited<ReturnType<typeof verifyGoogleToken>>;
