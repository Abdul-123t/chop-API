import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireAdmin } from '@/modules/auth/requireAdmin';
import { adminOrdersService } from '@/modules/admin/adminOrders.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (request) => {
  await requireAdmin(request);
  return ok({ orders: await adminOrdersService.list(new URL(request.url).searchParams) });
});

export const OPTIONS = preflight;
