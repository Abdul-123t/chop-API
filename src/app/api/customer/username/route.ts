import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { getClientIp } from '@/lib/http/clientIp';
import { optionalCustomer } from '@/modules/customers/requireCustomer';
import { customerAuthService } from '@/modules/customers/customerAuth.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (request) => {
  const customer = await optionalCustomer(request);
  const username = new URL(request.url).searchParams.get('u');
  return ok(await customerAuthService.usernameAvailable(username, getClientIp(request), customer?.id));
});

export const OPTIONS = preflight;
