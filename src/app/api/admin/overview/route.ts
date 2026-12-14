import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireAdmin } from '@/modules/auth/requireAdmin';
import { adminOverviewService } from '@/modules/admin/adminOverview.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (request) => {
  await requireAdmin(request);
  return ok({ overview: await adminOverviewService.get() });
});

export const OPTIONS = preflight;
