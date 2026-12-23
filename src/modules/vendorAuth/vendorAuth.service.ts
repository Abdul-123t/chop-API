import type { Vendor } from '@/generated/prisma/client';
import { getEnv } from '@/config/env';
import { ForbiddenError, UnauthorizedError, ValidationError } from '@/lib/errors';
import { hashPassword, verifyPassword } from '@/lib/security/password';
import { createRateLimiter } from '@/lib/security/rateLimit';
import { parseWith } from '@/lib/validation';
import { vendorsRepository } from '@/modules/vendors/vendors.repository';
import { emailAccessLink } from '@/modules/vendorAuth/vendorAuth.notifications';
import {
  vendorForgotSchema,
  vendorLoginSchema,
  vendorPasswordChangeSchema,
  vendorSetupCheckSchema,
  vendorSetupSchema,
} from '@/modules/vendorAuth/vendorAuth.schema';
import { issueVendorSession, readVendorSession, readVendorSetup } from '@/modules/vendorAuth/vendor.tokens';

const loginLimiter = createRateLimiter(15 * 60 * 1000, 8);
const accountLimiter = createRateLimiter(15 * 60 * 1000, 15);
const forgotAccountLimiter = createRateLimiter(60 * 60 * 1000, 3);
const forgotLimiter = createRateLimiter(60 * 60 * 1000, 5);
const setupLimiter = createRateLimiter(15 * 60 * 1000, 20);
const DECOY_HASH = hashPassword('decoy-password-for-timing');
const SUSPENDED_MESSAGE = 'Your vendor account is paused. Please contact the CHOP team.';
const INVALID_LINK = 'This setup link is invalid or has expired. Ask the CHOP team for a new one.';

function sessionFor(vendor: Vendor) {
  const session = issueVendorSession(vendor, getEnv().APP_SECRET);
  return { ...session, businessName: vendor.businessName, slug: vendor.slug };
}

async function vendorFromSetupToken(token: string): Promise<Vendor> {
  const payload = readVendorSetup(token, getEnv().APP_SECRET);
  const vendor = payload ? await vendorsRepository.findById(payload.sub) : null;
  if (!payload || !vendor || vendor.tokenVersion !== payload.ver) throw new ValidationError(INVALID_LINK);
  if (vendor.suspended) throw new ForbiddenError(SUSPENDED_MESSAGE);
  return vendor;
}

async function setPassword(vendor: Vendor, password: string): Promise<Vendor> {
  const updated = await vendorsRepository.update(vendor.id, {
    passwordHash: hashPassword(password),
    tokenVersion: { increment: 1 },
    lastLoginAt: new Date(),
  });
  if (!updated) throw new UnauthorizedError();
  return updated;
}

export const vendorAuthService = {
  async login(input: unknown, clientIp: string) {
    const { identifier, password } = parseWith(vendorLoginSchema, input);
    loginLimiter.enforce(`${clientIp}:${identifier.toLowerCase()}`);
    accountLimiter.enforce(identifier.toLowerCase());
    const vendor = await vendorsRepository.findByIdentifier(identifier);
    const matches = verifyPassword(password, vendor?.passwordHash ?? DECOY_HASH);
    if (!vendor || !vendor.passwordHash || !matches) {
      throw new UnauthorizedError('Incorrect email, phone number or password.');
    }
    if (vendor.suspended) throw new ForbiddenError(SUSPENDED_MESSAGE);
    const recorded = await vendorsRepository.recordLogin(vendor.id);
    return sessionFor(recorded);
  },

  async verify(token: string): Promise<Vendor | null> {
    const payload = readVendorSession(token, getEnv().APP_SECRET);
    if (!payload) return null;
    const vendor = await vendorsRepository.findById(payload.sub);
    if (!vendor || vendor.suspended || !vendor.passwordHash || vendor.tokenVersion !== payload.ver) return null;
    return vendor;
  },

  async inspectSetup(input: unknown, clientIp: string) {
    setupLimiter.enforce(clientIp);
    const { token } = parseWith(vendorSetupCheckSchema, input);
    const vendor = await vendorFromSetupToken(token);
    return {
      businessName: vendor.businessName,
      ownerName: vendor.ownerName,
      email: vendor.email ?? '',
      phone: vendor.phone,
      activated: Boolean(vendor.passwordHash),
    };
  },

  async completeSetup(input: unknown, clientIp: string) {
    setupLimiter.enforce(clientIp);
    const { token, password } = parseWith(vendorSetupSchema, input, 'Choose a stronger password.');
    const vendor = await vendorFromSetupToken(token);
    return sessionFor(await setPassword(vendor, password));
  },

  async forgot(input: unknown, clientIp: string) {
    const { identifier } = parseWith(vendorForgotSchema, input);
    forgotLimiter.enforce(clientIp);
    forgotAccountLimiter.enforce(identifier.toLowerCase());
    const vendor = await vendorsRepository.findByIdentifier(identifier);
    if (vendor?.email && !vendor.suspended) {
      try {
        await emailAccessLink(vendor, 'reset');
      } catch (error) {
        console.error('[vendor-auth] Reset email failed.', error instanceof Error ? error.message : error);
      }
    }
    return { sent: true };
  },

  async changePassword(vendor: Vendor, input: unknown) {
    const { currentPassword, newPassword } = parseWith(vendorPasswordChangeSchema, input, 'Choose a stronger password.');
    if (!vendor.passwordHash || !verifyPassword(currentPassword, vendor.passwordHash)) {
      throw new ValidationError('Your current password is incorrect.', [
        { path: 'currentPassword', message: 'Incorrect password.' },
      ]);
    }
    return sessionFor(await setPassword(vendor, newPassword));
  },
};
