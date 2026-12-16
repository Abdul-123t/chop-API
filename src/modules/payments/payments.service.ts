import { randomBytes } from 'node:crypto';
import type { Prisma } from '@/generated/prisma/client';
import { getEnv } from '@/config/env';
import { getDb } from '@/lib/db/client';
import { NotFoundError, ValidationError } from '@/lib/errors';
import { flutterwave, type VerifiedTransaction } from '@/lib/payments/flutterwave';
import { publishAdminEvent } from '@/lib/realtime/publish';
import { parseWith } from '@/lib/validation';
import { toPublicOrder } from '@/modules/orders/order.mapper';
import { orderIdSchema } from '@/modules/orders/order.schema';
import { announceNewOrder } from '@/modules/orders/orders.service';
import { z } from 'zod';

const PROVIDER = 'flutterwave';
const verifySchema = z.object({ transactionId: z.union([z.string(), z.number()]).transform(String).optional() });

function newReference(code: string): string {
  return `${code}-${randomBytes(4).toString('hex')}`;
}

async function loadOrder(idInput: string) {
  const id = parseWith(orderIdSchema, idInput, 'Order not found.');
  const order = await getDb().order.findUnique({ where: { id }, include: { items: { orderBy: { id: 'asc' } }, vendor: true } });
  if (!order) throw new NotFoundError('We could not find this order.');
  return order;
}

async function settle(reference: string, transaction: VerifiedTransaction) {
  const payment = await getDb().payment.findUnique({ where: { reference } });
  if (!payment) return null;
  const order = await getDb().order.findUnique({ where: { id: payment.orderId }, include: { items: { orderBy: { id: 'asc' } }, vendor: true } });
  if (!order) return null;

  const success =
    transaction.status === 'successful' && transaction.currency === 'NGN' && transaction.amount >= payment.amount;
  if (!success) {
    await getDb().payment.update({
      where: { id: payment.id },
      data: { status: transaction.status === 'failed' ? 'FAILED' : payment.status, transactionId: transaction.id, raw: transaction.raw as Prisma.InputJsonValue },
    });
    return order;
  }
  if (payment.status === 'PAID') return order;

  const now = new Date();
  await getDb().$transaction([
    getDb().payment.update({
      where: { id: payment.id },
      data: { status: 'PAID', transactionId: transaction.id, raw: transaction.raw as Prisma.InputJsonValue },
    }),
    getDb().order.update({
      where: { id: order.id },
      data: {
        paymentStatus: 'PAID',
        paidAt: now,
        ...(order.status === 'AWAITING_PAYMENT' ? { status: 'PENDING' } : {}),
      },
    }),
  ]);
  const updated = await getDb().order.findUniqueOrThrow({ where: { id: order.id }, include: { items: { orderBy: { id: 'asc' } }, vendor: true } });
  if (order.status === 'AWAITING_PAYMENT') await announceNewOrder(updated, updated.vendor);
  else await publishAdminEvent('orders.changed', order.id);
  return updated;
}

export const paymentsService = {
  async start(idInput: string) {
    const order = await loadOrder(idInput);
    if (order.paymentMethod !== 'ONLINE') throw new ValidationError('This order is pay on delivery.');
    if (order.paymentStatus === 'PAID') throw new ValidationError('This order is already paid.');
    if (order.status !== 'AWAITING_PAYMENT') throw new ValidationError('This order can no longer be paid online.');

    const reference = newReference(order.code);
    const env = getEnv();
    const checkoutUrl = await flutterwave.createPaymentLink({
      reference,
      amount: order.total,
      redirectUrl: `${env.FRONTEND_URL}/order/${order.id}?payment=return`,
      customer: {
        email: order.customerEmail ?? `${order.code.toLowerCase()}@orders.chop.ng`,
        name: order.customerName,
        phone: order.customerPhone,
      },
      title: `CHOP order ${order.code}`,
      description: `Food from ${order.vendor.businessName}`,
    });
    await getDb().payment.create({
      data: { orderId: order.id, provider: PROVIDER, reference, amount: order.total, status: 'PENDING', checkoutUrl },
    });
    return { checkoutUrl, reference };
  },

  async verify(idInput: string, input: unknown) {
    const order = await loadOrder(idInput);
    const { transactionId } = parseWith(verifySchema, input ?? {});
    const latest = await getDb().payment.findFirst({ where: { orderId: order.id }, orderBy: { createdAt: 'desc' } });
    if (!latest) return { order: toPublicOrder(order, order.vendor) };
    const transaction = transactionId
      ? await flutterwave.verifyTransaction(transactionId)
      : await flutterwave.verifyByReference(latest.reference);
    if (transaction.reference !== latest.reference && !(await getDb().payment.findUnique({ where: { reference: transaction.reference } }))) {
      throw new ValidationError('We could not match this payment to your order. Contact CHOP support if you were charged.');
    }
    const settled = (await settle(transaction.reference, transaction)) ?? order;
    return { order: toPublicOrder(settled, settled.vendor) };
  },

  async webhook(request: Request) {
    if (!flutterwave.verifyWebhook(request.headers.get('verif-hash'))) return { accepted: false };
    const body = (await request.json().catch(() => null)) as { data?: { id?: number | string; tx_ref?: string } } | null;
    const transactionId = body?.data?.id;
    if (!transactionId) return { accepted: true };
    const transaction = await flutterwave.verifyTransaction(String(transactionId));
    await settle(transaction.reference, transaction);
    return { accepted: true };
  },

  async refund(orderId: string, amount?: number) {
    const payment = await getDb().payment.findFirst({ where: { orderId, status: 'PAID' }, orderBy: { createdAt: 'desc' } });
    if (!payment?.transactionId) return false;
    await flutterwave.refund(payment.transactionId, amount ?? payment.amount);
    await getDb().payment.update({ where: { id: payment.id }, data: { status: 'REFUNDED' } });
    return true;
  },
};
