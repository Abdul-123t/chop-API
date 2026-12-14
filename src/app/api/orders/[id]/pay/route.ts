import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { paymentsService } from '@/modules/payments/payments.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export const POST = apiRoute<Context>(async (_request, { params }) => {
  const { id } = await params;
  return ok(await paymentsService.start(id));
});

export const OPTIONS = preflight;
