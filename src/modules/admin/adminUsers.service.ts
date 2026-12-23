import { z } from 'zod';
import { isUniqueViolation } from '@/lib/db/errors';
import { getDb } from '@/lib/db/client';
import { ConflictError, ForbiddenError, NotFoundError, ValidationError } from '@/lib/errors';
import { generatePassword, hashPassword, verifyPassword } from '@/lib/security/password';
import { parseWith } from '@/lib/validation';
import type { AdminSession } from '@/modules/auth/auth.schema';

const createSchema = z.object({
  email: z.email('Enter a valid email address.').max(254).transform((value) => value.trim().toLowerCase()),
  name: z.string().trim().max(80).optional(),
});
const idSchema = z.string().trim().min(1).max(64);
const WEAK = new Set(['12345678', '123456789', '1234567890', 'password', 'password1', 'qwerty123', 'chop1234', 'admin123', '11111111']);
const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password.').max(200),
  newPassword: z
    .string()
    .min(10, 'Use at least 10 characters.')
    .max(200, 'Password is too long.')
    .refine((value) => /[a-z]/i.test(value) && /\d/.test(value), 'Use letters and at least one number.')
    .refine((value) => !WEAK.has(value.toLowerCase()), 'That password is too easy to guess.'),
});

export const adminUsersService = {
  async list() {
    const admins = await getDb().adminUser.findMany({ orderBy: { createdAt: 'asc' } });
    return admins.map((admin) => ({
      id: admin.id,
      email: admin.email,
      name: admin.name ?? '',
      lastLoginAt: admin.lastLoginAt?.toISOString() ?? '',
      createdAt: admin.createdAt.toISOString(),
    }));
  },

  async create(input: unknown) {
    const { email, name } = parseWith(createSchema, input);
    const password = generatePassword();
    try {
      const admin = await getDb().adminUser.create({ data: { email, name: name || null, passwordHash: hashPassword(password) } });
      return { admin: { id: admin.id, email: admin.email, name: admin.name ?? '' }, temporaryPassword: password };
    } catch (error) {
      if (isUniqueViolation(error)) throw new ConflictError('That email is already an admin.');
      throw error;
    }
  },

  async resetPassword(idInput: string) {
    const id = parseWith(idSchema, idInput, 'Admin not found.');
    const password = generatePassword();
    const admin = await getDb().adminUser.update({ where: { id }, data: { passwordHash: hashPassword(password) } }).catch(() => null);
    if (!admin) throw new NotFoundError('Admin not found.');
    return { temporaryPassword: password };
  },

  async changeOwnPassword(session: AdminSession, input: unknown) {
    const { currentPassword, newPassword } = parseWith(passwordSchema, input);
    const admin = await getDb().adminUser.findUnique({ where: { id: session.id } });
    if (!admin || !verifyPassword(currentPassword, admin.passwordHash)) {
      throw new ValidationError('Your current password is incorrect.', [{ path: 'currentPassword', message: 'Incorrect password.' }]);
    }
    if (currentPassword === newPassword) throw new ValidationError('Choose a different password from your current one.');
    await getDb().adminUser.update({ where: { id: admin.id }, data: { passwordHash: hashPassword(newPassword) } });
    return { changed: true };
  },

  async remove(idInput: string, session: AdminSession) {
    const id = parseWith(idSchema, idInput, 'Admin not found.');
    if (id === session.id) throw new ForbiddenError('You cannot remove your own admin account.');
    if ((await getDb().adminUser.count()) <= 1) throw new ForbiddenError('CHOP needs at least one admin.');
    const removed = await getDb().adminUser.delete({ where: { id } }).catch(() => null);
    if (!removed) throw new NotFoundError('Admin not found.');
    return { deleted: true };
  },
};
