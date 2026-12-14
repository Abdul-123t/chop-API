import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireAdmin } from '@/modules/auth/requireAdmin';
import { adminCustomersService } from '@/modules/admin/adminCustomers.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (request) => {
  await requireAdmin(request);
  return ok({ customers: await adminCustomersService.list(new URL(request.url).searchParams.get('q')) });
});

export const OPTIONS = preflight;
