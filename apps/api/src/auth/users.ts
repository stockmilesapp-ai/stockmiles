import { ne } from 'drizzle-orm';
import { v7 as uuidv7 } from 'uuid';
import type { Db } from '../db/client.ts';
import { users } from '../db/schema/users.ts';
import type { GoogleProfile } from './google.ts';

// First login creates the user (status pending); later logins refresh the Google details.
// One statement, so two logins at the same moment cannot create two users.
// Returns null for a suspended user and leaves that row untouched.
export async function saveGoogleUser(db: Db, profile: GoogleProfile) {
  const now = new Date();
  const { googleSub, ...details } = profile;
  const [user] = await db
    .insert(users)
    .values({ id: uuidv7(), googleSub, ...details, lastLoginAt: now })
    .onConflictDoUpdate({
      target: users.googleSub,
      set: { ...details, lastLoginAt: now, updatedAt: now },
      setWhere: ne(users.status, 'suspended'),
    })
    .returning();
  return user ?? null;
}
