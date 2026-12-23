import { getDb } from '@/lib/db/client';

const TTL_MS = 60 * 1000;
let cached: { total: number; at: number } | null = null;

export async function publicWaitlistCount(): Promise<number> {
  if (cached && Date.now() - cached.at < TTL_MS) return cached.total;
  const total = await getDb().waitlistEntry.count();
  cached = { total, at: Date.now() };
  return total;
}
