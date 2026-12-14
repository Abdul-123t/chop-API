import { readJson } from '@/lib/http/body';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireCustomer } from '@/modules/customers/requireCustomer';
import { reviewsService } from '@/modules/reviews/reviews.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export const POST = apiRoute<Context>(async (request, { params }) => {
  const customer = await requireCustomer(request);
  const { id } = await params;
  return ok({ review: await reviewsService.create(customer, id, await readJson(request)) }, 201);
});

export const OPTIONS = preflight;
