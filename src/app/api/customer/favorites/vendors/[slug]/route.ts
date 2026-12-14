import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireCustomer } from '@/modules/customers/requireCustomer';
import { favoritesService } from '@/modules/favorites/favorites.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ slug: string }> };

export const PUT = apiRoute<Context>(async (request, { params }) => {
  const customer = await requireCustomer(request);
  const { slug } = await params;
  return ok(await favoritesService.setVendor(customer, slug, true));
});

export const DELETE = apiRoute<Context>(async (request, { params }) => {
  const customer = await requireCustomer(request);
  const { slug } = await params;
  return ok(await favoritesService.setVendor(customer, slug, false));
});

export const OPTIONS = preflight;
