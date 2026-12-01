import { and, eq, isNull } from 'drizzle-orm';
import type { Db } from '../db/client.ts';
import { platformStaff } from '../db/schema/platformStaff.ts';
import { users } from '../db/schema/users.ts';

type User = typeof users.$inferSelect;

// First Google login of a seeded team member: ties the row to this user and makes the user
// active, both or neither. Google has already verified the email. For everyone else, and on
// later logins, nothing changes.
export async function linkPlatformStaff(db: Db, user: User): Promise<User> {
  return db.transaction(async (tx) => {
    const linked = await tx
      .update(platformStaff)
      .set({ userId: user.id })
      .where(and(eq(platformStaff.email, user.email), isNull(platformStaff.userId)))
      .returning({ id: platformStaff.id });
    if (linked.length === 0) return user;

    const [active] = await tx
      .update(users)
      .set({ status: 'active', updatedAt: new Date() })
      .where(and(eq(users.id, user.id), eq(users.status, 'pending')))
      .returning();
    return active ?? user;
  });
}
