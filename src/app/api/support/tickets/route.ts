import { readJson } from '@/lib/http/body';
import { getClientIp } from '@/lib/http/clientIp';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { optionalCustomer } from '@/modules/customers/requireCustomer';
import { supportService } from '@/modules/support/support.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (request) => {
  const customer = await optionalCustomer(request);
  return ok(await supportService.create(await readJson(request), getClientIp(request), customer), 201);
});

export const OPTIONS = preflight;
