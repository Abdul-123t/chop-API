import { readJson } from '@/lib/http/body';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { adminUsersService } from '@/modules/admin/adminUsers.service';
import { requireAdmin } from '@/modules/auth/requireAdmin';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const POST = apiRoute(async (request) => {
  const session = await requireAdmin(request);
  return ok(await adminUsersService.changeOwnPassword(session, await readJson(request)));
});

export const OPTIONS = preflight;
