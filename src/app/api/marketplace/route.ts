import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { storefrontService } from '@/modules/vendors/storefront.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async () => {
  return ok({ vendors: await storefrontService.marketplace() });
});

export const OPTIONS = preflight;
