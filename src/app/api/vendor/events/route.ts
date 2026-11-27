import { apiRoute, preflight } from '@/lib/http/route';
import { isVendorEvent } from '@/lib/realtime/events';
import { createEventStream } from '@/lib/realtime/stream';
import { requireVendor } from '@/modules/vendorAuth/requireVendor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (request) => {
  const vendor = await requireVendor(request);
  return createEventStream(request.signal, isVendorEvent(vendor.id));
});

export const OPTIONS = preflight;
