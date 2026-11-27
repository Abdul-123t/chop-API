import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { menuService } from '@/modules/menu/menu.service';
import { requireVendor } from '@/modules/vendorAuth/requireVendor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (request) => {
  const vendor = await requireVendor(request);
  return ok({ menu: await menuService.list(vendor) });
});

export const OPTIONS = preflight;
