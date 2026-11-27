import { z } from 'zod';
import { issueSigned, readSigned } from '@/lib/security/signedPayload';

const SESSION_PURPOSE = 'vendor-session';
const SETUP_PURPOSE = 'vendor-setup';

export const VENDOR_SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
export const VENDOR_SETUP_TTL_MS = 7 * 24 * 60 * 60 * 1000;

const payloadSchema = z.object({
  sub: z.string().min(1),
  ver: z.number().int().min(0),
  exp: z.number().int().positive(),
});

export type VendorTokenPayload = z.infer<typeof payloadSchema>;

interface TokenSubject {
  id: string;
  tokenVersion: number;
}

function issue(purpose: string, subject: TokenSubject, ttl: number, secret: string, now: number) {
  const payload: VendorTokenPayload = { sub: subject.id, ver: subject.tokenVersion, exp: now + ttl };
  return { token: issueSigned(purpose, payload, secret), expiresAt: payload.exp };
}

export function issueVendorSession(subject: TokenSubject, secret: string, now = Date.now()) {
  return issue(SESSION_PURPOSE, subject, VENDOR_SESSION_TTL_MS, secret, now);
}

export function readVendorSession(token: string, secret: string, now = Date.now()) {
  return readSigned(SESSION_PURPOSE, token, secret, payloadSchema, now);
}

export function issueVendorSetup(subject: TokenSubject, secret: string, now = Date.now()) {
  return issue(SETUP_PURPOSE, subject, VENDOR_SETUP_TTL_MS, secret, now);
}

export function readVendorSetup(token: string, secret: string, now = Date.now()) {
  return readSigned(SETUP_PURPOSE, token, secret, payloadSchema, now);
}
