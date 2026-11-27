import { readJson } from '@/lib/http/body';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireVendor } from '@/modules/vendorAuth/requireVendor';
import { vendorAuthService } from '@/modules/vendorAuth/vendorAuth.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (request) => {
  const vendor = await requireVendor(request);
  return ok(await vendorAuthService.changePassword(vendor, await readJson(request)));
});

export const OPTIONS = preflight;
