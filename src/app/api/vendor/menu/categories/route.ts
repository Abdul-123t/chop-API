import { readJson } from '@/lib/http/body';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { menuService } from '@/modules/menu/menu.service';
import { requireVendor } from '@/modules/vendorAuth/requireVendor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (request) => {
  const vendor = await requireVendor(request);
  return ok({ category: await menuService.createCategory(vendor, await readJson(request)) }, 201);
});

export const OPTIONS = preflight;
