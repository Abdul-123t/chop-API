import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { settingsService } from '@/modules/settings/settings.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async () => {
  return ok({ config: await settingsService.publicConfig() });
});

export const OPTIONS = preflight;
