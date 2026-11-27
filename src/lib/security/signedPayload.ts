import type { z } from 'zod';
import { sign, verify } from '@/lib/security/signing';

interface Expiring {
  exp: number;
}

export function issueSigned<T extends Expiring>(purpose: string, payload: T, secret: string): string {
  return sign(purpose, JSON.stringify(payload), secret);
}

export function readSigned<T extends Expiring>(
  purpose: string,
  token: string,
  secret: string,
  schema: z.ZodType<T>,
  now = Date.now()
): T | null {
  if (!token) return null;
  const raw = verify(purpose, token, secret);
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  const result = schema.safeParse(parsed);
  if (!result.success || result.data.exp <= now) return null;
  return result.data;
}
