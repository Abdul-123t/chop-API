import type { Customer } from '@/generated/prisma/client';
import { getEnv } from '@/config/env';
import { isUniqueViolation } from '@/lib/db/errors';
import { getEmailSender } from '@/lib/email/sender';
import { customerResetEmail } from '@/lib/email/templates/customerReset';
import { customerVerifyEmail } from '@/lib/email/templates/customerVerify';
import { ConflictError, ForbiddenError, UnauthorizedError, ValidationError } from '@/lib/errors';
import { publishAdminEvent } from '@/lib/realtime/publish';
import { hashPassword, verifyPassword } from '@/lib/security/password';
import { createRateLimiter } from '@/lib/security/rateLimit';
import { parseWith } from '@/lib/validation';
import { toCustomerDto } from '@/modules/customers/customer.mapper';
import {
  customerForgotSchema,
  customerLoginSchema,
  customerPasswordSchema,
  customerProfileSchema,
  customerRegisterSchema,
  customerResetSchema,
  tokenSchema,
  usernameSchema,
} from '@/modules/customers/customer.schema';
import {
  issueCustomerReset,
  issueCustomerSession,
  issueEmailVerification,
  readCustomerReset,
  readCustomerSession,
  readEmailVerification,
} from '@/modules/customers/customer.tokens';
import { customersRepository } from '@/modules/customers/customers.repository';
import { firstName, phoneKey } from '@/modules/waitlist/waitlist.mapper';

const registerLimiter = createRateLimiter(60 * 60 * 1000, 10);
const loginLimiter = createRateLimiter(15 * 60 * 1000, 10);
const accountLimiter = createRateLimiter(15 * 60 * 1000, 15);
const forgotAccountLimiter = createRateLimiter(60 * 60 * 1000, 3);
const forgotLimiter = createRateLimiter(60 * 60 * 1000, 5);
const verifyLimiter = createRateLimiter(60 * 60 * 1000, 5);
const usernameLimiter = createRateLimiter(60 * 1000, 30);
const DECOY_HASH = hashPassword('decoy-password-for-timing');
const RESERVED = new Set(['admin', 'chop', 'support', 'vendor', 'help', 'root', 'system', 'official']);
const SUSPENDED = 'This account is paused. Contact CHOP support.';

export function sessionFor(customer: Customer) {
  return { ...issueCustomerSession(customer, getEnv().APP_SECRET), customer: toCustomerDto(customer) };
}

function frontendUrl(path: string): string {
  return `${getEnv().FRONTEND_URL}${path}`;
}

function nameFrom(customer: Pick<Customer, 'displayName' | 'fullName'>): string {
  return customer.displayName ?? firstName(customer.fullName);
}

async function sendVerification(customer: Customer): Promise<void> {
  const sender = getEmailSender();
  if (!customer.email || !sender || customer.emailVerifiedAt) return;
  const token = issueEmailVerification(customer.id, customer.email, getEnv().APP_SECRET);
  try {
    await sender.send({
      to: [customer.email],
      ...customerVerifyEmail(nameFrom(customer), frontendUrl(`/account/verify?token=${encodeURIComponent(token)}`)),
    });
  } catch (error) {
    console.error('[customers] Verification email failed.', error instanceof Error ? error.message : error);
  }
}

function guard(customer: Customer): Customer {
  if (customer.suspended) throw new ForbiddenError(SUSPENDED);
  return customer;
}

function conflict(error: unknown): never {
  if (isUniqueViolation(error)) {
    throw new ConflictError('That email, phone number or username is already used by another account.');
  }
  throw error;
}

export const customerAuthService = {
  async register(input: unknown, clientIp: string) {
    registerLimiter.enforce(clientIp);
    const data = parseWith(customerRegisterSchema, input, 'Check your details.');
    const fallbackName = data.fullName || data.email?.split('@')[0] || 'CHOP customer';
    let customer: Customer;
    try {
      customer = await customersRepository.create({
        fullName: fallbackName,
        email: data.email,
        phone: data.phone,
        phoneKey: data.phone ? phoneKey(data.phone) : null,
        passwordHash: hashPassword(data.password),
        preferredArea: data.preferredArea,
        lastLoginAt: new Date(),
      });
    } catch (error) {
      conflict(error);
    }
    await sendVerification(customer);
    await publishAdminEvent('customers.changed', customer.id);
    return { ...sessionFor(customer), requiresEmailVerification: false };
  },

  async login(input: unknown, clientIp: string) {
    const { identifier, password } = parseWith(customerLoginSchema, input);
    loginLimiter.enforce(`${clientIp}:${identifier.toLowerCase()}`);
    accountLimiter.enforce(identifier.toLowerCase());
    const customer = await customersRepository.findByIdentifier(identifier);
    const matches = verifyPassword(password, customer?.passwordHash ?? DECOY_HASH);
    if (!customer || !customer.passwordHash || !matches) {
      throw new UnauthorizedError(
        customer && !customer.passwordHash
          ? 'This account uses Google sign-in. Continue with Google, or reset your password.'
          : 'Incorrect email, phone, username or password.'
      );
    }
    guard(customer);
    return sessionFor(await customersRepository.update(customer.id, { lastLoginAt: new Date() }));
  },

  async verify(token: string): Promise<Customer | null> {
    const payload = readCustomerSession(token, getEnv().APP_SECRET);
    if (!payload) return null;
    const customer = await customersRepository.findById(payload.sub);
    return customer && !customer.suspended && customer.tokenVersion === payload.ver ? customer : null;
  },

  async usernameAvailable(raw: string | null, clientIp: string, exceptId?: string) {
    usernameLimiter.enforce(clientIp);
    const parsed = usernameSchema.safeParse(raw ?? '');
    if (!parsed.success) return { available: false, reason: parsed.error.issues[0]?.message ?? 'Invalid username.' };
    if (RESERVED.has(parsed.data)) return { available: false, reason: 'That username is reserved.' };
    const taken = await customersRepository.usernameTaken(parsed.data, exceptId);
    return { available: !taken, reason: taken ? 'That username is taken.' : '' };
  },

  async updateProfile(customer: Customer, input: unknown) {
    const data = parseWith(customerProfileSchema, input, 'Check your details.');
    if (data.username) {
      if (RESERVED.has(data.username)) throw new ValidationError('That username is reserved.', [{ path: 'username', message: 'Reserved.' }]);
      if (await customersRepository.usernameTaken(data.username, customer.id)) {
        throw new ConflictError('That username is taken.');
      }
    }
    const emailChanged = data.email !== undefined && data.email !== customer.email;
    let updated: Customer;
    try {
      updated = await customersRepository.update(customer.id, {
        ...data,
        ...(data.phone !== undefined ? { phoneKey: data.phone ? phoneKey(data.phone) : null } : {}),
        ...(emailChanged ? { emailVerifiedAt: null } : {}),
      });
    } catch (error) {
      conflict(error);
    }
    if (emailChanged) await sendVerification(updated);
    return { customer: toCustomerDto(updated) };
  },

  async changePassword(customer: Customer, input: unknown) {
    const { currentPassword, newPassword } = parseWith(customerPasswordSchema, input, 'Choose a stronger password.');
    if (customer.passwordHash && !verifyPassword(currentPassword ?? '', customer.passwordHash)) {
      throw new ValidationError('Your current password is incorrect.', [{ path: 'currentPassword', message: 'Incorrect password.' }]);
    }
    const updated = await customersRepository.update(customer.id, {
      passwordHash: hashPassword(newPassword),
      tokenVersion: { increment: 1 },
    });
    return sessionFor(updated);
  },

  async resendVerification(customer: Customer) {
    verifyLimiter.enforce(customer.id);
    if (!customer.email) throw new ValidationError('Add an email address first.');
    if (customer.emailVerifiedAt) return { sent: false, alreadyVerified: true };
    await sendVerification(customer);
    return { sent: true, alreadyVerified: false };
  },

  async confirmEmail(input: unknown) {
    const { token } = parseWith(tokenSchema, input);
    const payload = readEmailVerification(token, getEnv().APP_SECRET);
    const customer = payload ? await customersRepository.findById(payload.sub) : null;
    if (!payload || !customer || customer.email !== payload.email) {
      throw new ValidationError('This confirmation link is invalid or has expired. Send a new one from your account.');
    }
    const updated = customer.emailVerifiedAt
      ? customer
      : await customersRepository.update(customer.id, { emailVerifiedAt: new Date() });
    const claimed = await customersRepository.claimGuestOrders(customer.id, payload.email);
    return { customer: toCustomerDto(updated), claimedOrders: claimed };
  },

  async forgot(input: unknown, clientIp: string) {
    const { identifier } = parseWith(customerForgotSchema, input);
    forgotLimiter.enforce(clientIp);
    forgotAccountLimiter.enforce(identifier.toLowerCase());
    const customer = await customersRepository.findByIdentifier(identifier);
    const sender = getEmailSender();
    if (customer?.email && sender && !customer.suspended) {
      const { token } = issueCustomerReset(customer, getEnv().APP_SECRET);
      try {
        await sender.send({
          to: [customer.email],
          ...customerResetEmail(nameFrom(customer), frontendUrl(`/account/reset?token=${encodeURIComponent(token)}`)),
        });
      } catch (error) {
        console.error('[customers] Reset email failed.', error instanceof Error ? error.message : error);
      }
    }
    return { sent: true };
  },

  async reset(input: unknown, clientIp: string) {
    forgotLimiter.enforce(`reset:${clientIp}`);
    const { token, password } = parseWith(customerResetSchema, input, 'Choose a stronger password.');
    const payload = readCustomerReset(token, getEnv().APP_SECRET);
    const customer = payload ? await customersRepository.findById(payload.sub) : null;
    if (!payload || !customer || customer.tokenVersion !== payload.ver) {
      throw new ValidationError('This reset link is invalid or has expired. Request a new one.');
    }
    guard(customer);
    const updated = await customersRepository.update(customer.id, {
      passwordHash: hashPassword(password),
      tokenVersion: { increment: 1 },
      lastLoginAt: new Date(),
      ...(customer.emailVerifiedAt ? {} : { emailVerifiedAt: new Date() }),
    });
    if (updated.email) await customersRepository.claimGuestOrders(updated.id, updated.email);
    return sessionFor(updated);
  },
};
