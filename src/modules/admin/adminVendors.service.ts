import { getDb } from '@/lib/db/client';
import { NotFoundError } from '@/lib/errors';
import { parseWith } from '@/lib/validation';
import { toVendorProfile } from '@/modules/vendors/vendor.mapper';
import { vendorIdSchema } from '@/modules/vendors/vendor.schema';

export const adminVendorsService = {
  async list(query: string | null) {
    const q = query?.trim();
    const vendors = await getDb().vendor.findMany({
      where: q
        ? {
            OR: [
              { businessName: { contains: q, mode: 'insensitive' } },
              { ownerName: { contains: q, mode: 'insensitive' } },
              { phone: { contains: q } },
              { email: { contains: q, mode: 'insensitive' } },
            ],
          }
        : {},
      orderBy: { createdAt: 'desc' },
      include: { _count: { select: { orders: true, items: true } } },
      take: 300,
    });
    return vendors.map((vendor) => ({
      ...toVendorProfile(vendor),
      activated: Boolean(vendor.passwordHash),
      lastLoginAt: vendor.lastLoginAt?.toISOString() ?? '',
      createdAt: vendor.createdAt.toISOString(),
      orderCount: vendor._count.orders,
      itemCount: vendor._count.items,
      ratingAverage: vendor.ratingAverage,
      ratingCount: vendor.ratingCount,
      entryId: vendor.entryId ?? '',
    }));
  },

  async detail(idInput: string) {
    const id = parseWith(vendorIdSchema, idInput, 'Vendor not found.');
    const vendor = await getDb().vendor.findUnique({ where: { id } });
    if (!vendor) throw new NotFoundError('Vendor not found.');
    const [orders, sales] = await Promise.all([
      getDb().order.groupBy({ by: ['status'], where: { vendorId: id }, _count: { _all: true } }),
      getDb().order.aggregate({ where: { vendorId: id, status: 'COMPLETED' }, _sum: { total: true } }),
    ]);
    return {
      vendor: {
        ...toVendorProfile(vendor),
        activated: Boolean(vendor.passwordHash),
        bankName: vendor.bankName ?? '',
        accountNumber: vendor.accountNumber ?? '',
        accountName: vendor.accountName ?? '',
        ratingAverage: vendor.ratingAverage,
        ratingCount: vendor.ratingCount,
      },
      ordersByStatus: Object.fromEntries(orders.map((row) => [row.status, row._count._all])),
      completedSales: sales._sum.total ?? 0,
    };
  },
};
