import { getDb } from '@/lib/db/client';
import { flutterwave, isPaymentsConfigured } from '@/lib/payments/flutterwave';

export const REFUND_DUE_WHERE = {
  status: { in: ['CANCELLED' as const, 'REJECTED' as const] },
  paymentMethod: 'ONLINE' as const,
  paymentStatus: 'PAID' as const,
};

export async function refundPayment(orderId: string, amount?: number): Promise<boolean> {
  const payment = await getDb().payment.findFirst({ where: { orderId, status: 'PAID' }, orderBy: { createdAt: 'desc' } });
  if (!payment?.transactionId) return false;
  await flutterwave.refund(payment.transactionId, amount ?? payment.amount);
  await getDb().payment.update({ where: { id: payment.id }, data: { status: 'REFUNDED' } });
  return true;
}

export async function refundClosedOrder(orderId: string): Promise<boolean> {
  const order = await getDb().order.findUnique({ where: { id: orderId } });
  if (!order || order.paymentMethod !== 'ONLINE' || order.paymentStatus !== 'PAID') return false;
  if (order.status !== 'CANCELLED' && order.status !== 'REJECTED') return false;
  if (!isPaymentsConfigured()) return false;
  try {
    if (!(await refundPayment(order.id))) return false;
  } catch (error) {
    console.error('[payments] Automatic refund failed.', order.code, error instanceof Error ? error.message : error);
    return false;
  }
  await getDb().order.update({
    where: { id: order.id },
    data: { paymentStatus: 'REFUNDED', reason: [order.reason, 'Refunded automatically to the customer'].filter(Boolean).join(' · ') },
  });
  return true;
}
