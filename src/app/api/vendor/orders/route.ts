import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { ordersService } from '@/modules/orders/orders.service';
import { requireVendor } from '@/modules/vendorAuth/requireVendor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (request) => {
  const vendor = await requireVendor(request);
  const scope = new URL(request.url).searchParams.get('scope');
  return ok({ orders: await ordersService.listForVendor(vendor, scope) });
});

export const OPTIONS = preflight;
