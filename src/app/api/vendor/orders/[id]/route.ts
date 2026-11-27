import { readJson } from '@/lib/http/body';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { ordersService } from '@/modules/orders/orders.service';
import { requireVendor } from '@/modules/vendorAuth/requireVendor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export const PATCH = apiRoute<Context>(async (request, { params }) => {
  const vendor = await requireVendor(request);
  const { id } = await params;
  return ok({ order: await ordersService.updateStatus(vendor, id, await readJson(request)) });
});

export const OPTIONS = preflight;
