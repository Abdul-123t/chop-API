import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireVendor } from '@/modules/vendorAuth/requireVendor';
import { reviewsService } from '@/modules/reviews/reviews.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (request) => {
  const vendor = await requireVendor(request);
  return ok(await reviewsService.forVendor(vendor));
});

export const OPTIONS = preflight;
