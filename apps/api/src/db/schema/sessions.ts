import { index, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { users } from './users.ts';

// One row per login on one device. The browser cookie holds a random token;
// this table holds only its hash, so a leaked database cannot be used to sign in.
export const sessions = pgTable(
  'sessions',
  {
    // UUIDv7 made by the app, like every other id.
    id: uuid().primaryKey(),
    userId: uuid()
      .notNull()
      .references(() => users.id),
    // SHA-256 of the cookie token. Looked up on every request.
    tokenHash: text().notNull().unique('sessions_token_hash_unique'),
    // Shown to the user as "Chrome on Android"; may be missing.
    userAgent: text(),
    ipAddress: text(),
    createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    lastSeenAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
    // No default: the 30-day rule lives in the login code.
    expiresAt: timestamp({ withTimezone: true }).notNull(),
    // Set on logout or when access is removed. null = still valid (until expiresAt).
    revokedAt: timestamp({ withTimezone: true }),
  },
  // For "all sessions of this user" (device list, log out everywhere).
  (table) => [index('sessions_user_id_idx').on(table.userId)],
).enableRLS();
