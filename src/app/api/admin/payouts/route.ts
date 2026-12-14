import { readJson } from '@/lib/http/body';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireAdmin } from '@/modules/auth/requireAdmin';
import { payoutsService } from '@/modules/admin/payouts.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (request) => {
  await requireAdmin(request);
  return ok(await payoutsService.summary());
});

export const POST = apiRoute(async (request) => {
  const session = await requireAdmin(request);
  return ok({ payout: await payoutsService.create(await readJson(request), session.email) }, 201);
});

export const OPTIONS = preflight;
