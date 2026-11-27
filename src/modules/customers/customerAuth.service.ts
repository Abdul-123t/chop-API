import type { Customer } from '@/generated/prisma/client';
import { getEnv } from '@/config/env';
import { isUniqueViolation } from '@/lib/db/errors';
import { getEmailSender } from '@/lib/email/sender';
import { customerResetEmail } from '@/lib/email/templates/customerReset';
import { ConflictError, UnauthorizedError, ValidationError } from '@/lib/errors';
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
} from '@/modules/customers/customer.schema';
import {
  issueCustomerReset,
  issueCustomerSession,
  readCustomerReset,
  readCustomerSession,
} from '@/modules/customers/customer.tokens';
import { customersRepository } from '@/modules/customers/customers.repository';
import { firstName, phoneKey } from '@/modules/waitlist/waitlist.mapper';

const registerLimiter = createRateLimiter(60 * 60 * 1000, 10);
const loginLimiter = createRateLimiter(15 * 60 * 1000, 10);
const forgotLimiter = createRateLimiter(60 * 60 * 1000, 5);
const DECOY_HASH = hashPassword('decoy-password-for-timing');

function sessionFor(customer: Customer) {
  return { ...issueCustomerSession(customer, getEnv().APP_SECRET), customer: toCustomerDto(customer) };
}

function resetUrl(token: string): string {
  return `${getEnv().FRONTEND_URL}/account/reset?token=${encodeURIComponent(token)}`;
}

export const customerAuthService = {
  async register(input: unknown, clientIp: string) {
    registerLimiter.enforce(clientIp);
    const data = parseWith(customerRegisterSchema, input, 'Check your details.');
    try {
      const customer = await customersRepository.create({
        fullName: data.fullName,
        email: data.email,
        phone: data.phone,
        phoneKey: phoneKey(data.phone),
        passwordHash: hashPassword(data.password),
        preferredArea: data.preferredArea,
        lastLoginAt: new Date(),
      });
      return sessionFor(customer);
    } catch (error) {
      if (isUniqueViolation(error)) {
        throw new ConflictError('An account with this phone number or email already exists. Sign in instead.');
      }
      throw error;
    }
  },

  async login(input: unknown, clientIp: string) {
    const { identifier, password } = parseWith(customerLoginSchema, input);
    loginLimiter.enforce(`${clientIp}:${identifier.toLowerCase()}`);
    const customer = await customersRepository.findByIdentifier(identifier);
    const matches = verifyPassword(password, customer?.passwordHash ?? DECOY_HASH);
    if (!customer || !matches) throw new UnauthorizedError('Incorrect phone number, email or password.');
    return sessionFor(await customersRepository.update(customer.id, { lastLoginAt: new Date() }));
  },

  async verify(token: string): Promise<Customer | null> {
    const payload = readCustomerSession(token, getEnv().APP_SECRET);
    if (!payload) return null;
    const customer = await customersRepository.findById(payload.sub);
    return customer && customer.tokenVersion === payload.ver ? customer : null;
  },

  async updateProfile(customer: Customer, input: unknown) {
    const data = parseWith(customerProfileSchema, input, 'Check your details.');
    try {
      const updated = await customersRepository.update(customer.id, {
        ...data,
        ...(data.phone ? { phoneKey: phoneKey(data.phone) } : {}),
      });
      return { customer: toCustomerDto(updated) };
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictError('Another account already uses this phone number or email.');
      throw error;
    }
  },

  async changePassword(customer: Customer, input: unknown) {
    const { currentPassword, newPassword } = parseWith(customerPasswordSchema, input, 'Choose a stronger password.');
    if (!verifyPassword(currentPassword, customer.passwordHash)) {
      throw new ValidationError('Your current password is incorrect.', [{ path: 'currentPassword', message: 'Incorrect password.' }]);
    }
    const updated = await customersRepository.update(customer.id, {
      passwordHash: hashPassword(newPassword),
      tokenVersion: { increment: 1 },
    });
    return sessionFor(updated);
  },

  async forgot(input: unknown, clientIp: string) {
    const { identifier } = parseWith(customerForgotSchema, input);
    forgotLimiter.enforce(clientIp);
    const customer = await customersRepository.findByIdentifier(identifier);
    const sender = getEmailSender();
    if (customer?.email && sender) {
      const { token } = issueCustomerReset(customer, getEnv().APP_SECRET);
      try {
        await sender.send({ to: [customer.email], ...customerResetEmail(firstName(customer.fullName), resetUrl(token)) });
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
    const updated = await customersRepository.update(customer.id, {
      passwordHash: hashPassword(password),
      tokenVersion: { increment: 1 },
      lastLoginAt: new Date(),
    });
    return sessionFor(updated);
  },
};
