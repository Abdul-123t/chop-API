import type { Vendor } from '@/generated/prisma/client';
import { ForbiddenError, NotFoundError, ValidationError } from '@/lib/errors';
import { publishVendorEvent } from '@/lib/realtime/publish';
import { createRateLimiter } from '@/lib/security/rateLimit';
import { parseWith } from '@/lib/validation';
import { startOfLagosDay } from '@/modules/orders/order.clock';
import { toCustomerOrder, toPublicOrder, toVendorOrder } from '@/modules/orders/order.mapper';
import { notifyCustomerOfUpdate, notifyVendorOfOrder } from '@/modules/orders/order.notifications';
import { priceOrder } from '@/modules/orders/order.pricing';
import { createOrderSchema, orderIdSchema, orderScopeSchema, statusUpdateSchema } from '@/modules/orders/order.schema';
import { ACTIVE_STATUSES, CLOSED_STATUSES, canTransition, isClosed } from '@/modules/orders/order.status';
import type { VendorOverview } from '@/modules/orders/order.types';
import { ordersRepository } from '@/modules/orders/orders.repository';
import { slugSchema } from '@/modules/vendors/vendor.schema';
import { vendorsRepository } from '@/modules/vendors/vendors.repository';
import { phoneKey } from '@/modules/waitlist/waitlist.mapper';

const placeLimiter = createRateLimiter(10 * 60 * 1000, 30);
const phoneLimiter = createRateLimiter(10 * 60 * 1000, 5);
const cancelLimiter = createRateLimiter(10 * 60 * 1000, 10);
const HISTORY_LIMIT = 100;
const ACTIVE_LIMIT = 200;

function orderId(value: string): string {
  return parseWith(orderIdSchema, value, 'Order not found.');
}

export const ordersService = {
  async place(slugInput: string, input: unknown, clientIp: string, customerId: string | null = null) {
    const slug = parseWith(slugSchema, slugInput, 'Vendor not found.');
    const data = parseWith(createOrderSchema, input, 'Check your order details.');
    if (data.website) return { order: null };
    placeLimiter.enforce(clientIp);
    phoneLimiter.enforce(phoneKey(data.customerPhone));

    const vendor = await vendorsRepository.findPublicWithMenu(slug);
    if (!vendor) throw new NotFoundError('This vendor is not on CHOP yet.');
    if (!vendor.acceptingOrders) throw new ValidationError(`${vendor.businessName} is not taking orders right now.`);

    const priced = priceOrder(vendor, vendor.items, data.items, data.fulfilment);
    const order = await ordersRepository.create({
      vendorId: vendor.id,
      customerId,
      customerName: data.customerName,
      customerPhone: data.customerPhone,
      customerEmail: data.customerEmail,
      fulfilment: data.fulfilment,
      address: data.fulfilment === 'DELIVERY' ? data.address : null,
      note: data.note,
      subtotal: priced.subtotal,
      deliveryFee: priced.deliveryFee,
      total: priced.total,
      items: priced.lines,
    });

    await publishVendorEvent(vendor.id, 'order.created', order.id);
    await notifyVendorOfOrder(order, vendor);
    return { order: toPublicOrder(order, vendor) };
  },

  async listForVendor(vendor: Vendor, scopeInput: string | null) {
    const scope = parseWith(orderScopeSchema, scopeInput ?? undefined, 'Unknown order filter.');
    const orders =
      scope === 'active'
        ? await ordersRepository.listForVendor(vendor.id, ACTIVE_STATUSES, ACTIVE_LIMIT)
        : await ordersRepository.listForVendor(vendor.id, CLOSED_STATUSES, HISTORY_LIMIT);
    return orders.map(toVendorOrder);
  },

  async updateStatus(vendor: Vendor, idInput: string, input: unknown) {
    const order = await ordersRepository.findForVendor(vendor.id, orderId(idInput));
    if (!order) throw new NotFoundError('Order not found.');
    const update = parseWith(statusUpdateSchema, input, 'Check the order update.');
    if (!canTransition(order.status, update.status, order.fulfilment)) {
      throw new ValidationError('This order has already moved on. Refresh to see its latest status.');
    }

    const now = new Date();
    const updated = await ordersRepository.transition(order.id, order.status, {
      status: update.status,
      reason: update.reason ?? order.reason,
      ...(update.status === 'ACCEPTED'
        ? { acceptedAt: now, prepTimeMinutes: update.prepTimeMinutes ?? vendor.prepTimeMinutes }
        : {}),
      ...(isClosed(update.status) ? { closedAt: now } : {}),
    });
    if (!updated) throw new ValidationError('This order has already moved on. Refresh to see its latest status.');

    await publishVendorEvent(vendor.id, 'order.updated', updated.id);
    await notifyCustomerOfUpdate(updated, vendor);
    return toVendorOrder(updated);
  },

  async listForCustomer(customerId: string) {
    const orders = await ordersRepository.listForCustomer(customerId, HISTORY_LIMIT);
    return orders.map((order) => toCustomerOrder(order, order.vendor));
  },

  async track(idInput: string) {
    const order = await ordersRepository.findWithVendor(orderId(idInput));
    if (!order) throw new NotFoundError('We could not find this order.');
    return toPublicOrder(order, order.vendor);
  },

  async cancelByCustomer(idInput: string, clientIp: string) {
    cancelLimiter.enforce(clientIp);
    const order = await ordersRepository.findWithVendor(orderId(idInput));
    if (!order) throw new NotFoundError('We could not find this order.');
    if (order.status !== 'PENDING') {
      throw new ForbiddenError('The vendor has already responded. Message them on WhatsApp to change this order.');
    }
    const updated = await ordersRepository.transition(order.id, 'PENDING', {
      status: 'CANCELLED',
      reason: 'Cancelled by customer',
      closedAt: new Date(),
    });
    if (!updated) throw new ForbiddenError('The vendor has already responded. Refresh to see the latest status.');
    await publishVendorEvent(order.vendorId, 'order.updated', order.id);
    return toPublicOrder(updated, order.vendor);
  },

  async overview(vendor: Vendor): Promise<VendorOverview> {
    const now = new Date();
    const [today, week, pending, active] = await Promise.all([
      ordersRepository.totalsSince(vendor.id, startOfLagosDay(now)),
      ordersRepository.totalsSince(vendor.id, startOfLagosDay(now, 6)),
      ordersRepository.countByStatus(vendor.id, ['PENDING']),
      ordersRepository.countByStatus(vendor.id, ACTIVE_STATUSES),
    ]);
    return { today, week, pending, active };
  },
};

