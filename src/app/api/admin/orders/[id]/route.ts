import { readJson } from '@/lib/http/body';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireAdmin } from '@/modules/auth/requireAdmin';
import { adminOrdersService } from '@/modules/admin/adminOrders.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export const PATCH = apiRoute<Context>(async (request, { params }) => {
  const session = await requireAdmin(request);
  const { id } = await params;
  return ok({ order: await adminOrdersService.act(id, await readJson(request), session.email) });
});

export const OPTIONS = preflight;
