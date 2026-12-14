import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { storefrontService } from '@/modules/vendors/storefront.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ slug: string }> };

export const GET = apiRoute<Context>(async (_request, { params }) => {
  const { slug } = await params;
  return ok({ reviews: await storefrontService.reviews(slug) });
});

export const OPTIONS = preflight;
