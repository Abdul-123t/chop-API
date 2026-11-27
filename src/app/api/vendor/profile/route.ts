import { readJson } from '@/lib/http/body';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireVendor } from '@/modules/vendorAuth/requireVendor';
import { vendorsService } from '@/modules/vendors/vendors.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (request) => {
  const vendor = await requireVendor(request);
  return ok(await vendorsService.describe(vendor));
});

export const PATCH = apiRoute(async (request) => {
  const vendor = await requireVendor(request);
  return ok(await vendorsService.update(vendor, await readJson(request)));
});

export const OPTIONS = preflight;
