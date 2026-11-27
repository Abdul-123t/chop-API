import { readJson } from '@/lib/http/body';
import { getClientIp } from '@/lib/http/clientIp';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { optionalCustomer } from '@/modules/customers/requireCustomer';
import { ordersService } from '@/modules/orders/orders.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ slug: string }> };

export const POST = apiRoute<Context>(async (request, { params }) => {
  const { slug } = await params;
  const customer = await optionalCustomer(request);
  return ok(await ordersService.place(slug, await readJson(request), getClientIp(request), customer?.id ?? null), 201);
});

export const OPTIONS = preflight;
