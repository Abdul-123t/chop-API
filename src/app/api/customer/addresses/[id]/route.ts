import { readJson } from '@/lib/http/body';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { customerAddressesService } from '@/modules/customers/customerAddresses.service';
import { requireCustomer } from '@/modules/customers/requireCustomer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export const PATCH = apiRoute<Context>(async (request, { params }) => {
  const customer = await requireCustomer(request);
  const { id } = await params;
  return ok({ address: await customerAddressesService.update(customer, id, await readJson(request)) });
});

export const DELETE = apiRoute<Context>(async (request, { params }) => {
  const customer = await requireCustomer(request);
  const { id } = await params;
  await customerAddressesService.remove(customer, id);
  return ok({ deleted: true });
});

export const OPTIONS = preflight;
