import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { ordersService } from '@/modules/orders/orders.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export const GET = apiRoute<Context>(async (_request, { params }) => {
  const { id } = await params;
  return ok({ order: await ordersService.track(id) });
});

export const OPTIONS = preflight;
