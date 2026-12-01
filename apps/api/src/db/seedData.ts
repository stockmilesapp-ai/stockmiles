import type { platformStaff } from './schema/platformStaff.ts';

type PlatformStaffSeed = Pick<typeof platformStaff.$inferInsert, 'email' | 'name' | 'role'>;

// Rows every StockMiles database needs before anyone can work. Emails in lowercase.
export const platformStaffSeed: PlatformStaffSeed[] = [
  { email: 'stockmiles.app@gmail.com', name: 'StockMiles', role: 'platform_admin' },
];
