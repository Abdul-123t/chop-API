import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireAdmin } from '@/modules/auth/requireAdmin';
import { supportService } from '@/modules/support/support.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (request) => {
  await requireAdmin(request);
  return ok({ tickets: await supportService.listForAdmin(new URL(request.url).searchParams.get('status')) });
});

export const OPTIONS = preflight;
