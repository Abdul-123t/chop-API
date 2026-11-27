import { readJson } from '@/lib/http/body';
import { getClientIp } from '@/lib/http/clientIp';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { customerAuthService } from '@/modules/customers/customerAuth.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (request) => {
  return ok(await customerAuthService.forgot(await readJson(request), getClientIp(request)));
});

export const OPTIONS = preflight;
