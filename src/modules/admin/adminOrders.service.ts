import { z } from 'zod';
import type { OrderStatus, Prisma } from '@/generated/prisma/client';
import { getDb } from '@/lib/db/client';
import { NotFoundError, ValidationError } from '@/lib/errors';
import { isPaymentsConfigured } from '@/lib/payments/flutterwave';
import { publishAdminEvent, publishVendorEvent } from '@/lib/realtime/publish';
import { parseWith } from '@/lib/validation';
import { toCustomerOrder } from '@/modules/orders/order.mapper';
import { notifyCustomerOfUpdate } from '@/modules/orders/order.notifications';
import { orderIdSchema } from '@/modules/orders/order.schema';
import { isClosed } from '@/modules/orders/order.status';
import { paymentsService } from '@/modules/payments/payments.service';
import { refundClosedOrder, REFUND_DUE_WHERE } from '@/modules/payments/refunds';

const STATUSES: OrderStatus[] = ['AWAITING_PAYMENT', 'PENDING', 'ACCEPTED', 'READY', 'OUT_FOR_DELIVERY', 'COMPLETED', 'REJECTED', 'CANCELLED'];

const actionSchema = z.discriminatedUnion('action', [
  z.object({ action: z.literal('cancel'), reason: z.string().trim().min(3, 'Give a reason.').max(200) }),
  z.object({ action: z.literal('refund'), note: z.string().trim().max(200).optional() }),
]);

const WITH = { items: { orderBy: { id: 'asc' as const } }, vendor: true } as const;

function adminOrder(order: Prisma.OrderGetPayload<{ include: typeof WITH }>) {
  return {
    ...toCustomerOrder(order, order.vendor),
    customerEmail: order.customerEmail ?? '',
    vendorId: order.vendorId,
    customerId: order.customerId ?? '',
    paidAt: order.paidAt?.toISOString() ?? '',
    closedAt: order.closedAt?.toISOString() ?? '',
    payoutId: order.payoutId ?? '',
  };
}

export const adminOrdersService = {
  async list(params: URLSearchParams) {
    const status = params.get('status');
    const q = params.get('q')?.trim();
    const vendorId = params.get('vendorId')?.trim();
    const where: Prisma.OrderWhereInput = {
      ...(status && STATUSES.includes(status as OrderStatus) ? { status: status as OrderStatus } : {}),
      ...(status === 'active' ? { status: { in: ['PENDING', 'ACCEPTED', 'READY', 'OUT_FOR_DELIVERY'] } } : {}),
      ...(status === 'refund_due' ? REFUND_DUE_WHERE : {}),
      ...(vendorId ? { vendorId } : {}),
      ...(q
        ? {
            OR: [
              { code: { contains: q.toUpperCase() } },
              { customerName: { contains: q, mode: 'insensitive' } },
              { customerPhone: { contains: q } },
              { vendor: { businessName: { contains: q, mode: 'insensitive' } } },
            ],
          }
        : {}),
    };
    const orders = await getDb().order.findMany({ where, include: WITH, orderBy: { createdAt: 'desc' }, take: 300 });
    return orders.map(adminOrder);
  },

  async act(idInput: string, input: unknown, adminEmail: string) {
    const id = parseWith(orderIdSchema, idInput, 'Order not found.');
    const action = parseWith(actionSchema, input);
    const order = await getDb().order.findUnique({ where: { id }, include: WITH });
    if (!order) throw new NotFoundError('Order not found.');

    if (action.action === 'cancel') {
      if (isClosed(order.status)) throw new ValidationError('This order is already closed.');
      await getDb().order.update({
        where: { id },
        data: { status: 'CANCELLED', reason: `Cancelled by CHOP: ${action.reason}`, closedAt: new Date() },
      });
      await refundClosedOrder(id);
      const updated = await getDb().order.findUniqueOrThrow({ where: { id }, include: WITH });
      await publishVendorEvent(order.vendorId, 'order.updated', id);
      await publishAdminEvent('orders.changed', id);
      await notifyCustomerOfUpdate(updated, updated.vendor);
      return adminOrder(updated);
    }

    if (order.paymentStatus !== 'PAID') throw new ValidationError('Only paid orders can be refunded.');
    let providerRefunded = false;
    if (order.paymentMethod === 'ONLINE' && isPaymentsConfigured()) {
      providerRefunded = await paymentsService.refund(order.id);
    }
    const updated = await getDb().order.update({
      where: { id },
      data: {
        paymentStatus: 'REFUNDED',
        reason: [order.reason, `Refunded by ${adminEmail}${action.note ? `: ${action.note}` : ''}${providerRefunded ? ' (Flutterwave)' : ' (manual)'}`]
          .filter(Boolean)
          .join(' · '),
        ...(isClosed(order.status) ? {} : { status: 'CANCELLED', closedAt: new Date() }),
      },
      include: WITH,
    });
    await publishVendorEvent(order.vendorId, 'order.updated', id);
    await publishAdminEvent('orders.changed', id);
    return adminOrder(updated);
  },
};
