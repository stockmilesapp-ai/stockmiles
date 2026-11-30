import { z } from 'zod';

// Same values as the user_status enum in the database (apps/api/src/db/schema/users.ts).
export const userStatus = z.enum(['pending', 'active', 'suspended']);
export type UserStatus = z.infer<typeof userStatus>;

// GET /api/auth/config: what the login page needs before anyone has signed in.
export const authConfigResponse = z.object({
  // null: the server has no GOOGLE_CLIENT_ID, so sign-in is not available.
  googleClientId: z.string().min(1).nullable(),
});
export type AuthConfigResponse = z.infer<typeof authConfigResponse>;

// POST /api/auth/google
export const googleLoginRequest = z.object({
  // Google ID token; "credential" is the name Google's sign-in button uses.
  // This only checks that it is present. The server must still verify it with Google's keys.
  credential: z.string().min(1),
});
export type GoogleLoginRequest = z.infer<typeof googleLoginRequest>;

// GET /api/me. Will be cached on the device for offline use, so no secrets here:
// never googleSub, session tokens or anything the screen does not show.
export const meResponse = z.object({
  user: z.object({
    id: z.uuid(),
    email: z.email(),
    fullName: z.string().min(1),
    firstName: z.string().nullable(),
    lastName: z.string().nullable(),
    avatarUrl: z.url().nullable(),
    status: userStatus,
  }),
});
export type MeResponse = z.infer<typeof meResponse>;
