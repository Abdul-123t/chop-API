import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireVendor } from '@/modules/vendorAuth/requireVendor';
import { payoutsService } from '@/modules/admin/payouts.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (request) => {
  const vendor = await requireVendor(request);
  return ok(await payoutsService.forVendor(vendor));
});

export const OPTIONS = preflight;
