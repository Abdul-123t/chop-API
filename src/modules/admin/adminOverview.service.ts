import { getDb } from '@/lib/db/client';
import { startOfLagosDay } from '@/modules/orders/order.clock';

const COUNTED = { notIn: ['REJECTED', 'CANCELLED', 'AWAITING_PAYMENT'] as Array<'REJECTED' | 'CANCELLED' | 'AWAITING_PAYMENT'> };

async function totals(since: Date) {
  const result = await getDb().order.aggregate({
    where: { createdAt: { gte: since }, status: COUNTED },
    _count: { _all: true },
    _sum: { total: true, serviceFee: true },
  });
  return { orders: result._count._all, sales: result._sum.total ?? 0, serviceFees: result._sum.serviceFee ?? 0 };
}

export const adminOverviewService = {
  async get() {
    const now = new Date();
    const db = getDb();
    const [today, week, month, liveVendors, totalVendors, customers, activeOrders, pendingApplications, openTickets, pendingPayouts] =
      await Promise.all([
        totals(startOfLagosDay(now)),
        totals(startOfLagosDay(now, 6)),
        totals(startOfLagosDay(now, 29)),
        db.vendor.count({ where: { published: true, suspended: false, passwordHash: { not: null } } }),
        db.vendor.count(),
        db.customer.count(),
        db.order.count({ where: { status: { in: ['PENDING', 'ACCEPTED', 'READY', 'OUT_FOR_DELIVERY'] } } }),
        db.waitlistEntry.count({ where: { type: 'VENDOR', status: 'PENDING_REVIEW' } }),
        db.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } }),
        db.payout.aggregate({ where: { status: 'PENDING' }, _sum: { net: true }, _count: { _all: true } }),
      ]);
    return {
      today,
      week,
      month,
      vendors: { live: liveVendors, total: totalVendors },
      customers,
      activeOrders,
      pendingApplications,
      openTickets,
      pendingPayouts: { count: pendingPayouts._count._all, amount: pendingPayouts._sum.net ?? 0 },
    };
  },
};
