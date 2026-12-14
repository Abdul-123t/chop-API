import type { FulfilmentType, OrderStatus } from '@/generated/prisma/client';

export const ACTIVE_STATUSES: OrderStatus[] = ['PENDING', 'ACCEPTED', 'READY', 'OUT_FOR_DELIVERY'];

export const CLOSED_STATUSES: OrderStatus[] = ['COMPLETED', 'REJECTED', 'CANCELLED'];

export const REASON_REQUIRED: ReadonlySet<OrderStatus> = new Set(['REJECTED', 'CANCELLED']);

const NEXT: Record<OrderStatus, OrderStatus[]> = {
  AWAITING_PAYMENT: [],
  PENDING: ['ACCEPTED', 'REJECTED'],
  ACCEPTED: ['READY', 'CANCELLED'],
  READY: ['OUT_FOR_DELIVERY', 'COMPLETED', 'CANCELLED'],
  OUT_FOR_DELIVERY: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  REJECTED: [],
  CANCELLED: [],
};

export function nextStatuses(status: OrderStatus, fulfilment: FulfilmentType): OrderStatus[] {
  return NEXT[status].filter((next) => next !== 'OUT_FOR_DELIVERY' || fulfilment === 'DELIVERY');
}

export function canTransition(from: OrderStatus, to: OrderStatus, fulfilment: FulfilmentType): boolean {
  return nextStatuses(from, fulfilment).includes(to);
}

export function isClosed(status: OrderStatus): boolean {
  return CLOSED_STATUSES.includes(status);
}
