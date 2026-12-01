import { pgEnum, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { users } from './users.ts';

export const platformRole = pgEnum('platform_role', ['platform_admin', 'platform_support']);

// The StockMiles team. Rows come only from the seed (db/seed.ts), never from the app.
export const platformStaff = pgTable('platform_staff', {
  id: uuid().primaryKey(),
  // Lowercase. Only used to recognise the first Google login; after that userId decides.
  email: text().notNull().unique(),
  name: text().notNull(),
  role: platformRole().notNull(),
  // null until the person signs in with Google for the first time.
  userId: uuid()
    .unique('platform_staff_user_id_unique')
    .references(() => users.id),
  createdAt: timestamp({ withTimezone: true }).notNull().defaultNow(),
}).enableRLS();
