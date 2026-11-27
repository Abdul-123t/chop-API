import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireCustomer } from '@/modules/customers/requireCustomer';
import { ordersService } from '@/modules/orders/orders.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (request) => {
  const customer = await requireCustomer(request);
  return ok({ orders: await ordersService.listForCustomer(customer.id) });
});

export const OPTIONS = preflight;
