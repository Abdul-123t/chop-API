import { getDb } from '@/lib/db/client';
import { startOfLagosDay } from '@/modules/orders/order.clock';
import { REFUND_DUE_WHERE } from '@/modules/payments/refunds';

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
    const today = await totals(startOfLagosDay(now));
    const week = await totals(startOfLagosDay(now, 6));
    const month = await totals(startOfLagosDay(now, 29));
    const liveVendors = await db.vendor.count({ where: { published: true, suspended: false, passwordHash: { not: null } } });
    const totalVendors = await db.vendor.count();
    const customers = await db.customer.count();
    const activeOrders = await db.order.count({ where: { status: { in: ['PENDING', 'ACCEPTED', 'READY', 'OUT_FOR_DELIVERY'] } } });
    const pendingApplications = await db.waitlistEntry.count({ where: { type: 'VENDOR', status: 'PENDING_REVIEW' } });
    const openTickets = await db.supportTicket.count({ where: { status: { in: ['OPEN', 'IN_PROGRESS'] } } });
    const refundsDue = await db.order.count({ where: REFUND_DUE_WHERE });
    const pendingPayouts = await db.payout.aggregate({ where: { status: 'PENDING' }, _sum: { net: true }, _count: { _all: true } });
    return {
      today,
      week,
      month,
      vendors: { live: liveVendors, total: totalVendors },
      customers,
      activeOrders,
      pendingApplications,
      openTickets,
      refundsDue,
      pendingPayouts: { count: pendingPayouts._count._all, amount: pendingPayouts._sum.net ?? 0 },
    };
  },
};
