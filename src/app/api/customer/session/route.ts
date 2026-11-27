import { readJson } from '@/lib/http/body';
import { getClientIp } from '@/lib/http/clientIp';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { customerAuthService } from '@/modules/customers/customerAuth.service';
import { toCustomerDto } from '@/modules/customers/customer.mapper';
import { requireCustomer } from '@/modules/customers/requireCustomer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (request) => {
  return ok(await customerAuthService.login(await readJson(request), getClientIp(request)));
});

export const GET = apiRoute(async (request) => {
  const customer = await requireCustomer(request);
  return ok({ customer: toCustomerDto(customer) });
});

export const OPTIONS = preflight;
