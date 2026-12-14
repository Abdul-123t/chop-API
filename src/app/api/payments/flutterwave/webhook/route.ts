import { ok } from '@/lib/http/responses';
import { apiRoute } from '@/lib/http/route';
import { paymentsService } from '@/modules/payments/payments.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (request) => {
  const result = await paymentsService.webhook(request);
  return ok(result, result.accepted ? 200 : 401);
});
