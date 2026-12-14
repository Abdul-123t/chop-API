import { readJson } from '@/lib/http/body';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireAdmin } from '@/modules/auth/requireAdmin';
import { reviewsService } from '@/modules/reviews/reviews.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export const PATCH = apiRoute<Context>(async (request, { params }) => {
  await requireAdmin(request);
  const { id } = await params;
  return ok({ review: await reviewsService.moderate(id, await readJson(request)) });
});

export const OPTIONS = preflight;
