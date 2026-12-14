import { readJson } from '@/lib/http/body';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireAdmin } from '@/modules/auth/requireAdmin';
import { vendorProvisioning } from '@/modules/vendors/vendor.provision';
import { adminVendorsService } from '@/modules/admin/adminVendors.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (request) => {
  await requireAdmin(request);
  return ok({ vendors: await adminVendorsService.list(new URL(request.url).searchParams.get('q')) });
});

export const POST = apiRoute(async (request) => {
  await requireAdmin(request);
  return ok(await vendorProvisioning.createFromEntry(await readJson(request)), 201);
});

export const OPTIONS = preflight;
