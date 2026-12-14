import { readJson } from '@/lib/http/body';
import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireAdmin } from '@/modules/auth/requireAdmin';
import { adminUsersService } from '@/modules/admin/adminUsers.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = apiRoute(async (request) => {
  await requireAdmin(request);
  return ok({ admins: await adminUsersService.list() });
});

export const POST = apiRoute(async (request) => {
  await requireAdmin(request);
  return ok(await adminUsersService.create(await readJson(request)), 201);
});

export const OPTIONS = preflight;
