import { z } from 'zod';
import { isUniqueViolation } from '@/lib/db/errors';
import { getDb } from '@/lib/db/client';
import { ConflictError, ForbiddenError, NotFoundError } from '@/lib/errors';
import { generatePassword, hashPassword } from '@/lib/security/password';
import { parseWith } from '@/lib/validation';
import type { AdminSession } from '@/modules/auth/auth.schema';

const createSchema = z.object({
  email: z.email('Enter a valid email address.').max(254).transform((value) => value.trim().toLowerCase()),
  name: z.string().trim().max(80).optional(),
});
const idSchema = z.string().trim().min(1).max(64);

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

  async remove(idInput: string, session: AdminSession) {
    const id = parseWith(idSchema, idInput, 'Admin not found.');
    if (id === session.id) throw new ForbiddenError('You cannot remove your own admin account.');
    if ((await getDb().adminUser.count()) <= 1) throw new ForbiddenError('CHOP needs at least one admin.');
    const removed = await getDb().adminUser.delete({ where: { id } }).catch(() => null);
    if (!removed) throw new NotFoundError('Admin not found.');
    return { deleted: true };
  },
};
