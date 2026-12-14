import { ok } from '@/lib/http/responses';
import { apiRoute, preflight } from '@/lib/http/route';
import { requireAdmin } from '@/modules/auth/requireAdmin';
import { adminUsersService } from '@/modules/admin/adminUsers.service';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export const DELETE = apiRoute<Context>(async (request, { params }) => {
  const session = await requireAdmin(request);
  const { id } = await params;
  return ok(await adminUsersService.remove(id, session));
});

export const OPTIONS = preflight;
