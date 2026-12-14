import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireCustomer } from '@/modules/customers/requireCustomer';
import { supportService } from '@/modules/support/support.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (request) => {
  const customer = await requireCustomer(request);
  return ok({ tickets: await supportService.forCustomer(customer) });
});

export const OPTIONS = preflight;
