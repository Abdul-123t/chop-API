import { readJson } from '@/lib/http/body';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireAdmin } from '@/modules/auth/requireAdmin';
import { vendorProvisioning } from '@/modules/vendors/vendor.provision';
import { adminVendorsService } from '@/modules/admin/adminVendors.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export const GET = apiRoute<Context>(async (request, { params }) => {
  await requireAdmin(request);
  const { id } = await params;
  return ok(await adminVendorsService.detail(id));
});

export const PATCH = apiRoute<Context>(async (request, { params }) => {
  await requireAdmin(request);
  const { id } = await params;
  return ok(await vendorProvisioning.update(id, await readJson(request)));
});

export const OPTIONS = preflight;
