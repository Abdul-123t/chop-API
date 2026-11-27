import type { Order, OrderItem, Vendor } from '@/generated/prisma/client';
import type { OrderEmailData } from '@/lib/email/templates/orderEmails';
import { nextStatuses } from '@/modules/orders/order.status';
import type { CustomerOrderDto, OrderLineDto, PublicOrderDto, VendorOrderDto } from '@/modules/orders/order.types';

export type OrderWithItems = Order & { items: OrderItem[] };

function toLine(item: OrderItem): OrderLineDto {
  return { menuItemId: item.menuItemId, name: item.name, price: item.price, quantity: item.quantity, lineTotal: item.lineTotal };
}

export function toVendorOrder(order: OrderWithItems): VendorOrderDto {
  return {
    id: order.id,
    code: order.code,
    status: order.status,
    nextStatuses: nextStatuses(order.status, order.fulfilment),
    fulfilment: order.fulfilment,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    customerEmail: order.customerEmail ?? '',
    address: order.address ?? '',
    note: order.note ?? '',
    items: order.items.map(toLine),
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    total: order.total,
    prepTimeMinutes: order.prepTimeMinutes,
    reason: order.reason ?? '',
    createdAt: order.createdAt.toISOString(),
    acceptedAt: order.acceptedAt?.toISOString() ?? '',
    closedAt: order.closedAt?.toISOString() ?? '',
  };
}

export function toPublicOrder(order: OrderWithItems, vendor: Vendor): PublicOrderDto {
  const accepted = !['PENDING', 'REJECTED'].includes(order.status);
  return {
    id: order.id,
    code: order.code,
    status: order.status,
    fulfilment: order.fulfilment,
    customerName: order.customerName.split(/\s+/)[0] ?? '',
    items: order.items.map(toLine),
    subtotal: order.subtotal,
    deliveryFee: order.deliveryFee,
    total: order.total,
    prepTimeMinutes: order.prepTimeMinutes,
    reason: order.reason ?? '',
    paymentNote: accepted ? (vendor.paymentNote ?? '') : '',
    createdAt: order.createdAt.toISOString(),
    acceptedAt: order.acceptedAt?.toISOString() ?? '',
    vendor: {
      slug: vendor.slug,
      businessName: vendor.businessName,
      phone: vendor.phone,
      logoUrl: vendor.logoUrl ?? '',
      address: order.fulfilment === 'PICKUP' ? (vendor.address ?? '') : '',
    },
  };
}

export function toCustomerOrder(order: OrderWithItems, vendor: Vendor): CustomerOrderDto {
  return {
    ...toPublicOrder(order, vendor),
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    address: order.address ?? '',
    note: order.note ?? '',
  };
}

export function toEmailData(order: OrderWithItems): OrderEmailData {
  return {
    code: order.code,
    customerName: order.customerName,
    customerPhone: order.customerPhone,
    fulfilment: order.fulfilment,
    address: order.address ?? '',
    note: order.note ?? '',
    lines: order.items.map((item) => ({ name: item.name, quantity: item.quantity, lineTotal: item.lineTotal })),
    deliveryFee: order.deliveryFee,
    total: order.total,
  };
}
