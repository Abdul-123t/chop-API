import { readJson } from '@/lib/http/body';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { menuService } from '@/modules/menu/menu.service';
import { requireVendor } from '@/modules/vendorAuth/requireVendor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export const PATCH = apiRoute<Context>(async (request, { params }) => {
  const vendor = await requireVendor(request);
  const { id } = await params;
  return ok({ item: await menuService.updateItem(vendor, id, await readJson(request)) });
});

export const DELETE = apiRoute<Context>(async (request, { params }) => {
  const vendor = await requireVendor(request);
  const { id } = await params;
  await menuService.deleteItem(vendor, id);
  return ok({ deleted: true });
});

export const OPTIONS = preflight;
