import { readOptionalJson } from '@/lib/http/body';
import { getClientIp } from '@/lib/http/clientIp';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { ordersService } from '@/modules/orders/orders.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export const POST = apiRoute<Context>(async (request, { params }) => {
  const { id } = await params;
  return ok({ order: await ordersService.cancelByCustomer(id, await readOptionalJson(request), getClientIp(request)) });
});

export const OPTIONS = preflight;
