import { readJson } from '@/lib/http/body';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireVendor } from '@/modules/vendorAuth/requireVendor';
import { reviewsService } from '@/modules/reviews/reviews.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export const POST = apiRoute<Context>(async (request, { params }) => {
  const vendor = await requireVendor(request);
  const { id } = await params;
  return ok({ review: await reviewsService.reply(vendor, id, await readJson(request)) });
});

export const OPTIONS = preflight;
