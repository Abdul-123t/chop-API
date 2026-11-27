import { readJson } from '@/lib/http/body';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { customerAddressesService } from '@/modules/customers/customerAddresses.service';
import { requireCustomer } from '@/modules/customers/requireCustomer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (request) => {
  const customer = await requireCustomer(request);
  return ok({ addresses: await customerAddressesService.list(customer) });
});

export const POST = apiRoute(async (request) => {
  const customer = await requireCustomer(request);
  return ok({ address: await customerAddressesService.create(customer, await readJson(request)) }, 201);
});

export const OPTIONS = preflight;
