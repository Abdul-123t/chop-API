import { randomUUID } from 'node:crypto';
import { z } from 'zod';

export const ADMIN_EVENTS_CHANNEL = 'chop_admin_events';

export const ADMIN_EVENT_TYPES = [
  'entry.created',
  'entry.updated',
  'entry.deleted',
  'preferences.updated',
  'newsletter.sent',
  'settings.updated',
  'orders.changed',
  'tickets.changed',
  'reviews.changed',
  'payouts.changed',
  'customers.changed',
  'vendors.changed',
] as const;

export const VENDOR_EVENT_TYPES = ['order.created', 'order.updated', 'menu.updated', 'vendor.updated', 'review.created', 'payout.updated'] as const;

export const adminEventSchema = z.object({
  uid: z.string().min(1),
  type: z.enum([...ADMIN_EVENT_TYPES, ...VENDOR_EVENT_TYPES]),
  id: z.string().optional(),
  vendorId: z.string().optional(),
  at: z.string(),
});

export type AdminEvent = z.infer<typeof adminEventSchema>;

export type AdminEventType = (typeof ADMIN_EVENT_TYPES)[number];

export type VendorEventType = (typeof VENDOR_EVENT_TYPES)[number];

export function createEvent(type: AdminEvent['type'], id?: string, vendorId?: string): AdminEvent {
  return {
    uid: randomUUID(),
    type,
    ...(id ? { id } : {}),
    ...(vendorId ? { vendorId } : {}),
    at: new Date().toISOString(),
  };
}

export function isAdminEvent(event: AdminEvent): boolean {
  return !event.vendorId;
}

export function isVendorEvent(vendorId: string) {
  return (event: AdminEvent): boolean => event.vendorId === vendorId;
}

export function formatSse(event: AdminEvent): string {
  return `event: ${event.type}\ndata: ${JSON.stringify(event)}\n\n`;
}
