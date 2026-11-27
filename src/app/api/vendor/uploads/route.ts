import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { uploadsService } from '@/modules/uploads/uploads.service';
import { requireVendor } from '@/modules/vendorAuth/requireVendor';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export const POST = apiRoute(async (request) => {
  const vendor = await requireVendor(request);
  return ok(await uploadsService.upload(vendor, request));
});

export const OPTIONS = preflight;
