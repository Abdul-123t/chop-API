import type { OrderStatus, Vendor } from '@/generated/prisma/client';
import { getEmailSender } from '@/lib/email/sender';
import { customerOrderEmail, vendorNewOrderEmail } from '@/lib/email/templates/orderEmails';
import { toEmailData, type OrderWithItems } from '@/modules/orders/order.mapper';
import { orderTrackingUrl, vendorPortalUrl } from '@/modules/vendors/vendor.links';

function describeUpdate(order: OrderWithItems, vendor: Vendor): { headline: string; message: string } | null {
  const pickup = order.fulfilment === 'PICKUP';
  const messages: Partial<Record<OrderStatus, { headline: string; message: string }>> = {
    ACCEPTED: {
      headline: 'Your order was accepted',
      message: `${vendor.businessName} accepted your order${
        order.prepTimeMinutes ? ` and expects it to be ready in about ${order.prepTimeMinutes} minutes` : ''
      }.${vendor.paymentNote ? ` Payment: ${vendor.paymentNote}` : ''}`,
    },
    READY: {
      headline: pickup ? 'Your order is ready for pickup' : 'Your order is ready',
      message: pickup
        ? `Your order from ${vendor.businessName} is ready. Head over to pick it up.`
        : `${vendor.businessName} has your order ready and will send it out shortly.`,
    },
    OUT_FOR_DELIVERY: {
      headline: 'Your order is on the way',
      message: `Your order from ${vendor.businessName} is on its way to you.`,
    },
    COMPLETED: {
      headline: 'Enjoy your meal',
      message: `Your order from ${vendor.businessName} is complete. Thanks for ordering with CHOP.`,
    },
    REJECTED: {
      headline: 'Your order could not be accepted',
      message: `${vendor.businessName} could not take your order${order.reason ? `: ${order.reason}` : '.'}`,
    },
    CANCELLED: {
      headline: 'Your order was cancelled',
      message: `Your order from ${vendor.businessName} was cancelled${order.reason ? `: ${order.reason}` : '.'}`,
    },
  };
  return messages[order.status] ?? null;
}

async function safely(task: () => Promise<void>, label: string): Promise<void> {
  try {
    await task();
  } catch (error) {
    console.error(`[orders] ${label} email failed.`, error instanceof Error ? error.message : error);
  }
}

export async function notifyVendorOfOrder(order: OrderWithItems, vendor: Vendor): Promise<void> {
  const sender = getEmailSender();
  if (!sender || !vendor.email) return;
  await safely(
    () => sender.send({ to: [vendor.email ?? ''], ...vendorNewOrderEmail(toEmailData(order), vendorPortalUrl('/orders')) }),
    'Vendor order'
  );
}

export async function notifyCustomerOfUpdate(order: OrderWithItems, vendor: Vendor): Promise<void> {
  const sender = getEmailSender();
  const update = describeUpdate(order, vendor);
  if (!sender || !order.customerEmail || !update) return;
  await safely(
    () =>
      sender.send({
        to: [order.customerEmail ?? ''],
        ...customerOrderEmail({
          order: toEmailData(order),
          businessName: vendor.businessName,
          trackingUrl: orderTrackingUrl(order.id),
          ...update,
        }),
      }),
    'Customer update'
  );
}
