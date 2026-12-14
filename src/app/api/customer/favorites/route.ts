import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireCustomer } from '@/modules/customers/requireCustomer';
import { favoritesService } from '@/modules/favorites/favorites.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (request) => {
  const customer = await requireCustomer(request);
  return ok(await favoritesService.list(customer));
});

export const OPTIONS = preflight;
