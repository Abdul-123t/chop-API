import { getDb } from '@/lib/db/client';
import {
  ADMIN_EVENTS_CHANNEL,
  createEvent,
  type AdminEvent,
  type AdminEventType,
  type VendorEventType,
} from '@/lib/realtime/events';
import { getRealtimeHub } from '@/lib/realtime/hub';

async function publish(event: AdminEvent): Promise<void> {
  try {
    getRealtimeHub().emitLocal(event);
    const payload = JSON.stringify(event);
    await getDb().$executeRaw`SELECT pg_notify(${ADMIN_EVENTS_CHANNEL}, ${payload})`;
  } catch (error) {
    console.error('[realtime] Could not publish event.', error instanceof Error ? error.message : error);
  }
}

export async function publishAdminEvent(type: AdminEventType, id?: string): Promise<void> {
  await publish(createEvent(type, id));
}

export async function publishVendorEvent(vendorId: string, type: VendorEventType, id?: string): Promise<void> {
  await publish(createEvent(type, id, vendorId));
}

export type PublishAdminEvent = typeof publishAdminEvent;

export type PublishVendorEvent = typeof publishVendorEvent;
