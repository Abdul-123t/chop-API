import { readJson } from '@/lib/http/body';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireAdmin } from '@/modules/auth/requireAdmin';
import { settingsService } from '@/modules/settings/settings.service';
import { isPaymentsConfigured } from '@/lib/payments/flutterwave';
import { isGoogleConfigured } from '@/modules/customers/google.oauth';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (request) => {
  await requireAdmin(request);
  return ok({ settings: await settingsService.get(), paymentsConfigured: isPaymentsConfigured(), googleConfigured: isGoogleConfigured() });
});

export const PATCH = apiRoute(async (request) => {
  const session = await requireAdmin(request);
  return ok(await settingsService.update(await readJson(request), session.email));
});

export const OPTIONS = preflight;
