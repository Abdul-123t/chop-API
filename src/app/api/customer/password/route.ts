import { readJson } from '@/lib/http/body';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { customerAuthService } from '@/modules/customers/customerAuth.service';
import { requireCustomer } from '@/modules/customers/requireCustomer';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (request) => {
  const customer = await requireCustomer(request);
  return ok(await customerAuthService.changePassword(customer, await readJson(request)));
});

export const OPTIONS = preflight;
