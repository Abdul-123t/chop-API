import { z } from 'zod';
import { getDb } from '@/lib/db/client';
import { NotFoundError } from '@/lib/errors';
import { publishAdminEvent } from '@/lib/realtime/publish';
import { parseWith } from '@/lib/validation';
import { toCustomerDto } from '@/modules/customers/customer.mapper';
import { customerIdSchema } from '@/modules/customers/customer.schema';

const updateSchema = z.object({ suspended: z.boolean() });

export const adminCustomersService = {
  async list(query: string | null) {
    const q = query?.trim();
    const customers = await getDb().customer.findMany({
      where: q
        ? {
            OR: [
              { fullName: { contains: q, mode: 'insensitive' } },
              { email: { contains: q, mode: 'insensitive' } },
              { username: { contains: q.toLowerCase() } },
              { phone: { contains: q } },
            ],
          }
        : {},
      include: { _count: { select: { orders: true } } },
      orderBy: { createdAt: 'desc' },
      take: 300,
    });
    const spend = await getDb().order.groupBy({
      by: ['customerId'],
      where: { customerId: { in: customers.map((customer) => customer.id) }, status: 'COMPLETED' },
      _sum: { total: true },
    });
    const spent = new Map(spend.map((row) => [row.customerId, row._sum.total ?? 0]));
    return customers.map((customer) => ({
      ...toCustomerDto(customer),
      suspended: customer.suspended,
      orderCount: customer._count.orders,
      totalSpent: spent.get(customer.id) ?? 0,
      lastLoginAt: customer.lastLoginAt?.toISOString() ?? '',
    }));
  },

  async update(idInput: string, input: unknown) {
    const id = parseWith(customerIdSchema, idInput, 'Customer not found.');
    const { suspended } = parseWith(updateSchema, input);
    const customer = await getDb()
      .customer.update({ where: { id }, data: { suspended, ...(suspended ? { tokenVersion: { increment: 1 } } : {}) } })
      .catch(() => null);
    if (!customer) throw new NotFoundError('Customer not found.');
    await publishAdminEvent('customers.changed', id);
    return { ...toCustomerDto(customer), suspended: customer.suspended };
  },
};
