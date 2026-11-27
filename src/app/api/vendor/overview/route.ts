import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { ordersService } from '@/modules/orders/orders.service';
import { requireVendor } from '@/modules/vendorAuth/requireVendor';
import { vendorsService } from '@/modules/vendors/vendors.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (request) => {
  const vendor = await requireVendor(request);
  const [profile, stats] = await Promise.all([vendorsService.describe(vendor), ordersService.overview(vendor)]);
  return ok({ ...profile, stats });
});

export const OPTIONS = preflight;
