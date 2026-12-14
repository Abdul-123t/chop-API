import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireCustomer } from '@/modules/customers/requireCustomer';
import { customerAuthService } from '@/modules/customers/customerAuth.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (request) => {
  const customer = await requireCustomer(request);
  return ok(await customerAuthService.resendVerification(customer));
});

export const OPTIONS = preflight;
