import type { OrderStatus, Prisma } from '@/generated/prisma/client';
import { getDb } from '@/lib/db/client';
import { isUniqueViolation } from '@/lib/db/errors';
import { generateOrderCode } from '@/modules/orders/order.code';
import type { OrderWithItems } from '@/modules/orders/order.mapper';

const CODE_ATTEMPTS = 5;
const WITH_ITEMS = { items: { orderBy: { id: 'asc' as const } } };

type NewOrder = Omit<Prisma.OrderUncheckedCreateInput, 'code' | 'items'> & {
  items: Prisma.OrderItemCreateManyOrderInput[];
};

export const ordersRepository = {
  async create({ items, ...data }: NewOrder): Promise<OrderWithItems> {
    for (let attempt = 1; ; attempt += 1) {
      try {
        return await getDb().order.create({
          data: { ...data, code: generateOrderCode(), items: { createMany: { data: items } } },
          include: WITH_ITEMS,
        });
      } catch (error) {
        if (!isUniqueViolation(error) || attempt >= CODE_ATTEMPTS) throw error;
      }
    }
  },

  listForVendor(vendorId: string, statuses: OrderStatus[], take: number): Promise<OrderWithItems[]> {
    return getDb().order.findMany({
      where: { vendorId, status: { in: statuses } },
      include: WITH_ITEMS,
      orderBy: { createdAt: 'desc' },
      take,
    });
  },

  findForVendor(vendorId: string, id: string): Promise<OrderWithItems | null> {
    return getDb().order.findFirst({ where: { id, vendorId }, include: WITH_ITEMS });
  },

  listForCustomer(customerId: string, take: number) {
    return getDb().order.findMany({
      where: { customerId },
      include: { ...WITH_ITEMS, vendor: true },
      orderBy: { createdAt: 'desc' },
      take,
    });
  },

  findWithVendor(id: string) {
    return getDb().order.findUnique({ where: { id }, include: { ...WITH_ITEMS, vendor: true } });
  },

  async transition(
    id: string,
    from: OrderStatus,
    data: Prisma.OrderUncheckedUpdateManyInput
  ): Promise<OrderWithItems | null> {
    const result = await getDb().order.updateMany({ where: { id, status: from }, data });
    if (result.count === 0) return null;
    return getDb().order.findUnique({ where: { id }, include: WITH_ITEMS });
  },

  async totalsSince(vendorId: string, since: Date): Promise<{ orders: number; sales: number }> {
    const result = await getDb().order.aggregate({
      where: { vendorId, createdAt: { gte: since }, status: { notIn: ['REJECTED', 'CANCELLED', 'AWAITING_PAYMENT'] } },
      _count: { _all: true },
      _sum: { total: true },
    });
    return { orders: result._count._all, sales: result._sum.total ?? 0 };
  },

  countByStatus(vendorId: string, statuses: OrderStatus[]): Promise<number> {
    return getDb().order.count({ where: { vendorId, status: { in: statuses } } });
  },
};
