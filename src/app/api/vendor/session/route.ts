import { readJson } from '@/lib/http/body';
import { getClientIp } from '@/lib/http/clientIp';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireVendor } from '@/modules/vendorAuth/requireVendor';
import { vendorAuthService } from '@/modules/vendorAuth/vendorAuth.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (request) => {
  return ok(await vendorAuthService.login(await readJson(request), getClientIp(request)));
});

export const GET = apiRoute(async (request) => {
  const vendor = await requireVendor(request);
  return ok({ authenticated: true, businessName: vendor.businessName, slug: vendor.slug });
});

export const OPTIONS = preflight;
