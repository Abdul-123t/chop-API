import { z } from 'zod';
import { issueSigned, readSigned } from '@/lib/security/signedPayload';

const SESSION_PURPOSE = 'customer-session';
const RESET_PURPOSE = 'customer-reset';
const VERIFY_PURPOSE = 'customer-verify-email';
const OAUTH_STATE_PURPOSE = 'customer-oauth-state';

export const CUSTOMER_SESSION_TTL_MS = 60 * 24 * 60 * 60 * 1000;
export const CUSTOMER_RESET_TTL_MS = 2 * 60 * 60 * 1000;
export const CUSTOMER_VERIFY_TTL_MS = 3 * 24 * 60 * 60 * 1000;
export const OAUTH_STATE_TTL_MS = 10 * 60 * 1000;

const payloadSchema = z.object({
  sub: z.string().min(1),
  ver: z.number().int().min(0),
  exp: z.number().int().positive(),
});

interface TokenSubject {
  id: string;
  tokenVersion: number;
}

function issue(purpose: string, subject: TokenSubject, ttl: number, secret: string, now: number) {
  const payload = { sub: subject.id, ver: subject.tokenVersion, exp: now + ttl };
  return { token: issueSigned(purpose, payload, secret), expiresAt: payload.exp };
}

export function issueCustomerSession(subject: TokenSubject, secret: string, now = Date.now()) {
  return issue(SESSION_PURPOSE, subject, CUSTOMER_SESSION_TTL_MS, secret, now);
}

export function readCustomerSession(token: string, secret: string, now = Date.now()) {
  return readSigned(SESSION_PURPOSE, token, secret, payloadSchema, now);
}

export function issueCustomerReset(subject: TokenSubject, secret: string, now = Date.now()) {
  return issue(RESET_PURPOSE, subject, CUSTOMER_RESET_TTL_MS, secret, now);
}

export function readCustomerReset(token: string, secret: string, now = Date.now()) {
  return readSigned(RESET_PURPOSE, token, secret, payloadSchema, now);
}

const verifySchema = z.object({
  sub: z.string().min(1),
  email: z.string().min(3),
  exp: z.number().int().positive(),
});

export function issueEmailVerification(customerId: string, email: string, secret: string, now = Date.now()) {
  return issueSigned(VERIFY_PURPOSE, { sub: customerId, email, exp: now + CUSTOMER_VERIFY_TTL_MS }, secret);
}

export function readEmailVerification(token: string, secret: string, now = Date.now()) {
  return readSigned(VERIFY_PURPOSE, token, secret, verifySchema, now);
}

const stateSchema = z.object({
  next: z.string().max(200),
  nonce: z.string().min(8),
  exp: z.number().int().positive(),
});

export function issueOAuthState(next: string, nonce: string, secret: string, now = Date.now()) {
  return issueSigned(OAUTH_STATE_PURPOSE, { next, nonce, exp: now + OAUTH_STATE_TTL_MS }, secret);
}

export function readOAuthState(token: string, secret: string, now = Date.now()) {
  return readSigned(OAUTH_STATE_PURPOSE, token, secret, stateSchema, now);
}
